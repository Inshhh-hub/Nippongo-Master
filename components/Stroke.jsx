'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { compareAll, compareStroke, describe, sample } from '@/lib/strokes';
import { get, set } from '@/lib/store';
import { logDay } from '@/lib/progress';

const W = 5.5;
/* Animated stroke order. step = null plays everything; a number shows strokes up to that one. */
export function StrokeAnim({ d, n, play = 0, step = null, numbers = true, className = '', color = 'var(--ink)', speed = 1 }) {
  const [lens, setLens] = useState(null);
  useEffect(() => { setLens(d.map((p) => sample(p).len)); }, [d]);
  let t = 0.15;
  return (
    <svg viewBox="0 0 109 109" className={className} role="img" aria-label="Stroke order">
      <path d="M54.5 3v103M3 54.5h103" stroke="var(--line)" strokeWidth="0.7" strokeDasharray="3 3" fill="none" />
      {d.map((p, i) => <path key={i} d={p} fill="none" stroke="var(--line)" strokeWidth={W} strokeLinecap="round" strokeLinejoin="round" />)}
      {lens && d.map((p, i) => {
        if (step !== null && i > step) return null;
        const L = lens[i] + 1, dur = Math.max(0.3, L / 75) / speed, delay = step === null ? t : i === step ? 0.05 : -9;
        t += dur + 0.22 / speed;
        return <path key={`${play}-${step}-${i}`} d={p} fill="none" stroke={step === i ? 'var(--red)' : color} strokeWidth={W} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={L} strokeDashoffset={L} style={{ animation: `draw ${dur}s ease-in-out ${delay}s forwards` }} />;
      })}
      {numbers && n.map(([x, y], i) => (step === null || i <= step) && <text key={i} x={x} y={y} fontSize="8.5" fontWeight="700" fill="var(--red)" fontFamily="var(--font-sans)">{i + 1}</text>)}
    </svg>
  );
}

/* Tracing canvas. guided: checks each stroke as you lift the pen. memory: compare on "Check". */
export function Pad({ g, id, onScore, startMode = 'guided', allowGuide = true }) {
  const cv = useRef(null), box = useRef(null), strokes = useRef([]), cur = useRef(null), scores = useRef([]);
  const [mode, setMode] = useState(startMode);
  const [n, setN] = useState(0), [msg, setMsg] = useState(null), [done, setDone] = useState(null), [play, setPlay] = useState(0), [show, setShow] = useState(false);

  const paint = useCallback(() => {
    const c = cv.current; if (!c) return;
    const r = c.getBoundingClientRect(), dpr = Math.min(3, window.devicePixelRatio || 1);
    if (c.width !== Math.round(r.width * dpr)) { c.width = c.height = Math.round(r.width * dpr); }
    const x = c.getContext('2d'), k = c.width / 109;
    x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, 109, 109);
    x.lineWidth = W; x.lineCap = x.lineJoin = 'round'; x.strokeStyle = getComputedStyle(c).color;
    for (const s of [...strokes.current, ...(cur.current ? [cur.current] : [])]) {
      x.beginPath(); x.moveTo(...s[0]);
      if (s.length === 1) x.lineTo(s[0][0] + 0.1, s[0][1]);
      for (let i = 1; i < s.length - 1; i++) x.quadraticCurveTo(s[i][0], s[i][1], (s[i][0] + s[i + 1][0]) / 2, (s[i][1] + s[i + 1][1]) / 2);
      if (s.length > 1) x.lineTo(...s[s.length - 1]);
      x.stroke();
    }
  }, []);
  const reset = useCallback(() => { strokes.current = []; cur.current = null; scores.current = []; setN(0); setMsg(null); setDone(null); setShow(false); paint(); }, [paint]);
  // keyed on the character, not the object: parents re-render whenever progress is saved
  const gid = g.c + g.d.length;
  useEffect(() => { reset(); }, [gid, mode, reset]);
  useEffect(() => { const ro = new ResizeObserver(paint); ro.observe(box.current); const mo = new MutationObserver(paint); mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); return () => { ro.disconnect(); mo.disconnect(); }; }, [paint]);

  const finish = (score, res) => {
    setDone({ score, ...res });
    if (id) { const w = get('writing', id) || { best: 0, n: 0 }; set('writing', id, { best: Math.max(w.best, score), n: w.n + 1, last: score }); logDay({ items: 1 }); }
    onScore?.(score);
  };
  const pt = (e) => { const r = cv.current.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 109, ((e.clientY - r.top) / r.height) * 109]; };
  const down = (e) => { if (done || (e.pointerType === 'mouse' && e.button)) return; e.preventDefault(); cv.current.setPointerCapture(e.pointerId); cur.current = [pt(e)]; paint(); };
  const move = (e) => { if (!cur.current) return; (e.nativeEvent.getCoalescedEvents?.() || [e]).forEach((q) => { const p = pt(q), l = cur.current[cur.current.length - 1]; if (Math.hypot(p[0] - l[0], p[1] - l[1]) > 0.8) cur.current.push(p); }); paint(); };
  const up = () => {
    if (!cur.current) return;
    const s = cur.current; cur.current = null;
    if (mode === 'guided') {
      const i = strokes.current.length, r = compareStroke(s, g.d[i]);
      if (r.score < 40) { setMsg({ bad: true, t: `Stroke ${i + 1}: ${r.tip || describe(g.d[i]) + '.'} Try it again.` }); paint(); return; }
      strokes.current.push(s); scores.current.push(r.score); setN(i + 1);
      setMsg({ t: r.score >= 85 ? `Stroke ${i + 1}: excellent.` : r.tip ? `Stroke ${i + 1} accepted. ${r.tip}` : `Stroke ${i + 1}: good.` });
      if (i + 1 === g.d.length) finish(Math.round(scores.current.reduce((a, b) => a + b, 0) / g.d.length), { per: scores.current.map((x) => ({ score: x })) });
    } else { strokes.current.push(s); setN(strokes.current.length); setMsg(null); }
    paint();
  };
  const undo = () => { strokes.current.pop(); scores.current.pop(); setN(strokes.current.length); setDone(null); setMsg(null); paint(); };
  const check = () => { const r = compareAll(strokes.current, g.d); finish(r.score, r); setShow(true); };
  const word = (s) => (s >= 90 ? 'Excellent' : s >= 75 ? 'Good' : s >= 60 ? 'Getting there' : 'Keep practising');

  return (
    <div className="w-full max-w-80 mx-auto">
      <div ref={box} className="relative aspect-square card overflow-hidden">
        <svg viewBox="0 0 109 109" className="absolute inset-0" aria-hidden="true">
          <path d="M54.5 3v103M3 54.5h103" stroke="var(--line)" strokeWidth="0.7" strokeDasharray="3 3" />
          {(mode === 'guided' || show) && g.d.map((p, i) => <path key={i} d={p} fill="none" stroke={show ? 'var(--pink)' : 'var(--mist)'} strokeWidth={W + 1.5} strokeLinecap="round" strokeLinejoin="round" />)}
        </svg>
        {mode === 'guided' && !done && n < g.d.length && <Hint key={`${n}-${play}`} d={g.d[n]} num={g.n[n]} i={n} />}
        <canvas ref={cv} className="absolute inset-0 size-full touch-none text-ink cursor-crosshair" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} aria-label={`Writing area for ${g.c}. ${g.d.length} strokes.`} />
      </div>
      <p className="mt-3 min-h-12 text-sm" aria-live="polite">
        {done ? <><b className="text-lg">{word(done.score)}: {done.score}/100.</b> {done.order && `The shapes are fine, but the order was ${done.order.join(', ')}. `}{done.extra > 0 && `You drew ${done.extra} extra stroke${done.extra > 1 ? 's' : ''}. `}{!done.order && (done.per || []).map((p, i) => p.tip && p.score < 70 ? `Stroke ${i + 1}: ${p.tip} ` : '').slice(0, 9).join('')}</>
          : msg ? <span className={msg.bad ? 'text-red font-bold' : ''}>{msg.t}</span>
            : mode === 'guided' ? <><b>Stroke {n + 1} of {g.d.length}.</b> {typeof window !== 'undefined' && describe(g.d[Math.min(n, g.d.length - 1)])}.</> : <>Write all {g.d.length} strokes from memory, then check.</>}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        {mode === 'memory' && !done && <button type="button" className="btn" disabled={!n} onClick={check}>Check</button>}
        <button type="button" className="btn2" onClick={reset}>{done ? 'Write again' : 'Reset'}</button>
        {!done && <button type="button" className="btn2" disabled={!n} onClick={undo}>Undo</button>}
        {mode === 'guided' && !done && <button type="button" className="btn2" onClick={() => setPlay(play + 1)}>Show stroke</button>}
        {allowGuide && <button type="button" className="btn2" onClick={() => setMode(mode === 'guided' ? 'memory' : 'guided')}>{mode === 'guided' ? 'From memory' : 'Trace with guide'}</button>}
      </div>
    </div>
  );
}
function Hint({ d, num, i }) {
  const [L, setL] = useState(0), [p, setP] = useState(null);
  useEffect(() => { const s = sample(d); setL(s.len + 1); setP(s.pts[0]); }, [d]);
  if (!L) return null;
  return (<svg viewBox="0 0 109 109" className="absolute inset-0 pointer-events-none" aria-hidden="true"><path d={d} fill="none" stroke="var(--red)" opacity="0.45" strokeWidth={W} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={L} strokeDashoffset={L} style={{ animation: `draw ${Math.max(0.5, L / 60)}s ease-in-out 0.1s forwards` }} /><circle cx={p[0]} cy={p[1]} r="4.2" fill="var(--red)" /><text x={p[0]} y={p[1] + 2.2} fontSize="6.2" fontWeight="700" textAnchor="middle" fill="var(--onred)">{i + 1}</text></svg>);
}

/* Full handwriting lesson for one item. glyphs: [{ c, d, n }] (two for combination sounds) */
export function WriteBox({ glyphs, id, onScore }) {
  const [i, setI] = useState(0), [play, setPlay] = useState(1), [step, setStep] = useState(null);
  const g = glyphs[Math.min(i, glyphs.length - 1)];
  const key = useMemo(() => glyphs.map((x) => x.c).join(''), [glyphs]);
  useEffect(() => { setI(0); setStep(null); setPlay((p) => p + 1); }, [key]);
  const [desc, setDesc] = useState([]);
  useEffect(() => { setDesc(g.d.map(describe)); }, [g.c, g.d.length]); // eslint-disable-line
  return (
    <div>
      {glyphs.length > 1 && <div className="flex gap-2 mb-4">{glyphs.map((x, j) => <button key={j} className="btn2 font-hand text-xl" aria-pressed={j === i} onClick={() => { setI(j); setStep(null); }}>{x.c}{j ? ' (small)' : ''}</button>)}</div>}
      <div className="grid gap-6 sm:grid-cols-2">
        <section>
          <h3 className="font-bold mb-2">Watch the stroke order</h3>
          <StrokeAnim d={g.d} n={g.n} play={play} step={step} className="w-full max-w-80 mx-auto card" />
          <div className="mt-3 flex flex-wrap gap-2 max-w-80 mx-auto">
            <button className="btn2" onClick={() => { setStep(null); setPlay(play + 1); }}>Replay</button>
            <button className="btn2" aria-label="Previous stroke" disabled={step === null || step === 0} onClick={() => setStep(step - 1)}>Back</button>
            <button className="btn2" disabled={step === g.d.length - 1} onClick={() => setStep(step === null ? 0 : step + 1)}>{step === null ? 'Step by step' : 'Next stroke'}</button>
          </div>
          <ol className="mt-3 max-w-80 mx-auto text-sm space-y-1">{desc.map((t, j) => <li key={j}><button className={`text-left min-h-8 ${j === step ? 'font-bold text-red' : ''}`} onClick={() => setStep(j)}><b>{j + 1}.</b> {t}.</button></li>)}</ol>
        </section>
        <section><h3 className="font-bold mb-2">Now you write it</h3><Pad g={g} id={id && (glyphs.length > 1 ? `${id}:${i}` : id)} onScore={onScore} /></section>
      </div>
    </div>
  );
}
