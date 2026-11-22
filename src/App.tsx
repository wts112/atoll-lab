import { useCallback, useRef, useState } from 'react';
import { Island, type IslandPulse } from './components/Island';
import { Lab } from './components/Lab';
import { QosCurve } from './components/QosCurve';
import { ClipQueue } from './components/ClipQueue';
import { dictionarySize } from './sense/trie';
import type { Verdict } from './sense/types';

export default function App() {
  const [pulse, setPulse] = useState<IslandPulse | null>(null);
  const sequence = useRef(0);
  const onDecision = useCallback((verdict: Verdict) => {
    if (verdict.decision === 'auto-correct') setPulse({ id: ++sequence.current, text: verdict.suggestion ?? '有一条纠正建议' });
  }, []);
  return <>
    <a className="skip-link" href="#sense-input">跳到输入框</a>
    <header className="site-header">
      <a href="#lab" className="brand" aria-label="灵屿感知实验室首页"><svg viewBox="0 0 36 36" aria-hidden="true"><ellipse cx="18" cy="20" rx="13" ry="8" fill="none" stroke="currentColor" strokeWidth="2.5" /><ellipse cx="18" cy="15" rx="8" ry="5" fill="var(--site-bg)" stroke="currentColor" strokeWidth="2.5" /><circle cx="18" cy="12" r="2" fill="currentColor" /></svg><span>灵屿<span className="brand-divider">/</span><span className="brand-subtitle">感知实验室</span></span></a>
      <Island pulse={pulse} />
      <a className="about-link" href="#about">关于这个实验</a>
    </header>
    <main>
      <Lab onDecision={onDecision} />
      <section className="experiments" aria-labelledby="experiments-title">
        <div className="section-intro"><div><p className="section-kicker">不打扰，也是一种能力。</p><h2 id="experiments-title">再看两个小实验</h2></div><p>一个让网络懂得退让，一个让复制有条不紊。<br />都是浏览器里的交互示意，不是系统级能力。</p></div>
        <div className="experiment-grid"><div id="qos"><QosCurve /></div><div id="clipboard"><ClipQueue /></div></div>
      </section>
      <section id="about" className="about-section" aria-labelledby="about-title">
        <div><span className="brand-word">Atoll Lab</span><h2 id="about-title">不是更大胆地猜，<br />而是更清楚地解释。</h2></div>
        <div className="about-copy"><p>《灵屿·感知实验室》把输入判定从黑盒里拿出来：合法拼音怎么切、词典有没有收录、什么时候应该保持原样。判定核心是可独立测试的 TypeScript 函数。</p><p>当前是浏览器原型。桌面端在开发中，本站未接入系统输入法、剪贴板或网络控制。磁吸文件、网络曲线与剪贴板队列均为演示。</p><div className="about-facts"><span>{dictionarySize} 个去重词条</span><span>输入不上传</span><span>零后端</span></div><p className="fine-print">词频档位为人工分组，不是语料统计；规则置信度不能替代真实用户评估。</p></div>
      </section>
    </main>
    <footer><span>灵屿 · 感知实验室</span><span>用 Qoder 开发的交互原型 · 2026</span><a href="#lab">回到实验台 ↑</a></footer>
  </>;
}
