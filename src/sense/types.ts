export type Decision = 'auto-correct' | 'pass' | 'hard-exclude';
export type AppContext = 'ide' | 'terminal' | 'chat' | 'password';
export type InputMode = 'zh' | 'en';

export interface JudgeContext {
  app: AppContext;
  inputMode?: InputMode;
}

export interface Signal {
  name: 'pinyin' | 'dict' | 'case';
  hit: boolean;
  status: 'hit' | 'miss' | 'uncertain';
  detail: string;
}

export interface Verdict {
  decision: Decision;
  confidence: number;
  reason: string;
  signals: Signal[];
  suggestion?: string;
}
