import { describe, expect, it } from 'vitest';
import { judge } from '../decide';
import type { AppContext, InputMode } from '../types';

const conservativeWords = [
  'me', 'he', 'ban', 'man', 'send', 'and', 'can', 'so', 'no', 'a', 'an',
  'am', 'as', 'at', 'be', 'by', 'do', 'go', 'hi', 'i', 'if', 'in', 'is',
  'it', 'my', 'of', 'oh', 'ok', 'on', 'or', 'ox', 'to', 'up', 'us', 'we',
  'who', 'why', 'you', 'the', 'are', 'for', 'not', 'but', 'yes', 'she', 'him',
  'her', 'our', 'out', 'one', 'two', 'too', 'any', 'all', 'now', 'new',
  'see', 'say', 'may', 'ten', 'pen', 'fan', 'men', 'sun', 'son', 'ran',
  'run', 'sum', 'win', 'has', 'had', 'did', 'let', 'get', 'set', 'sin',
];

for (const app of ['ide', 'terminal'] as const) {
  for (const inputMode of ['zh', 'en'] as const) {
    describe(`${app}/${inputMode} 的保守词保护门`, () => {
      it.each(conservativeWords)('用户输入 %s 保留原样且无建议，防止短词或歧义词触发过度纠正', (input) => {
        const verdict = judge(input, { app, inputMode });
        expect(verdict.decision).toBe('pass');
        expect(verdict.suggestion).toBeUndefined();
      });
    });
  }
}

describe('判定融合：只建议，不修改文本', () => {
  it.each(['ide', 'terminal'] as const)('用户在 %s 中文态输入 github 时建议英文态，防止技术词漏判', (app) => {
    const result = judge('github', { app, inputMode: 'zh' });
    expect(result.decision).toBe('auto-correct');
    expect(result.suggestion).toContain('英文');
    expect(result.confidence).toBe(97);
    expect(result.signals.find((signal) => signal.name === 'dict')).toMatchObject({ hit: true, status: 'hit' });
    expect(result.signals.find((signal) => signal.name === 'pinyin')).toMatchObject({ hit: false });
  });

  it('用户未选择输入模式时按中文态处理，防止默认模式悄悄漂移', () => {
    expect(judge('github', { app: 'ide' })).toMatchObject({ decision: 'auto-correct', suggestion: expect.stringContaining('英文') });
  });

  it.each(['ide', 'terminal'] as const)('用户在 %s 英文态输入 github 无需切换，防止方向相同仍建议纠正', (app) => {
    expect(judge('github', { app, inputMode: 'en' }).decision).toBe('pass');
  });

  it.each(['ide', 'terminal'] as const)('用户在 %s 中文态输入 npm install 应按英文技术短语处理，防止空格直接触发排除', (app) => {
    const result = judge('npm install', { app, inputMode: 'zh' });
    expect(result.decision).toBe('auto-correct');
    expect(result.suggestion).toContain('英文');
    expect(result.signals.find((signal) => signal.name === 'dict')?.status).toBe('hit');
  });

  it('用户在英文态输入 npm install 保持原样，防止已正确模式被打扰', () => {
    const result = judge('npm install', { app: 'terminal', inputMode: 'en' });
    expect(result.decision).toBe('pass');
    expect(result.suggestion).toBeUndefined();
  });

  it('用户在英文态输入 nihao 得到中文态建议和真实切分，防止拼音被当作未知英文放过', () => {
    const result = judge('nihao', { app: 'ide', inputMode: 'en' });
    expect(result.decision).toBe('auto-correct');
    expect(result.suggestion).toContain('中文');
    expect(result.signals.find((signal) => signal.name === 'pinyin')?.detail).toContain('ni-hao');
    expect(result.signals.find((signal) => signal.name === 'dict')?.hit).toBe(false);
  });

  it('用户在中文态输入 nihao 保持原样，防止拼音本就匹配模式却被纠正', () => {
    const result = judge('nihao', { app: 'ide', inputMode: 'zh' });
    expect(result.decision).toBe('pass');
    expect(result.suggestion).toBeUndefined();
  });

  it.each(['zh', 'en'] as const)('用户在 %s 态输入 hELLO 建议 Hello，防止先被驼峰排除或误给模式建议', (inputMode) => {
    expect(judge('hELLO', { app: 'ide', inputMode })).toMatchObject({ decision: 'auto-correct', suggestion: 'Hello' });
  });

  it.each(['qZXV', 'nIHAO', 'qZ'])('用户输入未知倒置词 %s 保守放行，防止只凭大小写或拼音猜词', (input) => {
    const result = judge(input, { app: 'ide', inputMode: 'en' });
    expect(result.decision).toBe('pass');
    expect(result.suggestion).toBeUndefined();
  });

  it.each(['unknown', 'qzxv', 'str', 'nih', 'n', 'xian', 'me'])('用户英文态输入 %s 不被未知串或单音节误纠正', (input) => {
    expect(judge(input, { app: 'ide', inputMode: 'en' }).decision).toBe('pass');
  });

  it.each(['unknown', 'qzxv', 'str', 'nih', 'n'])('用户中文态输入 %s 不被词典未收录误认为英文', (input) => {
    expect(judge(input, { app: 'terminal', inputMode: 'zh' }).decision).toBe('pass');
  });

  it("用户英文态输入 xi'an 按撇号边界识别多音节，防止把分隔符当代码排除", () => {
    expect(judge("xi'an", { app: 'ide', inputMode: 'en' })).toMatchObject({ decision: 'auto-correct', suggestion: expect.stringContaining('中文') });
  });

  it('用户输入 send 获保守放行但拼音明确未命中，防止理由用虚假的拼音歧义兜底', () => {
    const result = judge('send', { app: 'ide', inputMode: 'zh' });
    expect(result.decision).toBe('pass');
    expect(result.reason).toMatch(/保守|短词/);
    expect(result.signals.find((signal) => signal.name === 'pinyin')).toMatchObject({ hit: false, status: 'miss' });
  });

  it('用户输入 me 显示合法单音节，防止保守放行时一律声称不是拼音', () => {
    const result = judge('me', { app: 'ide', inputMode: 'en' });
    expect(result.reason).toMatch(/歧义|共有/);
    expect(result.signals.find((signal) => signal.name === 'pinyin')).toMatchObject({ hit: true, status: 'hit', detail: expect.stringContaining('单音节') });
  });

  it('用户输入 hello 在中文技术场景可获英文建议，防止只有技术词能参与词典判定', () => {
    expect(judge('hello', { app: 'ide', inputMode: 'zh' })).toMatchObject({ decision: 'auto-correct', suggestion: expect.stringContaining('英文') });
  });

  it('用户输入含未知词的技术短语不被部分词命中带偏，防止前缀命中当作整句命中', () => {
    const result = judge('npm qzxv', { app: 'terminal', inputMode: 'zh' });
    expect(result.decision).toBe('pass');
    expect(result.signals.find((signal) => signal.name === 'dict')?.hit).toBe(false);
  });
});

describe('安全排除优先于纠正和聊天策略', () => {
  const excluded = [
    'useState', 'user_id', 'UserProfile', 'iPhone', 'API', 'HTTP', 'NASA', 'NIHAO',
    'const x = 1', 'foo()', 'a+b', '{ hello }', '<div>', 'npm install --save',
    'https://github.com', 'www.example.com', 'hello@example.com', './src',
    '123', '123.45', 'github2', '你好', '中文nihao', '🙂',
    'nihao\nhello', 'nihao\rhello', 'nihao\u2028hello', 'nihao\u2029hello',
    'nihao\thello', 'nihao\u0000', '', '   ', 'a'.repeat(129),
  ];
  for (const app of ['ide', 'chat'] as const) {
    it.each(excluded)(`用户在 ${app} 输入 %j 必须排除且无建议，防止标识符代码或不安全文本进入纠正`, (input) => {
      const result = judge(input, { app, inputMode: 'en' });
      expect(result.decision).toBe('hard-exclude');
      expect(result.suggestion).toBeUndefined();
      expect(result.signals.map((signal) => signal.name)).toEqual(['pinyin', 'dict', 'case']);
    });
  }

  for (const inputMode of ['zh', 'en'] as const) {
    it.each(['github', 'npm install', 'nihao', 'hELLO'])(`用户在聊天 ${inputMode} 态输入 %s 保守放行，防止聊天受到主动建议干扰`, (input) => {
      const result = judge(input, { app: 'chat', inputMode });
      expect(result.decision).toBe('pass');
      expect(result.suggestion).toBeUndefined();
    });
  }

  it.each(['github', 'nihao', 'hELLO', 'secret_very_private_93', 'p'.repeat(200)])('用户在密码框输入 %s 不运行特征也不回显，防止密码从解释或建议泄漏', (input) => {
    const result = judge(input, { app: 'password', inputMode: 'zh' });
    expect(result.decision).toBe('hard-exclude');
    expect(result.suggestion).toBeUndefined();
    expect(JSON.stringify(result)).not.toContain(input);
    expect(result.signals).toHaveLength(3);
    for (const signal of result.signals) {
      expect(signal).toMatchObject({ hit: false, status: 'uncertain' });
      expect(signal.detail).toMatch(/密码|跳过/);
    }
    expect(result.reason).toContain('密码');
  });

  it('用户密码输入无论长度或结构都得到相同输出，防止分类信号侧漏秘密结构', () => {
    const expected = {
      decision: 'hard-exclude', confidence: 100,
      reason: '密码场景不参与分析，保持原样。',
      signals: [
        { name: 'pinyin', hit: false, status: 'uncertain', detail: '密码场景：已跳过拼音分析。' },
        { name: 'dict', hit: false, status: 'uncertain', detail: '密码场景：已跳过词典查询。' },
        { name: 'case', hit: false, status: 'uncertain', detail: '密码场景：已跳过大小写分析。' },
      ],
    };
    expect(judge('', { app: 'password' })).toEqual(expected);
    expect(judge('private\n123'.repeat(100), { app: 'password' })).toEqual(expected);
  });

  it.each([
    ['github', 'ide', 'zh'], ['nihao', 'ide', 'en'], ['me', 'terminal', 'en'],
    ['qzxv', 'ide', 'zh'], ['hELLO', 'ide', 'en'], ['useState', 'ide', 'zh'],
    ['nihao', 'chat', 'en'], ['secret', 'password', 'zh'],
  ] as const)('用户查看 %s / %s / %s 解释时始终有三路中文信号，防止 UI 缺卡或暴露内部状态', (input, app: AppContext, inputMode: InputMode) => {
    const result = judge(input, { app, inputMode });
    expect(result.signals.map((signal) => signal.name)).toEqual(['pinyin', 'dict', 'case']);
    for (const signal of result.signals) {
      expect(signal.detail).toMatch(/[\u3400-\u9fff]/);
      expect(signal.hit).toBe(signal.status === 'hit');
    }
    expect(result.reason).toMatch(/[\u3400-\u9fff]/);
    expect(Number.isFinite(result.confidence)).toBe(true);
    expect(result.confidence).toBeGreaterThanOrEqual(0);
    expect(result.confidence).toBeLessThanOrEqual(100);
  });
});
