import { useEffect, useId, useState } from 'react';

const SAMPLES = ['把灵感留在这里。', 'npm run build', '周五 15:00，设计评审。'];

export function ClipQueue() {
  const headingId = useId();
  const [items, setItems] = useState<string[]>([]);
  const [consumed, setConsumed] = useState(0);
  const [generating, setGenerating] = useState(false);
  const exhausted = items.length > 0 && consumed === items.length;

  useEffect(() => {
    if (!generating) return;
    let interval: ReturnType<typeof setInterval> | undefined;
    let lastTick = Date.now();
    let elapsedMs = 0;
    let generated = 0;
    let pageHidden = false;
    let complete = false;
    const stop = () => {
      if (interval !== undefined) clearInterval(interval);
      interval = undefined;
    };
    const start = () => {
      if (document.hidden || pageHidden || complete || interval !== undefined) return;
      lastTick = Date.now();
      interval = setInterval(() => {
        const now = Date.now();
        elapsedMs += Math.max(0, now - lastTick);
        lastTick = now;
        const count = Math.min(SAMPLES.length, Math.floor(elapsedMs / 200));
        if (count > generated) {
          generated = count;
          setItems(SAMPLES.slice(0, count));
        }
        if (count === SAMPLES.length) {
          complete = true;
          stop();
          setGenerating(false);
        }
      }, 100);
    };
    const visibilityChange = () => document.hidden ? stop() : start();
    const pageHide = () => { pageHidden = true; stop(); };
    const pageShow = () => { pageHidden = false; start(); };
    document.addEventListener('visibilitychange', visibilityChange);
    window.addEventListener('pagehide', pageHide);
    window.addEventListener('pageshow', pageShow);
    start();
    return () => {
      stop();
      document.removeEventListener('visibilitychange', visibilityChange);
      window.removeEventListener('pagehide', pageHide);
      window.removeEventListener('pageshow', pageShow);
    };
  }, [generating]);

  const generate = () => {
    if (generating) return;
    setItems([]);
    setConsumed(0);
    setGenerating(true);
  };
  const paste = () => {
    if (generating || consumed >= items.length) return;
    setConsumed((count) => Math.min(count + 1, items.length));
  };

  return (
    <section className="experiment-card" aria-labelledby={headingId}>
      <div className="section-heading">
        <h3 id={headingId}>剪贴板队列</h3>
        <span className="demo-tag">演示</span>
      </div>
      <p className="muted">仅页面内队列，不读取系统剪贴板</p>
      <div className="button-row">
        <button type="button" className="button" onClick={generate} disabled={generating}>模拟连续复制 3 次</button>
        <button type="button" className="button button-secondary" onClick={paste} disabled={generating || consumed >= items.length}>粘贴下一条</button>
      </div>
      <p className="muted">
        {generating
          ? `正在模拟复制 ${items.length} / 3，每 200 ms 生成一条。`
          : exhausted
            ? '已全部粘贴，可再次模拟'
            : items.length === 0
              ? '点击「模拟连续复制 3 次」开始，内容只保留在当前页面。'
              : `队列中还有 ${items.length - consumed} 条，按复制顺序粘贴。`}
      </p>
      <ol className="clip-items" aria-label="页面内复制队列">
        {items.map((item, index) => (
          <li className="clip-item" key={item} data-consumed={index < consumed}>
            <span className="muted">{String(index + 1).padStart(2, '0')}</span>
            <span>{item}</span>
            <span className="muted">{index < consumed ? '已消费' : '待粘贴'}</span>
          </li>
        ))}
      </ol>
      <p role="status" aria-live="polite" aria-atomic="true">
        {consumed === 0 ? '尚未粘贴' : `已粘贴：${items[consumed - 1]}`}
      </p>
    </section>
  );
}
