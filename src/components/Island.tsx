import { useEffect, useRef, useState } from 'react';

export interface IslandPulse { id: number; text: string }
type IslandState = 'micro' | 'pulse' | 'magnet' | 'expanded';

export function Island({ pulse }: { pulse: IslandPulse | null }) {
  const [state, setState] = useState<IslandState>('micro');
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!pulse) return;
    setState('pulse');
    const timer = window.setTimeout(() => setState(current => current === 'pulse' ? 'micro' : current), 2500);
    return () => window.clearTimeout(timer);
  }, [pulse]);
  useEffect(() => {
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setState('micro'); trigger.current?.focus(); }
    };
    document.addEventListener('keydown', dismiss);
    return () => document.removeEventListener('keydown', dismiss);
  }, []);
  const opened = state === 'expanded' || state === 'magnet';
  return <div className={`island island-${state}`}>
    <button className="island-trigger" type="button" ref={trigger} aria-label={opened ? '收起灵动岛' : '展开灵动岛'} aria-expanded={opened} aria-controls="island-panel" onClick={() => setState(opened ? 'micro' : 'expanded')}>
      <span className="island-orbit" aria-hidden="true" />
      <span>{state === 'pulse' ? pulse?.text : state === 'magnet' ? '文件暂存架' : state === 'expanded' ? '灵屿控制台' : '感知中'}</span>
      <span className="island-indicator" aria-hidden="true">{opened ? '−' : '+'}</span>
    </button>
    {opened && <div id="island-panel" className="island-panel">
      <div className="island-panel-heading"><span>{state === 'magnet' ? '磁吸态' : '展开态'}</span><span className="demo-tag">演示</span></div>
      {state === 'expanded' ? <>
        <nav aria-label="灵动岛快捷入口"><a href="#lab" onClick={() => setState('micro')}>输入判定实验室</a><a href="#qos" onClick={() => setState('micro')}>网络礼让曲线</a><a href="#clipboard" onClick={() => setState('micro')}>剪贴板队列</a></nav>
        <button type="button" className="island-demo-button" onClick={() => setState('magnet')}>拖入文件演示</button>
      </> : <>
        <div className="file-shelf">{['灵感.txt', '草图.fig', '记录.md'].map(file => <div key={file}><span className="file-icon" aria-hidden="true">≡</span><span>{file}</span></div>)}</div>
        <p>3 个示例文件 · 不读取本机文件</p>
        <button type="button" className="island-demo-button" onClick={() => setState('expanded')}>返回快捷入口</button>
      </>}
    </div>}
  </div>;
}
