'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { entries, get, useStore } from '@/lib/store';
import { dueIds, SKILL, tp, weakAreas } from '@/lib/progress';
import { shuffle } from '@/lib/quiz';
import { Head, Tabs } from '@/components/ui';
import { Flashcards } from '@/components/Cards';
import Quiz from '@/components/Quiz';
import { PRACTISE } from './Home';

const T = [['kana', 'Kana'], ['kanji', 'Kanji'], ['vocab', 'Vocabulary'], ['grammar', 'Grammar'], ['listening', 'Listening'], ['reading', 'Reading']];
export default function Revision() {
  useStore();
  const [run, setRun] = useState(null);
  const due = dueIds(), n = Object.fromEntries(T.map(([k]) => [k, due.filter((id) => tp(id) === k).length])), wrong = entries('wrong'), all = entries('srs'), weak = weakAreas();
  const soon = useMemo(() => { const e = Date.now(); return [['Tomorrow', 1], ['Next 7 days', 7], ['Next 30 days', 30]].map(([t, d]) => [t, all.filter(([, c]) => c.due > e && c.due <= e + d * 864e5).length]); }, [all.length, due.length]); // eslint-disable-line
  const start = (k) => { setRun({ k, ids: k === 'extra' ? shuffle(all).sort((a, b) => a[1].ease - b[1].ease || b[1].lapses - a[1].lapses).slice(0, 20).map(([id]) => id) : dueIds(k === 'all' ? null : [k], 50) }); window.scrollTo(0, 0); };
  if (run) return (<div className="max-w-2xl mx-auto"><button className="btn2 mb-6" onClick={() => setRun(null)}>Back to revision</button>{run.k === 'wrong' ? <Quiz context kind="revision" make={() => shuffle(entries('wrong')).slice(0, 15).map(([, q]) => ({ ...q, options: q.options && shuffle(q.options), pieces: q.pieces && shuffle(q.pieces) }))} /> : <Flashcards ids={run.ids} />}</div>);
  return (<div><Head title="Revision">Cards return just before you would forget them. The harder you find one, the sooner it comes back.</Head>
    <section className="card p-6 mb-8 flex flex-wrap items-center justify-between gap-5"><div><p className="text-5xl font-bold">{due.length}</p><p className="text-lg">{due.length === 1 ? 'card' : 'cards'} to revise today</p></div>{due.length ? <button className="btn" onClick={() => start('all')}>Revise {Math.min(50, due.length)} now</button> : all.length ? <button className="btn2" onClick={() => start('extra')}>Practise your hardest cards</button> : <Link className="btn" href="/course">Start a lesson to add cards</Link>}</section>
    <ul className="grid gap-4 grid-cols-2 lg:grid-cols-4 mb-8">{T.map(([k, t]) => <li key={k} className="card p-5 flex flex-col"><b>{t}</b><span className="text-3xl font-bold my-1">{n[k]}</span><button className="btn2 mt-auto" disabled={!n[k]} onClick={() => start(k)}>{n[k] ? 'Revise' : 'None due'}</button></li>)}<li className="card p-5 flex flex-col"><b>Past mistakes</b><span className="text-3xl font-bold my-1">{wrong.length}</span><button className="btn2 mt-auto" disabled={!wrong.length} onClick={() => start('wrong')}>{wrong.length ? 'Try again' : 'None'}</button></li></ul>
    <div className="grid gap-6 md:grid-cols-2"><section><h2 className="h2 mb-3">Coming up</h2><dl className="card px-5 divide-y divide-line">{soon.map(([t, v]) => <div key={t} className="flex justify-between py-3"><dt>{t}</dt><dd className="font-bold">{v}</dd></div>)}<div className="flex justify-between py-3"><dt>Cards in your collection</dt><dd className="font-bold">{all.length}</dd></div></dl></section>
      <section><h2 className="h2 mb-3">Recommended for you</h2><ul className="space-y-3">{weak.slice(0, 3).map((w) => <li key={w.k} className="card p-4">{SKILL[w.k]} is at {w.pct}% over {w.t} questions. <Link className="font-bold text-red underline underline-offset-4" href={PRACTISE[w.k]}>Practise it</Link></li>)}{!weak.length && <li className="card p-4">{all.length ? 'No weak skill stands out. Continue with your next lesson.' : 'Finish your first lesson and recommendations will appear here.'} <Link className="font-bold text-red underline underline-offset-4" href="/course">Go to my course</Link></li>}</ul></section></div></div>);
}
