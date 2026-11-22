import { analyzeCase } from './case-feature';
import { CONSERVATIVE_WORDS } from './dictionary';
import { analyzePinyin } from './pinyin-fsa';
import { lookupDictionary } from './trie';
import type { JudgeContext, Signal, Verdict } from './types';

function skippedSignals(scope: string): Signal[] {
  return [
    { name: 'pinyin', hit: false, status: 'uncertain', detail: `${scope}：已跳过拼音分析。` },
    { name: 'dict', hit: false, status: 'uncertain', detail: `${scope}：已跳过词典查询。` },
    { name: 'case', hit: false, status: 'uncertain', detail: `${scope}：已跳过大小写分析。` },
  ];
}

function exclude(reason: string, caseSignal?: Signal): Verdict {
  const signals = skippedSignals('安全排除');
  if (caseSignal) signals[2] = caseSignal;
  return { decision: 'hard-exclude', confidence: 100, reason, signals };
}

function pass(reason: string, signals: Signal[], confidence = 75): Verdict {
  return { decision: 'pass', confidence, reason, signals };
}

export function judge(input: string, ctx: JudgeContext): Verdict {
  // 必须先于长度、正则、词典和特征提取；密码输出不依赖输入内容。
  if (ctx.app === 'password') {
    return {
      decision: 'hard-exclude', confidence: 100,
      reason: '密码场景不参与分析，保持原样。',
      signals: skippedSignals('密码场景'),
    };
  }
  if (input.length > 128) return exclude('输入超过 128 字符，跳过分析并保持原样。');
  if (/\r|\n|\u2028|\u2029/.test(input)) return exclude('多行输入不参与纠正，保持原样。');
  if (/[\u0000-\u001f\u007f-\u009f]/.test(input)) return exclude('输入含控制字符，保持原样。');
  const text = input.trim();
  if (!text) return exclude('空输入无需判定，保持原样。');
  if (/\p{Script=Han}/u.test(text)) return exclude('输入包含中文，保持原样。');
  if (/\p{N}/u.test(text)) return exclude('输入包含数字，保持原样。');
  if (/:\/\/|www\.|@/i.test(text)) return exclude('网址或地址不参与纠正，保持原样。');
  if (/^(?:const|let|var|function|class|interface|type|import|export|return|throw|if|else|for|while|switch|case|new)\s+\S/.test(text)) {
    return exclude('检测到代码语句结构，保持原样。');
  }

  const caseFeature = analyzeCase(text);
  if (caseFeature.kind === 'identifier' || caseFeature.kind === 'acronym') {
    return exclude(caseFeature.kind === 'identifier'
      ? '代码标识符不参与纠正，保持命名原样。'
      : '全大写缩写不参与纠正，保持原样。', caseFeature.signal);
  }
  if (!/^[A-Za-züÜ]+(?:'[A-Za-züÜ]+)*(?: +[A-Za-züÜ]+(?:'[A-Za-züÜ]+)*)*$/.test(text)) {
    return exclude('检测到代码符号或非支持字符，保持原样。');
  }

  const pinyin = analyzePinyin(text);
  const dictionary = lookupDictionary(text);
  // 已知完整词不因残缺音节前缀被描述为合法拼音，保留前缀说明。
  const pinyinSignal: Signal = !pinyin.valid && pinyin.prefix && dictionary.found
    ? { name: 'pinyin', hit: false, status: 'miss', detail: '当前完整词不能切分为合法拼音；末尾仅有音节前缀可能，不构成拼音命中。' }
    : pinyin.signal;
  const signals = [pinyinSignal, dictionary.signal, caseFeature.signal];
  const inputMode = ctx.inputMode ?? 'zh';

  if (ctx.app === 'chat') return pass('聊天场景采用保守策略，仅展示信号，不主动纠正。', signals);
  if (pinyin.valid && dictionary.found) {
    return pass('拼音与词典信号同时命中，语言意图存在歧义，保持原样。', signals, 60);
  }
  if (CONSERVATIVE_WORDS.has(text.toLowerCase()) || text.length <= 3) {
    return pass('命中固定保守词或短词保护规则，不凭短文本猜测意图，保持原样。', signals, 90);
  }
  if (caseFeature.kind === 'inverted') {
    if (!dictionary.found) return pass('疑似大小写倒置，但词典未确认该词；不猜测修复，保持原样。', signals, 50);
    return {
      decision: 'auto-correct', confidence: 96,
      reason: '词典确认已知单词，且检测到大小写倒置；仅提供修复建议，不修改原文本。',
      suggestion: text[0].toUpperCase() + text.slice(1).toLowerCase(), signals,
    };
  }
  if (pinyin.valid) {
    if (pinyin.syllables.length < 2) return pass('仅有合法单音节，证据不足以判断输入模式，保持原样。', signals, 60);
    if (inputMode === 'zh') return pass('合法多音节拼音与当前中文态一致，无需切换。', signals, 95);
    return {
      decision: 'auto-correct', confidence: 90,
      reason: '可完整切分为多音节拼音，且未命中英文词典；建议中文态，但不修改原文本。',
      suggestion: '建议切换到中文态', signals,
    };
  }
  if (dictionary.found) {
    if (inputMode === 'en') return pass('英文词典命中，与当前英文态一致，无需切换。', signals, 95);
    return {
      decision: 'auto-correct', confidence: dictionary.technical ? 97 : 90,
      reason: '技术场景下完整命中英文词典，且不是合法拼音；仅建议英文态，不修改原文本。',
      suggestion: '建议切换到英文态', signals,
    };
  }
  return pass('信号不足以确认语言意图；未知输入不等于错误，保持原样。', signals, 40);
}
