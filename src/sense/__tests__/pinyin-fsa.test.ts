import { describe, expect, it } from 'vitest';
import { analyzePinyin } from '../pinyin-fsa';

describe('拼音合法音节表与动态规划', () => {
  it.each([
    ['a', ['a']], ['e', ['e']], ['o', ['o']], ['ai', ['ai']],
    ['an', ['an']], ['ang', ['ang']], ['ao', ['ao']], ['ba', ['ba']],
    ['bai', ['bai']], ['ban', ['ban']], ['bei', ['bei']], ['beng', ['beng']],
    ['bian', ['bian']], ['bing', ['bing']], ['bo', ['bo']], ['bu', ['bu']],
    ['can', ['can']], ['cang', ['cang']], ['chi', ['chi']], ['chong', ['chong']],
    ['chuang', ['chuang']], ['chui', ['chui']], ['ci', ['ci']], ['cuo', ['cuo']],
    ['de', ['de']], ['dei', ['dei']], ['dian', ['dian']], ['dong', ['dong']],
    ['dui', ['dui']], ['er', ['er']], ['fo', ['fo']], ['gei', ['gei']],
    ['guang', ['guang']], ['he', ['he']], ['hui', ['hui']], ['jiang', ['jiang']],
    ['jiong', ['jiong']], ['jue', ['jue']], ['kun', ['kun']], ['lian', ['lian']],
    ['lv', ['lv']], ['lve', ['lve']], ['nü', ['nv']], ['nüe', ['nve']],
    ['lü', ['lv']], ['lüe', ['lve']], ['nv', ['nv']], ['nve', ['nve']],
    ['me', ['me']], ['man', ['man']], ['neng', ['neng']], ['ou', ['ou']],
    ['piao', ['piao']], ['qiong', ['qiong']], ['que', ['que']], ['rou', ['rou']],
    ['shuang', ['shuang']], ['shui', ['shui']], ['tian', ['tian']], ['wai', ['wai']],
    ['xian', ['xian']], ["xi'an", ['xi', 'an']], ['xue', ['xue']], ['yuan', ['yuan']],
    ['zhong', ['zhong']], ['zhuang', ['zhuang']], ['zuo', ['zuo']], ['nihao', ['ni', 'hao']],
    ['zhongguo', ['zhong', 'guo']], ['beijing', ['bei', 'jing']],
    ['shanghai', ['shang', 'hai']], ['woaini', ['wo', 'ai', 'ni']],
    ['xiexie', ['xie', 'xie']], ['zaijian', ['zai', 'jian']],
    ['NIHAO', ['ni', 'hao']], ['NÜ', ['nv']],
  ] as const)('用户输入 %s 应按明确合法表切分，防止漏收音节或贪心误切', (input, syllables) => {
    const result = analyzePinyin(input);
    expect(result.valid).toBe(true);
    expect(result.syllables).toEqual(syllables);
    expect(result.signal).toMatchObject({ name: 'pinyin', hit: true, status: 'hit' });
  });

  it.each([
    'b', 'c', 'd', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm', 'n',
    'p', 'q', 'r', 's', 't', 'u', 'v', 'w', 'x', 'y', 'z',
    'str', 'qzxv', 'github', 'hello', 'send', 'and', 'unknown',
    'bong', 'fiong', 'jv', 'qong', 'shong', 'zheiX',
    '', ' ', 'ni hao', '你好', 'ni3hao', 'nǐhǎo', 'ni-hao',
    "'xian", "xian'", "xi''an", "str'an", 'xi’an', 'ni\nhao',
  ])('用户输入 %s 不能伪称完整拼音，防止笛卡尔积造音节和非拼音误报', (input) => {
    const result = analyzePinyin(input);
    expect(result.valid).toBe(false);
    expect(result.syllables).toEqual([]);
    expect(result.signal.hit).toBe(false);
    expect(result.signal.status).not.toBe('hit');
  });

  it('用户输入未完成的 nih 只提示前缀不确定，防止把残缺拼音当成合法多音节', () => {
    expect(analyzePinyin('nih')).toMatchObject({
      valid: false, prefix: true, signal: { status: 'uncertain', hit: false },
    });
  });

  it('用户输入 str 没有合法切分或前缀，防止所有未知串都被当作拼音候选', () => {
    expect(analyzePinyin('str')).toMatchObject({
      valid: false, prefix: false, signal: { status: 'miss', hit: false },
    });
  });

  it('用户输入 128 字符的完整拼音仍可切分，防止限长边界少算一个字符', () => {
    const result = analyzePinyin('ni'.repeat(64));
    expect(result.valid).toBe(true);
    expect(result.syllables).toHaveLength(64);
    expect(result.syllables[63]).toBe('ni');
  });

  it('用户输入超长合法拼音也跳过，防止绕过 128 字符的计算预算', () => {
    expect(analyzePinyin('a'.repeat(129))).toMatchObject({
      valid: false, syllables: [], signal: { status: 'uncertain', hit: false },
    });
  });

  it('用户输入长串结尾非法字母不能只接受合法前缀，防止部分匹配冒充整串匹配', () => {
    expect(analyzePinyin(`${'ni'.repeat(63)}qz`).valid).toBe(false);
  });
});
