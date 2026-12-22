'use client';
import { useEffect, useRef, useState } from 'react';
import { entries, get, set, useStore } from '@/lib/store';
import { EXAM, buildSection } from '@/lib/bank';
import { isRight } from '@/lib/quiz';
import { answered, logQuiz } from '@/lib/progress';
import { stop } from '@/lib/audio';
import { Bar, Head, Level, Loading, Tabs } from '@/components/ui';
import { Prompt, Question } from '@/components/Quiz';

const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.max(0, s % 60)).padStart(2, '0')}`;
export default function Mock() {
  useStore();
  const [lv, setLv] = useState(get('settings', 'level') || 5), [timed, setTimed] = useState(true), [run, setRun] = useState(null);
  const E = EXAM[lv], past = entries('mock').sort((a, b) => b[0] - a[0]);
  const parts = [['Vocabulary test', { ...pickPlan(E, ['read', 'ortho', 'context', 'mean']) }], ['Grammar test', pickPlan(E, ['form', 'order'])], ['Reading test', { passage: 4 }], ['Listening test', { clips: 4, quick: 6 }]];
  if (run) return <Exam key={run.k} {...run} onExit={() => { setRun(null); window.scrollTo(0, 0); }} again={() => setRun({ ...run, k: Date.now() })} />;
  const start = (title, sections, full) => { setRun({ k: Date.now(), lv, timed, title, sections, full }); window.scrollTo(0, 0); };
  return (<div><Head title="Mock tests">Original questions written in the style of the JLPT. They are not past papers and are not official.</Head>
    <div className="space-y-4 mb-8"><Level value={lv} onChange={setLv} /><Tabs label="Mode" value={timed ? 't' : 'p'} onChange={(v) => setTimed(v === 't')} items={[['t', 'Timed exam'], ['p', 'Practice, no timer']]} /></div>
    <section className="card p-6 mb-6 !border-red border-2"><h2 className="h2">Full N{lv} mock exam</h2><table className="w-full mt-4 text-left"><thead className="text-sm text-soft"><tr><th className="py-2 pr-3 font-normal">Section</th><th className="py-2 pr-3 font-normal">Our questions</th><th className="py-2 pr-3 font-normal">Our time</th><th className="py-2 font-normal">Real test</th></tr></thead><tbody>{E.sections.map((s) => { const n = size(s.plan, lv); return <tr key={s.id} className="border-t border-line align-top"><td className="py-3 pr-3 font-bold">{s.name}</td><td className="py-3 pr-3">{n}</td><td className="py-3 pr-3 whitespace-nowrap">{mins(s, n)} min</td><td className="py-3 whitespace-nowrap">{s.min} min</td></tr>; })}</tbody></table>
      <p className="mt-3 text-sm text-soft">Some sections are shorter than the real test. The time is reduced to match, so the pace is the same. In a timed exam, audio plays once and sections submit when time runs out.</p><button className="btn mt-5" onClick={() => start(`Full N${lv} mock exam`, E.sections, true)}>Start the full exam</button></section>
    <h2 className="h2 mb-3">Test one section</h2><ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 mb-10">{E.sections.map((s) => <li key={s.id} className="card p-5 flex flex-col"><b>{s.name}</b><span className="text-soft mb-4">{size(s.plan, lv)} questions, {mins(s, size(s.plan, lv))} minutes</span><button className="btn2 mt-auto" onClick={() => start(`N${lv}: ${s.name}`, [s])}>Start</button></li>)}</ul>
    <h2 className="h2 mb-3">Test one skill</h2><ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-10">{parts.map(([t, plan]) => { const n = size(plan, lv), sc = { id: t, name: t, min: Math.max(3, Math.round(n * (plan.passage ? 2.6 : plan.clips ? 1.3 : 0.8))), full: n, plan }; return <li key={t} className="card p-5 flex flex-col"><b>{t}</b><span className="text-soft mb-4">About {n} questions, {sc.min} minutes</span><button className="btn2 mt-auto" onClick={() => start(`N${lv} ${t.toLowerCase()}`, [sc])}>Start</button></li>; })}</ul>
    <h2 className="h2 mb-3">Your results</h2>{past.length ? <ul className="divide-y divide-line card px-5">{past.slice(0, 20).map(([t, m]) => <li key={t} className="py-3 flex flex-wrap justify-between gap-3"><span><b>{m.title}</b><span className="block text-sm text-soft">{new Date(+t).toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric' })}, {m.timed ? 'timed' : 'practice'}</span></span><b className="text-xl">{m.pct}%</b></li>)}</ul> : <p className="text-soft">Finished tests are listed here with their scores.</p>}
    <p className="mt-8 text-sm text-soft">For official sample questions, see <a className="underline" href="https://www.jlpt.jp/e/samples/forlearners.html" target="_blank" rel="noreferrer">jlpt.jp</a>. JLPT is run by the Japan Foundation and Japan Educational Exchanges and Services, which are not connected with this app.</p></div>);
}
function pickPlan(E, ks) { const o = {}; E.sections.forEach((s) => ks.forEach((k) => { if (s.plan[k]) o[k] = s.plan[k]; })); return o; }
const CLIPQ = { 5: 8, 4: 8, 3: 7, 2: 7, 1: 8 };
const size = (p, lv) => Object.entries(p).reduce((a, [k, n]) => a + (k === 'passage' ? Math.min(n, lv === 5 ? 4 : 3) * 2 : k === 'clips' ? CLIPQ[lv] : n), 0);
const mins = (s, n) => Math.max(3, Math.ceil((s.min * Math.min(1, n / s.full))));

function Exam({ lv, timed, title, sections, full, onExit, again }) {
  const [si, setSi] = useState(0), [qs, setQs] = useState(null), [err, setErr] = useState(null), [i, setI] = useState(0), [ans, setAns] = useState({}), [mark, setMark] = useState({}), [left, setLeft] = useState(null), [all, setAll] = useState([]), [stage, setStage] = useState('intro'), [sure, setSure] = useState(null), [tries, setTries] = useState(0);
  const end = useRef(0), S = sections[si], used = useRef(Date.now());
  useEffect(() => { let on = true; setQs(null); setErr(null); buildSection(lv, S.plan).then((q) => on && setQs(q)).catch((e) => on && setErr(e)); return () => { on = false; }; }, [lv, S, tries]);
  const submit = useRef(null);
  submit.current = () => {
    stop(); setSure(null);
    const r = [...all, { s: S, rows: qs.map((q, k) => ({ q, a: ans[k], ok: ans[k] !== undefined && isRight(q, ans[k]) })) }];
    setAll(r); setAns({}); setMark({}); setI(0);
    if (si + 1 < sections.length) { setSi(si + 1); setStage('intro'); } else { finish(r); setStage('report'); }
    window.scrollTo(0, 0);
  };
  const finish = (r) => {
    const rows = r.flatMap((x) => x.rows), skills = {};
    rows.forEach(({ q, ok }) => { (skills[q.skill] ||= [0, 0]); skills[q.skill][1]++; if (ok) skills[q.skill][0]++; answered(q, ok); });
    const right = rows.filter((x) => x.ok).length, res = { right, total: rows.length, skills, pct: Math.round((100 * right) / rows.length) };
    set('mock', String(Date.now()), { title, level: lv, timed, full: !!full, pct: res.pct, right, total: rows.length, sections: r.map((x) => [x.s.name, x.rows.filter((y) => y.ok).length, x.rows.length]), sec: Math.round((Date.now() - used.current) / 1000) });
    logQuiz('mock', res);
  };
  useEffect(() => {
    if (stage !== 'run' || !timed) return;
    const f = () => { const l = Math.ceil((end.current - Date.now()) / 1000); setLeft(Math.max(0, l)); if (l <= 0) { clearInterval(t); submit.current(); } };
    const t = setInterval(f, 500); f(); return () => clearInterval(t);
  }, [stage, timed, si]);
  useEffect(() => { if (stage !== 'run') return; const f = (e) => { e.preventDefault(); }; addEventListener('beforeunload', f); return () => removeEventListener('beforeunload', f); }, [stage]);
  useEffect(() => () => stop(), []);
  if (stage === 'report') return <Report {...{ all, title, lv, full, onExit, again }} />;
  if (err) return <div className="card p-6"><p>The test didn’t load. Check your connection.</p><button className="btn2 mt-3" onClick={() => setTries(tries + 1)}>Try again</button></div>;
  if (!qs) return <Loading what="the test" />;
  const lim = mins({ ...S }, qs.length);
  if (stage === 'intro') return (<div className="card p-7 max-w-2xl mx-auto"><p className="text-soft">{title}{sections.length > 1 && `, section ${si + 1} of ${sections.length}`}</p><h1 className="h1 mt-1">{S.name}</h1><p className="mt-4 text-lg">{qs.length} questions. {timed ? `${lim} minutes.` : 'No time limit.'}</p><ul className="mt-3 space-y-1 text-soft"><li>Move between questions freely and mark any to review later.</li><li>Answers and explanations appear in the final report.</li>{qs.some((q) => q.lines || q.audio) && <li>{timed ? 'Each audio plays once. Turn your sound on now.' : 'You can replay audio as often as you like.'}</li>}</ul><div className="mt-6 flex flex-wrap gap-3"><button className="btn" onClick={() => { end.current = Date.now() + lim * 60e3; setLeft(lim * 60); setStage('run'); }}>Start section</button><button className="btn2" onClick={onExit}>Leave the test</button></div></div>);
  const q = qs[i], nAns = qs.filter((_, k) => ans[k] !== undefined).length;
  const jump = (n) => { stop(); setI(n); setSure(null); };
  return (<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_16rem]">
    <div><div className="flex justify-between items-center mb-3"><p className="font-bold">{q.part}<span className="font-normal text-soft">, question {i + 1} of {qs.length}</span></p>{timed && <p className={`text-2xl font-bold tabular-nums ${left < 60 ? 'text-red' : ''}`} role="timer" aria-label="Time left">{mmss(left ?? 0)}</p>}</div>
      <div className="card p-5 sm:p-7" key={i}>{q.text && <div lang="ja" className="rounded-2xl bg-mist p-5 mb-6 text-lg leading-[2]"><b className="block mb-1">{q.text.t}</b>{q.text.s.map((s) => s.j).join('')}</div>}<Prompt q={q} exam={timed} /><Question q={q} exam value={ans[i]} onAnswer={(a) => setAns((p) => { const n = { ...p }; if (a === undefined) delete n[i]; else n[i] = a; return n; })} /></div>
      <div className="mt-5 flex flex-wrap justify-between gap-3"><button className="btn2" disabled={!i} onClick={() => jump(i - 1)}>Previous</button><button className="btn2" aria-pressed={!!mark[i]} onClick={() => setMark({ ...mark, [i]: !mark[i] })}>{mark[i] ? 'Marked for review' : 'Mark for review'}</button><button className="btn2" disabled={i === qs.length - 1} onClick={() => jump(i + 1)}>Next</button></div></div>
    <aside className="card p-4 h-fit lg:sticky lg:top-6"><h2 className="font-bold mb-3">{nAns} of {qs.length} answered</h2><ol className="grid grid-cols-8 lg:grid-cols-5 gap-1.5">{qs.map((_, k) => <li key={k}><button aria-current={k === i ? 'true' : undefined} aria-label={`Question ${k + 1}${ans[k] !== undefined ? ', answered' : ''}${mark[k] ? ', marked for review' : ''}`} onClick={() => jump(k)} className={`w-full min-h-10 rounded-lg text-sm border-2 ${k === i ? 'border-red' : mark[k] ? 'border-ink border-dashed' : 'border-transparent'} ${ans[k] !== undefined ? 'bg-ink text-paper font-bold' : 'bg-mist'}`}>{k + 1}</button></li>)}</ol><p className="mt-3 text-sm text-soft">Dark: answered. Dashed: marked.</p>
      {sure ? <div className="mt-4"><p className="font-bold">{sure === 'out' ? 'Leave without a score?' : nAns < qs.length ? `${qs.length - nAns} unanswered. Submit anyway?` : 'Submit this section?'}</p><div className="mt-2 flex gap-2"><button className="btn" onClick={() => (sure === 'out' ? onExit() : submit.current())}>{sure === 'out' ? 'Leave' : 'Submit'}</button><button className="btn2" onClick={() => setSure(null)}>Go back</button></div></div> : <div className="mt-4 flex flex-wrap gap-2"><button className="btn" onClick={() => setSure('in')}>Submit section</button><button className="btn2" onClick={() => setSure('out')}>Leave</button></div>}</aside></div>);
}
function Report({ all, title, lv, full, onExit, again }) {
  const rows = all.flatMap((x) => x.rows), right = rows.filter((x) => x.ok).length, pct = Math.round((100 * right) / rows.length), by = {};
  rows.forEach(({ q, ok }) => { (by[q.part] ||= [0, 0]); by[q.part][1]++; if (ok) by[q.part][0]++; });
  const weak = Object.entries(by).filter(([, [r, t]]) => r / t < 0.7).sort((a, b) => a[1][0] / a[1][1] - b[1][0] / b[1][1]), [f, setF] = useState('miss');
  const need = Math.round((EXAM[lv].pass / 180) * 100);
  return (<div className="space-y-8"><section className="card p-7"><p className="text-soft">{title}</p><p className="text-6xl font-bold mt-1">{pct}%</p><p className="text-lg">{right} of {rows.length} correct</p>
    {full && <p className="mt-3 max-w-2xl">The real N{lv} pass mark is {EXAM[lv].pass} of 180 scaled points (about {need}%), with a minimum in each scoring section. Real scores are scaled, so treat this percentage as a guide only. {pct >= need + 15 ? 'This result is comfortably above that line.' : pct >= need ? 'This result is close to that line, so keep a margin.' : 'This result is below that line.'}</p>}
    <div className="mt-6 flex flex-wrap gap-3"><button className="btn" onClick={again}>Take a new version</button><button className="btn2" onClick={onExit}>All mock tests</button></div></section>
    {all.length > 1 && <section><h2 className="h2 mb-3">By section</h2><div className="space-y-4">{all.map(({ s, rows: r }) => { const k = r.filter((x) => x.ok).length; return <div key={s.id}><div className="flex justify-between gap-3 mb-1"><b>{s.name}</b><span className="whitespace-nowrap">{k} of {r.length}</span></div><Bar value={k} max={r.length} label={s.name} tone={k / r.length >= 0.7 ? 'bg-ok' : 'bg-red'} /></div>; })}</div></section>}
    <section><h2 className="h2 mb-3">By question type</h2><div className="grid gap-4 sm:grid-cols-2">{Object.entries(by).map(([k, [r, t]]) => <div key={k}><div className="flex justify-between mb-1"><b>{k}</b><span>{r} of {t}</span></div><Bar value={r} max={t} label={k} tone={r / t >= 0.7 ? 'bg-ok' : 'bg-red'} /></div>)}</div>{weak.length > 0 && <p className="mt-5 card p-4"><b>Work on first:</b> {weak.slice(0, 3).map(([k]) => k.toLowerCase()).join(', ')}. The items you missed are already in your revision queue.</p>}</section>
    <section><h2 className="h2 mb-3">Answers and explanations</h2><Tabs label="Show" value={f} onChange={setF} items={[['miss', `Missed (${rows.length - right})`], ['all', `All (${rows.length})`]]} /><ol className="mt-4 divide-y divide-line card px-5">{rows.filter((r) => f === 'all' || !r.ok).map(({ q, a, ok }, k) => <li key={k} className="py-4"><p className="text-sm text-soft">{q.part}, {ok ? 'correct' : a === undefined ? 'not answered' : 'incorrect'}</p><p className="font-bold">{q.title}{q.titleEn && <span className="font-normal text-soft"> {q.titleEn}</span>}</p>{q.jp && <p lang="ja" className="text-xl">{q.jp}</p>}{a !== undefined && !ok && <p>Your answer: <span lang="ja">{Array.isArray(a) ? a.join(' ') : a}</span></p>}<p>Correct answer: <b lang="ja">{Array.isArray(q.answer) ? q.answer.join(' ') : q.answer}</b></p><p className="text-soft">{q.explain}</p></li>)}{f === 'miss' && right === rows.length && <li className="py-4">No mistakes in this test.</li>}</ol></section></div>);
}
