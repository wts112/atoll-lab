import type { Signal } from './types';

export type CaseKind = 'plain' | 'inverted' | 'identifier' | 'acronym';

export interface CaseAnalysis {
  kind: CaseKind;
  signal: Signal;
}

export function analyzeCase(input: string): CaseAnalysis {
  if (input.length > 128) {
    return {
      kind: 'plain',
      signal: { name: 'case', hit: false, status: 'uncertain', detail: '超过 128 字符，已跳过大小写分析。' },
    };
  }
  const text = input.trim();
  let kind: CaseKind = 'plain';
  let detail = '未发现大小写倒置、全大写缩写或标识符特征。';
  if (/^[a-z][A-Z]+$/.test(text)) {
    kind = 'inverted';
    detail = '首字母小写、后续字母全大写，疑似大小写倒置；需词典确认后才建议修复。';
  } else if (/^[A-Z]{2,}$/.test(text)) {
    kind = 'acronym';
    detail = '检测到全大写缩写，保持原样以保护缩写含义。';
  } else if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(text) && (text.includes('_') || /[a-z][A-Z]/.test(text))) {
    kind = 'identifier';
    detail = '检测到驼峰或下划线标识符，保持代码命名原样。';
  }
  const hit = kind !== 'plain';
  return { kind, signal: { name: 'case', hit, status: hit ? 'hit' : 'miss', detail } };
}
