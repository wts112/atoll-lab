import { useEffect, useMemo, useRef, useState } from 'react';
import { judge } from '../sense/decide';
import type { AppContext, InputMode, Signal, Verdict } from '../sense/types';

const samples = ['github', 'npm install', 'useState', 'nihao', 'hELLO', 'user_id'];
const titles = { 'auto-correct': '自动纠正', pass: '保守放行', 'hard-exclude': '硬性排除' };
const apps: Record<AppContext, string> = { ide: '代码编辑器', terminal: '终端', chat: '聊天窗口', password: '密码场景（演示）' };
const signalNames: Record<Signal['name'], [string, string]> = {
  pinyin: ['拼音状态机', '合法音节 / 动态规划'],
  dict: ['英文词典', '前缀树 / 完整匹配'],
  case: ['大小写特征', '命名结构 / 大小写倒置'],
};
interface HistoryEntry { id: number; input: string; app: AppContext; mode: InputMode; verdict: Verdict }

export function Lab({ onDecision }: { onDecision: (verdict: Verdict) => void }) {
  const [input, setInput] = useState('');
  const [app, setApp] = useState<AppContext>('ide');
  const [mode, setMode] = useState<InputMode>('zh');
  const [cursor, setCursor] = useState(0);
  const [composing, setComposing] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const sequence = useRef(0);
  const field = useRef<HTMLInputElement>(null);
  const callback = useRef(onDecision);
  useEffect(() => { callback.current = onDecision; }, [onDecision]);
  const verdict = useMemo(() => judge(input, { app, inputMode: mode }), [input, app, mode]);
  const active = (input.trim().length > 0 || app === 'password') && !composing;

  useEffect(() => {
    if (!active || app === 'password') return;
    const timer = window.setTimeout(() => {
      const entry = { id: ++sequence.current, input, app, mode, verdict };
      setHistory(previous => [entry, ...previous].slice(0, 5));
      callback.current(verdict);
    }, 450);
    return () => window.clearTimeout(timer);
  }, [active, input, app, mode, verdict]);

  function selectSample(value: string) {
    setInput(value);
    setCursor(value.length);
    setComposing(false);
    field.current?.focus();
  }

  return (
    <section id="lab" className="lab" aria-labelledby="lab-title">
      <div className="lab-heading">
        <div><p className="section-kicker">把判断过程，放到台面上。</p><h1 id="lab-title">你的输入，<br className="mobile-break" />值得一个解释。</h1></div>
        <p className="intro">试着打几个字母，看看它会不会纠正你。<br />不猜你的心思，只把依据摆出来。</p>
      </div>
      <div className="workspace">
        <div className="input-surface">
          <div className="workspace-toolbar">
            <span className="section-label"><span className="status-dot" />输入判定实验室</span>
            <span className="local-note">仅在本机浏览器计算</span>
          </div>
          <div className="context-row">
            <label className="select-label">模拟场景<select aria-label="模拟场景" value={app} onChange={event => {
              const next = event.target.value as AppContext;
              if (app === 'password' || next === 'password') { setInput(''); setCursor(0); }
              setApp(next);
            }}>{Object.entries(apps).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select></label>
            <div className="mode-control" role="group" aria-label="模拟输入状态">
              <button type="button" aria-pressed={mode === 'zh'} onClick={() => setMode('zh')}>中文态</button>
              <button type="button" aria-pressed={mode === 'en'} onClick={() => setMode('en')}>英文态</button>
            </div>
          </div>
          <label htmlFor="sense-input" className="input-label">试着输入几个字母</label>
          <div className="input-line">
            <span className="input-prompt" aria-hidden="true">›</span>
            <input ref={field} id="sense-input" type={app === 'password' ? 'password' : 'text'} value={input} placeholder="例如 github，或 me" autoComplete="off" spellCheck={false} autoCapitalize="off" onChange={event => { setInput(event.target.value); setCursor(event.target.selectionStart ?? event.target.value.length); }} onSelect={event => setCursor(event.currentTarget.selectionStart ?? 0)} onCompositionStart={() => setComposing(true)} onCompositionEnd={() => setComposing(false)} />
            {input && <button type="button" className="clear-button" aria-label="清空输入" onClick={() => selectSample('')}>×</button>}
          </div>
          <div className="input-meta"><span>{Array.from(input).length} 字符 <span aria-hidden="true">/</span> 光标 {cursor}</span><span>最多分析 128 字符</span></div>
          <div className="examples"><span>试一试</span>{samples.map(sample => <button type="button" key={sample} onClick={() => selectSample(sample)}>{sample}</button>)}</div>
          <p className="scope-note">{app === 'password' ? '不要输入真实密码。此场景跳过分析，不写入判定历史。' : '输入状态为手动模拟，不会切换你的真实输入法，也不会改写输入。'}</p>
        </div>
        <section className={`verdict ${active ? verdict.decision : 'idle'}`} aria-label="最终决策" aria-live="polite">
          <div className="verdict-heading"><span className="section-label">最终决策</span><span className="demo-tag">规则演示</span></div>
          <div className="verdict-symbol" aria-hidden="true">{!active ? '◌' : verdict.decision === 'auto-correct' ? '↗' : verdict.decision === 'pass' ? '＝' : '⊘'}</div>
          <h2>{composing ? '正在组词，暂不判定' : active ? titles[verdict.decision] : '等你输入，先不下结论。'}</h2>
          <p className="verdict-reason">{active ? verdict.reason : composing ? '等输入法完成当前文字，再查看完整判断。' : '每一次纠正，都应该有迹可循。试试 github，再试试 me。'}</p>
          {active && verdict.suggestion && <div className="suggestion">{verdict.suggestion}</div>}
          <div className="confidence-label"><span>规则置信度</span><strong>{active ? `${verdict.confidence}%` : '—'}</strong></div>
          <div className="confidence-track" role="meter" aria-label="规则置信度" aria-valuemin={0} aria-valuemax={100} aria-valuenow={active ? verdict.confidence : 0}><span style={{ transform: `scaleX(${active ? verdict.confidence / 100 : 0})` }} /></div>
          <p className="fine-print">启发式评分，不是正确率或统计概率。</p>
        </section>
      </div>
      <div className="signals-heading"><h2>它依据什么判断？</h2><span>三路信号独立分析，安全规则优先。</span></div>
      <div className="signals">
        {(['pinyin', 'dict', 'case'] as const).map(name => {
          const signal = verdict.signals.find(item => item.name === name)!;
          return <article key={name} className="signal-card">
            <div className="signal-top"><h3>{signalNames[name][0]}</h3><span className={`signal-status ${active ? signal.status : ''}`}>{!active ? '等待输入' : signal.status === 'hit' ? '命中' : signal.status === 'miss' ? '未命中' : '不确定 / 跳过'}</span></div>
            <p className="signal-method">{signalNames[name][1]}</p>
            <p className="signal-detail">{active ? signal.detail : '输入后，在这里查看这一条信号的分析依据。'}</p>
          </article>;
        })}
      </div>
      <section className="history" aria-labelledby="history-title">
        <div className="history-heading"><h2 id="history-title">最近的判断</h2><span>最近 5 次 · 停顿后记录 · 刷新即清空</span></div>
        {history.length === 0 && <p className="history-empty">还没有记录。换一个词，或换一个场景，对比它的判断。</p>}
        <ol aria-label="最近判定" className="history-list">{history.map(entry => <li key={entry.id}>
          <code>{entry.input}</code><span className="history-context">{apps[entry.app]} / {entry.mode === 'zh' ? '中文态' : '英文态'}</span><strong>{titles[entry.verdict.decision]}</strong><p>{entry.verdict.reason}</p>
        </li>)}</ol>
      </section>
    </section>
  );
}
