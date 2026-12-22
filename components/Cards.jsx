'use client';
import { useEffect, useState } from 'react';
import { item } from '@/lib/data';
import { get } from '@/lib/store';
import { grade, logDay } from '@/lib/progress';
import { romaji } from '@/lib/romaji';
import { Bar, Loading, Say } from './ui';
import { Sentence } from './Jp';

/* Flashcards for any mix of item ids. Each rating schedules the next review. */
export function Flashcards({ ids, onDone, doneText = 'That’s every card for now.' }) {
  const [queue, setQueue] = useState(ids), [seen, setSeen] = useState(0), [flip, setFlip] = useState(false), [d, setD] = useState(null);
  const key = ids.join('|');
  useEffect(() => { setQueue(key ? key.split('|') : []); setSeen(0); setFlip(false); }, [key]);
  const id = queue[0];
  useEffect(() => { let on = true; setD(null); if (id) item(id).then((x) => { if (!on) return; if (x) setD(x); else setQueue((q) => q.slice(1)); }).catch((e) => on && setD({ error: e })); return () => { on = false; }; }, [id, queue.length]);
  const rate = (g) => { grade(id, g); logDay({ items: 1 }); setFlip(false); setSeen(seen + 1); setQueue(g === 'again' ? [...queue.slice(1), id] : queue.slice(1)); if (queue.length === 1 && g !== 'again') onDone?.(); };
  useEffect(() => {
    const f = (e) => { if (/INPUT|TEXTAREA|SELECT|BUTTON/.test(e.target.tagName) || !d) return; if (e.key === ' ') { e.preventDefault(); setFlip(true); } else if (flip && '1234'.includes(e.key)) rate(['again', 'hard', 'medium', 'easy'][+e.key - 1]); };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  });
  if (!id) return <div className="card p-8 text-center rise"><p lang="ja" className="font-hand text-6xl">完</p><p className="mt-3 text-lg font-bold">{doneText}</p>{seen > 0 && <p className="text-soft">{seen} {seen === 1 ? 'review' : 'reviews'} done.</p>}</div>;
  if (!d) return <Loading />;
  if (d.error) return <div className="card p-6" role="alert"><p>This card didn’t load. Check your connection.</p><button className="btn2 mt-3" onClick={() => setQueue([...queue])}>Try again</button></div>;
  const c = get('srs', id), next = (g) => { const v = c?.ivl || 0; return g === 'again' ? 'soon' : g === 'hard' ? days(v < 1 ? 1 : v * 1.2) : g === 'medium' ? days(v < 1 ? 1 : v < 3 ? 3 : v * (c?.ease || 2.5)) : days(v < 1 ? 3 : v * (c?.ease || 2.5) * 1.35); };
  return (<div>
    <div className="flex items-center gap-4 mb-4"><div className="grow"><Bar value={seen} max={seen + queue.length} label="Cards reviewed" /></div><span className="text-sm text-soft tabular-nums">{queue.length} left</span></div>
    <div className="card p-6 min-h-72 grid content-center text-center" key={id + seen}><Face d={d} flip={flip} /></div>
    {!flip ? <button className="btn w-full mt-4 !min-h-14" onClick={() => setFlip(true)}>Show answer</button>
      : <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">{[['again', 'Need to revise'], ['hard', 'Difficult'], ['medium', 'Medium'], ['easy', 'Easy']].map(([g, t]) => <button key={g} className={`${g === 'again' ? 'btn' : 'btn2'} !min-h-14 flex-col !gap-0`} onClick={() => rate(g)}>{t}<span className="text-xs font-normal">{next(g)}</span></button>)}</div>}
  </div>);
}
const days = (n) => { n = Math.round(Math.min(365, n)); return n < 31 ? `${n} ${n === 1 ? 'day' : 'days'}` : `${Math.round(n / 30)} mo`; };
function Face({ d, flip }) {
  if (d.type === 'kana') return (<><p lang="ja" className="font-hand text-8xl">{d.c}</p>{flip && <div className="rise mt-4"><p className="text-3xl font-bold">{d.r}</p>{d.w && <p className="mt-2"><span lang="ja">{d.w[0]}</span> ({d.w[1]}), {d.w[2]}</p>}<div className="mt-3"><Say text={d.c} kana /></div></div>}</>);
  if (d.type === 'kanji') return (<><p lang="ja" className="font-hand text-8xl">{d.c}</p>{flip && <div className="rise mt-4"><p className="text-2xl font-bold">{d.m.join(', ')}</p><p lang="ja" className="mt-1">{[...d.on, ...d.ku].join('、')}</p><ul className="mt-3">{d.w.slice(0, 3).map((w) => <li key={w[0]}><span lang="ja">{w[0]}（{w[1]}）</span> {romaji(w[1])}, {w[2]}</li>)}</ul></div>}</>);
  if (d.type === 'vocab') return (<><p lang="ja" className="text-5xl font-bold break-words">{d.w}</p>{flip && <div className="rise mt-4">{d.w !== d.k && <p lang="ja" className="text-xl">{d.k}</p>}<p className="text-soft">{romaji(d.k)}</p><p className="mt-2 text-2xl font-bold">{d.m}</p><div className="mt-3"><Say text={d.w} reading={d.k} /></div>{d.x && <div className="mt-4 text-left inline-block"><Sentence s={d.x} breakdown={false} /></div>}</div>}</>);
  if (d.type === 'grammar') return (<><p className="text-4xl font-bold">{d.p}</p>{flip && <div className="rise mt-4"><p className="text-xl font-bold">{d.m}</p><p>{d.f}</p><div className="mt-4 text-left inline-block"><Sentence s={d.pos} breakdown={false} /></div></div>}</>);
  return (<><p lang="ja" className="text-3xl font-bold">{d.t}</p><p className="text-soft">{d.type === 'listening' ? 'Listen again and retell it' : 'Read again and retell it'}</p>{flip && <div className="rise mt-4 text-left max-h-96 overflow-y-auto">{d.s.map((s, i) => <Sentence key={i} s={s} breakdown={false} voice={s.v} />)}</div>}</>);
}
