'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { isRight, shuffle } from '@/lib/quiz';
import { answered, logQuiz, SKILL } from '@/lib/progress';
import { say, stop } from '@/lib/audio';
import { toKana, toKata } from '@/lib/romaji';
import { Bar, Say } from './ui';
import { Pad } from './Stroke';
import Player from './Player';

/* Draws one question and reports the learner's answer. Used by lesson quizzes and mock exams. */
export function Question({ q, value, onAnswer, locked, reveal, exam }) {
  if (q.type === 'choice') return <Choice {...{ q, value, onAnswer, locked, reveal }} />;
  if (q.type === 'input') return <Input {...{ q, value, onAnswer, locked }} />;
  if (q.type === 'arrange') return <Arrange {...{ q, value, onAnswer, locked, exam }} />;
  if (q.type === 'match') return <Match {...{ q, onAnswer, locked }} />;
  return <Write {...{ q, onAnswer, locked }} />;
}
// context: show the passage or audio with the question (off on pages that already show them)
export function Prompt({ q, exam, context }) {
  return (<div className="mb-5">
    {context && q.text && <div lang="ja" className="rounded-2xl bg-mist p-5 mb-5 text-lg leading-[2]"><b className="block mb-1">{q.text.t}</b>{q.text.s.map((s) => s.j).join('')}</div>}
    <h2 className="text-lg font-bold" lang={q.titleEn ? 'ja' : undefined}>{q.title}</h2>
    {q.jp && <div className="mt-3 flex items-center gap-3">{q.audio && <Say text={q.audio.t} reading={q.audio.reading} />}<p lang="ja" className={q.big ? 'text-5xl sm:text-6xl font-hand leading-tight break-words' : 'text-2xl leading-relaxed'}>{q.jp}</p></div>}
    {q.sub && <p lang="ja" className="text-soft text-lg">{q.sub}</p>}
    {q.lines && (context || exam !== undefined) && <div className="mt-3"><Player lines={q.lines} once={exam} /></div>}
    {q.audio && !q.jp && <div className="mt-3 flex flex-wrap gap-3"><Say text={q.audio.t} reading={q.audio.reading} kana={q.audio.kana} label="Play" />{!exam && <Say text={q.audio.t} reading={q.audio.reading} kana={q.audio.kana} slow label="Play slowly" />}</div>}
    {q.hint && <p className="mt-2 text-soft">{q.hint}</p>}
  </div>);
}
function Choice({ q, value, onAnswer, locked, reveal }) {
  useEffect(() => {
    if (locked) return;
    const f = (e) => { if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; const o = q.options[+e.key - 1]; if (o) onAnswer(o); };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  }, [q, locked, onAnswer]);
  return (<div className={`grid gap-3 ${q.bigOptions ? 'grid-cols-2' : 'sm:grid-cols-2'}`}>{q.options.map((o, i) => {
    const right = reveal && o === q.answer, bad = reveal && o === value && !right;
    return (<button key={o} type="button" disabled={locked} aria-pressed={value === o} onClick={() => onAnswer(o)} className={`flex items-center gap-3 text-left min-h-14 px-4 py-3 rounded-2xl border-2 bg-card transition-colors ${right ? 'border-ok' : bad ? 'border-red bg-pink' : value === o ? 'border-ink' : 'border-line enabled:hover:border-ink'}`}>
      <span className="text-sm text-soft w-3 shrink-0" aria-hidden="true">{i + 1}</span><span className={q.bigOptions ? 'text-3xl font-hand break-words' : 'text-lg leading-snug'}>{o}{reveal && q.en?.[o] && <span className="block text-sm text-soft">{q.en[o]}</span>}</span>{right && <b className="ml-auto text-ok text-sm">Correct</b>}{bad && <b className="ml-auto text-red text-sm">Your answer</b>}</button>);
  })}</div>);
}
function Input({ q, value, onAnswer, locked }) {
  const [t, setT] = useState(value || ''), ref = useRef(null), comp = useRef(false);
  useEffect(() => { ref.current?.focus({ preventScroll: true }); }, []);
  const conv = (s, fin) => { if (!q.kanaInput) return s; const k = toKana(s, fin, q.kanaInput === 'katakana'); return q.kanaInput === 'katakana' ? toKata(k) : k; };
  return (<form className="flex flex-wrap gap-3" onSubmit={(e) => { e.preventDefault(); const v = conv(t.trim(), true); if (v) { setT(v); onAnswer(v); } }}>
    <input ref={ref} className="field !w-auto grow text-2xl" lang={q.kanaInput ? 'ja' : 'en'} aria-label={q.title} autoCapitalize="none" autoComplete="off" autoCorrect="off" spellCheck={false} value={t} disabled={locked} onCompositionStart={() => { comp.current = true; }} onCompositionEnd={(e) => { comp.current = false; setT(e.currentTarget.value); }} onChange={(e) => setT(comp.current || e.nativeEvent.inputType === 'deleteContentBackward' ? e.target.value : conv(e.target.value))} />
    {!locked && <button className="btn" disabled={!t.trim()}>Check</button>}
  </form>);
}
function Arrange({ q, value, onAnswer, locked, exam }) {
  const [sel, setSel] = useState(() => (value ? value.map((v) => q.pieces.indexOf(v)) : []));
  const push = (n) => { setSel(n); if (exam) onAnswer(n.length === q.pieces.length ? n.map((i) => q.pieces[i]) : undefined); };
  return (<div>
    <div className="min-h-16 rounded-2xl border-2 border-dashed border-line p-3 flex flex-wrap gap-2" aria-label="Your sentence">{sel.map((i, j) => <button key={i} type="button" disabled={locked} lang="ja" className="btn2 text-lg" onClick={() => push(sel.filter((_, k) => k !== j))}>{q.pieces[i]}</button>)}{!sel.length && <span className="text-soft self-center">Tap the words in order. Tap a word again to remove it.</span>}</div>
    <div className="mt-4 flex flex-wrap gap-2">{q.pieces.map((p, i) => <button key={i} type="button" lang="ja" className="btn2 text-lg" disabled={locked || sel.includes(i)} onClick={() => push([...sel, i])}>{p}</button>)}</div>
    {!locked && !exam && <button className="btn mt-5" disabled={sel.length !== q.pieces.length} onClick={() => onAnswer(sel.map((i) => q.pieces[i]))}>Check</button>}
  </div>);
}
function Match({ q, onAnswer, locked }) {
  const R = useMemo(() => shuffle(q.pairs.map((p) => p[1])), [q]);
  const [a, setA] = useState(null), [ok, setOk] = useState({}), [bad, setBad] = useState(null), miss = useRef(0);
  const tryIt = (r) => {
    if (a === null) return;
    if (q.pairs[a][1] === r) { const n = { ...ok, [a]: r }; setOk(n); setA(null); setBad(null); if (Object.keys(n).length === q.pairs.length) onAnswer(miss.current <= 1); }
    else { miss.current++; setBad(r); }
  };
  const cls = (done, on, wrong) => `min-h-14 px-3 py-2 rounded-2xl border-2 text-left ${done ? 'border-ok opacity-60' : wrong ? 'border-red bg-pink' : on ? 'border-ink bg-mist' : 'border-line bg-card'}`;
  return (<div><p className="text-soft text-sm mb-3">Choose a word, then its meaning. One slip is allowed.</p><div className="grid grid-cols-2 gap-3">
    <div className="grid gap-2 content-start">{q.pairs.map((p, i) => <button key={i} lang="ja" type="button" disabled={locked || i in ok} aria-pressed={a === i} className={cls(i in ok, a === i) + ' text-xl'} onClick={() => { setA(i); setBad(null); }}>{p[0]}</button>)}</div>
    <div className="grid gap-2 content-start">{R.map((r) => { const d = Object.values(ok).includes(r); return <button key={r} type="button" disabled={locked || d || a === null} className={cls(d, false, bad === r)} onClick={() => tryIt(r)}>{r}</button>; })}</div></div></div>);
}
function Write({ q, onAnswer, locked }) {
  const [i, setI] = useState(0), s = useRef([]);
  const score = (v) => { s.current[i] = v; if (i + 1 < q.glyphs.length) setTimeout(() => setI(i + 1), 900); else setTimeout(() => onAnswer(Math.round(s.current.reduce((a, b) => a + b, 0) / s.current.length)), 500); };
  return (<div className={locked ? 'pointer-events-none' : ''}>{q.glyphs.length > 1 && <p className="text-center text-soft mb-2">Character {i + 1} of {q.glyphs.length}</p>}<Pad key={i} g={q.glyphs[i]} startMode="memory" allowGuide={false} onScore={score} /></div>);
}

/* A full quiz: feedback after each answer, score and weak areas at the end, unlimited retakes. */
export default function Quiz({ make, kind = 'quiz', onDone, passMark, extra, context }) {
  const [round, setRound] = useState(0);
  const [qs, setQs] = useState(null), [i, setI] = useState(0), [ans, setAns] = useState(undefined), [log, setLog] = useState([]), [end, setEnd] = useState(null);
  const mk = useRef(make); mk.current = make;
  const top = useRef(null), next = useRef(null);
  useEffect(() => { let on = true; setQs(null); setI(0); setAns(undefined); setLog([]); setEnd(null); Promise.resolve(mk.current(round)).then((q) => on && setQs(q)); return () => { on = false; stop(); }; }, [round]);
  const q = qs?.[i];
  useEffect(() => { if (q?.audio && !q.audioOptional && i > 0) say(q.audio.t, q.audio); }, [q, i]);
  useEffect(() => { if (ans !== undefined && q?.type !== 'write') next.current?.focus({ preventScroll: true }); }, [ans, q]);
  if (!qs) return <p className="py-8 text-soft">Preparing questions…</p>;
  if (!qs.length) return <div className="card p-6"><p>There is nothing to practise here yet. Finish a lesson first, then come back.</p></div>;
  const answer = (a) => { const ok = isRight(q, a); setAns(a); setLog([...log, { q, a, ok }]); answered(q, ok); };
  const go = () => {
    stop();
    if (i + 1 < qs.length) { setI(i + 1); setAns(undefined); top.current?.scrollIntoView({ block: 'nearest' }); return; }
    const skills = {}; for (const l of log) { (skills[l.q.skill] ||= [0, 0]); skills[l.q.skill][1]++; if (l.ok) skills[l.q.skill][0]++; }
    const r = { right: log.filter((l) => l.ok).length, total: log.length, skills }; r.pct = Math.round((100 * r.right) / r.total);
    logQuiz(kind, r, extra); setEnd(r); onDone?.(r);
  };
  if (end) {
    const miss = log.filter((l) => !l.ok);
    return (<div className="card p-6 rise"><p className="text-5xl font-bold">{end.right}/{end.total}</p><p className="mt-1 text-lg">{end.pct === 100 ? 'Every answer correct.' : end.pct >= 80 ? 'Strong result.' : passMark && end.pct >= passMark ? 'Passed. Review the misses below.' : 'Review the misses below, then try again.'}</p>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">{Object.entries(end.skills).map(([k, [r, t]]) => <div key={k}><div className="flex justify-between text-sm"><b>{SKILL[k]}</b><span>{r} of {t}</span></div><Bar value={r} max={t} label={SKILL[k]} tone={r / t >= 0.8 ? 'bg-ok' : 'bg-red'} /></div>)}</div>
      {miss.length > 0 && <><h3 className="h2 mt-7">What to improve</h3><ul className="mt-3 divide-y divide-line">{miss.map((l, j) => <li key={j} className="py-3"><p className="font-bold">{l.q.title} <span lang="ja">{l.q.jp}</span></p>{l.q.type !== 'match' && l.q.type !== 'write' && <p className="text-sm text-soft">Your answer: {Array.isArray(l.a) ? l.a.join(' ') : l.a}. Correct: {Array.isArray(l.q.answer) ? l.q.answer.join(' ') : l.q.answer}.</p>}<p className="text-sm">{l.q.explain}</p></li>)}</ul><p className="mt-3 text-sm text-soft">These will appear more often in Revision.</p></>}
      <div className="mt-6 flex flex-wrap gap-3"><button className="btn" onClick={() => setRound(round + 1)}>New questions</button></div></div>);
  }
  const ok = ans !== undefined && isRight(q, ans);
  return (<div ref={top} className="card p-5 sm:p-7 scroll-mt-24">
    <div className="flex items-center gap-4 mb-6"><div className="grow"><Bar value={i + (ans !== undefined ? 1 : 0)} max={qs.length} label="Quiz progress" /></div><span className="text-sm text-soft tabular-nums">{i + 1} of {qs.length}</span></div>
    <div key={`${round}-${i}`} className="rise"><Prompt q={q} context={context} /><Question q={q} value={ans} onAnswer={answer} locked={ans !== undefined} reveal={ans !== undefined} /></div>
    {ans !== undefined && <div className={`rise mt-6 rounded-2xl p-4 ${ok ? 'bg-mist' : 'bg-pink'}`} role="status"><p className="font-bold">{ok ? 'Correct' : 'Not quite'}{!ok && !['match', 'write', 'choice'].includes(q.type) && <> The answer is <span lang="ja">{Array.isArray(q.answer) ? q.answer.join(' ') : q.answer}</span></>}</p><p>{q.explain}</p><button ref={next} className="btn mt-4" onClick={go}>{i + 1 < qs.length ? 'Next question' : 'See my score'}</button></div>}
  </div>);
}
