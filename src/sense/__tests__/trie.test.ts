import { describe, expect, it } from 'vitest';
import { dictionarySize, dictionaryStats, lookupDictionary, WordTrie } from '../trie';

describe('真实 Trie 存储与频率', () => {
  it('用户查询完整单词才命中，防止遍历到公共前缀就当作收录', () => {
    const trie = new WordTrie();
    trie.insert('hello', 'high');
    trie.insert('help', 'medium');
    expect(trie.lookup('hello')).toEqual({ word: 'hello', frequency: 'high', technical: false });
    expect(trie.lookup('hell')).toBeUndefined();
    expect(trie.lookup('helloworld')).toBeUndefined();
    expect(trie.lookup('help')?.frequency).toBe('medium');
    expect(trie.hasPrefix('hel')).toBe(true);
    expect(trie.hasPrefix('hex')).toBe(false);
  });

  it('用户看到去重条目数且重复词保留较高频率与技术属性，防止词库数字虚高或覆盖降级', () => {
    const trie = new WordTrie();
    trie.insert('Hello', 'high');
    trie.insert('hello', 'medium', true);
    trie.insert('HELLO', 'medium');
    trie.insert('help', 'medium');
    expect(trie.size).toBe(2);
    expect(trie.lookup('HELLO')).toEqual({ word: 'hello', frequency: 'high', technical: true });
    expect(trie.stats).toEqual({ total: 2, high: 1, medium: 1, technical: 1 });
  });

  it('空词不会被插入或计数，防止根节点冒充完整词', () => {
    const trie = new WordTrie();
    trie.insert('', 'high');
    expect(trie.size).toBe(0);
    expect(trie.lookup('')).toBeUndefined();
  });

  it('查询结果被调用方修改不污染后续判定，防止共享词典状态泄漏', () => {
    const trie = new WordTrie();
    trie.insert('hello', 'high');
    const entry = trie.lookup('hello')!;
    entry.frequency = 'medium';
    expect(trie.lookup('hello')?.frequency).toBe('high');
  });

  it('用户页脚显示有实收规模的去重词库，防止占位统计或只存少量演示词', () => {
    expect(typeof dictionarySize).toBe('number');
    expect(dictionarySize).toBeGreaterThanOrEqual(330);
    expect(dictionarySize).toBeLessThanOrEqual(800);
    expect(dictionaryStats.high).toBeGreaterThanOrEqual(300);
    expect(dictionaryStats.technical).toBeGreaterThanOrEqual(30);
  });

  it.each([
    'hello', 'world', 'people', 'water', 'time', 'year', 'work', 'home', 'family', 'friend',
    'school', 'book', 'read', 'write', 'learn', 'think', 'know', 'make', 'take', 'give',
    'good', 'great', 'small', 'large', 'right', 'left', 'first', 'last', 'next', 'today',
    'tomorrow', 'morning', 'night', 'life', 'name', 'number', 'day', 'week', 'month', 'child',
  ])('用户查询日常高频词 %s 命中高频档，防止只有技术词能查到', (input) => {
    expect(lookupDictionary(input)).toMatchObject({ found: true, frequency: 'high', signal: { name: 'dict', hit: true, status: 'hit' } });
  });

  it.each([
    'github', 'npm', 'javascript', 'typescript', 'python', 'react', 'vue', 'node', 'docker', 'kubernetes',
    'git', 'commit', 'branch', 'merge', 'rebase', 'deploy', 'debug', 'async', 'await', 'const',
    'let', 'var', 'function', 'return', 'import', 'export', 'class', 'interface', 'enum', 'null',
    'undefined', 'boolean', 'string', 'array', 'object', 'promise', 'console', 'terminal', 'webpack', 'vite',
  ])('用户查询技术词或关键字 %s 必须精确收录，防止技术库只是标称数量', (input) => {
    expect(lookupDictionary(input)).toMatchObject({ found: true, technical: true });
  });

  it('用户查询 github 得到中频技术档而非臆测概率，防止技术属性替代真实频率', () => {
    expect(lookupDictionary('GitHub')).toMatchObject({ found: true, frequency: 'medium', technical: true });
    expect(lookupDictionary('github').signal.detail).toMatch(/中频|技术/);
  });

  it('用户输入 npm install 要全部词命中才算技术短语，防止只识别第一个词', () => {
    expect(lookupDictionary('npm install')).toMatchObject({ found: true, technical: true, frequency: 'medium' });
    expect(lookupDictionary('npm qzxv')).toMatchObject({ found: false, frequency: null, signal: { hit: false, status: 'uncertain' } });
  });

  it.each(['nihao', 'qzxv', 'unknown', 'gith', 'helloworld'])('用户查询 %s 未命中就诚实报告，防止前缀或猜词膨胀为词典命中', (input) => {
    expect(lookupDictionary(input)).toMatchObject({ found: false, frequency: null, signal: { hit: false } });
  });
});
