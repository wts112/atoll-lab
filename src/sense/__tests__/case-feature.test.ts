import { describe, expect, it } from 'vitest';
import { analyzeCase } from '../case-feature';

describe('大小写特征：先识别倒置，再保护标识符', () => {
  it.each(['hELLO', 'wORLD', 'qZXV', 'qZ'])('用户输入 %s 识别为倒置而非驼峰，防止已知词永远没有修复机会', (input) => {
    expect(analyzeCase(input)).toMatchObject({ kind: 'inverted', signal: { name: 'case', hit: true, status: 'hit' } });
  });

  it.each(['useState', 'UserProfile', 'user_id', 'iPhone', 'gItHuB'])('用户输入标识符 %s 识别为代码命名，防止误改变量大小写', (input) => {
    expect(analyzeCase(input)).toMatchObject({ kind: 'identifier', signal: { hit: true } });
  });

  it.each(['API', 'HTTP', 'NIHAO', 'OK'])('用户输入缩写 %s 不视为倒置，防止全大写缩写被修复为单词', (input) => {
    expect(analyzeCase(input)).toMatchObject({ kind: 'acronym', signal: { hit: true } });
  });

  it.each(['hello', 'Hello', 'a', 'I', 'npm install', 'nihao'])('用户输入普通大小写 %s 不报告异常，防止无特征也打出命中信号', (input) => {
    expect(analyzeCase(input)).toMatchObject({ kind: 'plain', signal: { hit: false, status: 'miss' } });
  });
});
