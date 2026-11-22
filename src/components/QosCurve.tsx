import { useEffect, useId, useRef, useState } from 'react';
import { advanceQos, createQosState, injectJitter, type QosState } from '../network/qos';

const HISTORY_MS = 12_000;

interface Frame {
  state: QosState;
  samples: QosState[];
  hasRecovered: boolean;
}

function record(frame: Frame, state: QosState, hasRecovered = frame.hasRecovered): Frame {
  return {
    state,
    hasRecovered,
    samples: [...frame.samples, state]
      .filter((sample) => sample.elapsedMs >= state.elapsedMs - HISTORY_MS)
      .slice(-160),
  };
}

function drawChart(canvas: HTMLCanvasElement, context: CanvasRenderingContext2D, samples: QosState[]) {
  const bounds = canvas.getBoundingClientRect();
  const width = bounds.width;
  const height = bounds.height;
  if (width <= 0 || height <= 0 || samples.length === 0) return;

  const dpr = window.devicePixelRatio || 1;
  const pixelWidth = Math.round(width * dpr);
  const pixelHeight = Math.round(height * dpr);
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }
  context.setTransform(dpr, 0, 0, dpr, 0, 0);
  context.clearRect(0, 0, width, height);

  const left = 38;
  const right = width - 38;
  const top = 26;
  const bottom = height - 32;
  const plotWidth = right - left;
  const plotHeight = bottom - top;
  if (plotWidth <= 0 || plotHeight <= 0) return;

  const latestMs = samples[samples.length - 1].elapsedMs;
  const endMs = Math.max(HISTORY_MS, latestMs);
  const startMs = endMs - HISTORY_MS;
  const x = (time: number) => left + (time - startMs) / HISTORY_MS * plotWidth;
  const y = (value: number, maximum: number) => bottom - value / maximum * plotHeight;
  const accent = getComputedStyle(document.documentElement)
    .getPropertyValue('--site-accent').trim() || '#4b8f83';
  const gray = '#858b93';

  context.font = '11px system-ui, sans-serif';
  context.lineWidth = 1;
  context.fillStyle = gray;
  context.textAlign = 'left';
  context.fillText('ms', 8, 14);
  context.textAlign = 'right';
  context.fillText('MB/s', width - 2, 14);

  for (let index = 0; index <= 4; index += 1) {
    const gridY = bottom - index / 4 * plotHeight;
    context.strokeStyle = 'rgba(133, 139, 147, 0.2)';
    context.beginPath();
    context.moveTo(left, gridY);
    context.lineTo(right, gridY);
    context.stroke();
    context.textAlign = 'right';
    context.fillText(String(index * 15), left - 8, gridY + 4);
    context.textAlign = 'left';
    context.fillText(String(index * 2.5), right + 8, gridY + 4);
  }
  context.strokeStyle = gray;
  context.beginPath();
  context.moveTo(left, top);
  context.lineTo(left, bottom);
  context.lineTo(right, bottom);
  context.lineTo(right, top);
  context.stroke();
  context.textAlign = 'center';
  for (let index = 0; index <= 4; index += 1) {
    const time = startMs + index / 4 * HISTORY_MS;
    context.fillText(`${(time / 1000).toFixed(1)}s`, x(time), height - 9);
  }

  const lines = [
    { field: 'rttMs', maximum: 60, color: gray },
    { field: 'rateBudgetMbps', maximum: 10, color: accent },
  ] as const;
  for (const line of lines) {
    context.strokeStyle = line.color;
    context.fillStyle = line.color;
    context.lineWidth = 2;
    context.beginPath();
    samples.forEach((sample, index) => {
      const pointX = x(sample.elapsedMs);
      const pointY = y(sample[line.field], line.maximum);
      if (index === 0) context.moveTo(pointX, pointY);
      else context.lineTo(pointX, pointY);
    });
    context.stroke();
    const latest = samples[samples.length - 1];
    context.beginPath();
    context.arc(x(latest.elapsedMs), y(latest[line.field], line.maximum), 3, 0, Math.PI * 2);
    context.fill();
  }
}

export function QosCurve() {
  const headingId = useId();
  const [frame, setFrame] = useState<Frame>(() => {
    const state = createQosState();
    return { state, samples: [state], hasRecovered: false };
  });
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const samplesRef = useRef(frame.samples);
  const drawRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined;
    let lastTick = Date.now();
    let pageHidden = false;
    const stop = () => {
      if (interval !== undefined) clearInterval(interval);
      interval = undefined;
    };
    const start = () => {
      if (document.hidden || pageHidden || interval !== undefined) return;
      lastTick = Date.now();
      interval = setInterval(() => {
        const now = Date.now();
        const dtMs = now - lastTick;
        lastTick = now;
        setFrame((current) => record(current, advanceQos(current.state, dtMs)));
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
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext('2d');
    if (!context) return;
    const draw = () => drawChart(canvas, context, samplesRef.current);
    drawRef.current = draw;
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(draw);
    observer?.observe(canvas);
    window.addEventListener('resize', draw);
    draw();
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', draw);
      drawRef.current = null;
    };
  }, []);

  useEffect(() => {
    samplesRef.current = frame.samples;
    drawRef.current?.();
  }, [frame.samples]);

  const state = frame.state;
  const recovering = state.jitterRemainingMs > 0 || state.rateBudgetMbps < 8;

  return (
    <section className="experiment-card" aria-labelledby={headingId}>
      <div className="section-heading">
        <h3 id={headingId}>网络礼让曲线</h3>
        <span className="demo-tag">演示</span>
      </div>
      <p className="muted">模拟数据，算法为 AIMD 令牌桶；不会读取或调整真实网络</p>
      <div className="metric-row">
        <div className="metric"><span>RTT</span><strong aria-label="RTT">{state.rttMs.toFixed(1)} ms</strong></div>
        <div className="metric"><span>速率预算</span><strong aria-label="速率预算">{state.rateBudgetMbps.toFixed(1)} MB/s</strong></div>
        <div className="metric"><span>实际发送速率</span><strong aria-label="实际发送速率">{state.actualRateMbps.toFixed(1)} MB/s</strong></div>
        <div className="metric"><span>本次发送量</span><strong aria-label="本次发送量">{state.sentMb.toFixed(2)} MB</strong></div>
      </div>
      <canvas
        ref={canvasRef}
        className="qos-chart"
        role="img"
        aria-label="RTT 与速率预算实时双轴曲线，数值见上方指标"
      >RTT 与速率预算实时曲线；当前数据可通过文字指标读取。</canvas>
      <div className="chart-legend">
        <span><i aria-hidden="true" style={{ background: '#858b93' }} />RTT · 左轴 · ms</span>
        <span><i aria-hidden="true" style={{ background: 'var(--site-accent)' }} />速率预算 · 右轴 · MB/s</span>
      </div>
      <div className="button-row">
        <button type="button" className="button" onClick={() => setFrame((current) => record(current, injectJitter(current.state), true))}>注入 25ms 抖动</button>
        <button type="button" className="button button-secondary" onClick={() => setFrame((current) => record(current, {
          ...createQosState(),
          elapsedMs: current.state.elapsedMs,
          totalSentMb: current.state.totalSentMb,
        }, true))}>恢复</button>
      </div>
      <p className="muted" role="status" aria-live="polite" aria-atomic="true">
        {recovering ? '抖动恢复中' : frame.hasRecovered ? '已恢复' : '网络平稳'}
        {' · '}RTT {state.rttMs.toFixed(1)} ms · 速率预算 {state.rateBudgetMbps.toFixed(1)} MB/s
      </p>
    </section>
  );
}
