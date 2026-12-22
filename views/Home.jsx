'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { get, set, useStore, entries } from '@/lib/store';
import { levelInfo, LEVELS, load, item } from '@/lib/data';
import { allLessons } from '@/lib/course';
import { activeDay, addDays, counts, dayKey, dueIds, skillStats, streak, weakAreas, SKILL } from '@/lib/progress';
import { romaji } from '@/lib/romaji';
import { HERO } from '@/lib/hero';
import { StrokeAnim } from '@/components/Stroke';
import { Bar, Say } from '@/components/ui';
import { Sentence } from '@/components/Jp';
import { Brand } from '@/components/Shell';

export default function Home() { useStore(); return get('settings', 'level') ? <Dashboard /> : <Welcome />; }

export function useCourse(level) {
  const [u, setU] = useState(null);
  useEffect(() => { let on = true; allLessons().then((x) => on && setU(x)).catch(() => on && setU([])); return () => { on = false; }; }, []);
  if (!u || !level) return null;
  const units = u.filter((x) => x.level >= level), L = units.flatMap((x) => x.lessons), done = L.filter((l) => get('lesson', l.id)?.done).length;
  return { units, total: L.length, done, next: L.find((l) => !get('lesson', l.id)?.done), all: u };
}
export function LevelCards({ onPick, current }) {
  const c = useCourse(1);
  return (<ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{LEVELS.map((l) => {
    const i = levelInfo[l], L = c?.all.filter((x) => x.level >= l).flatMap((x) => x.lessons) || [], d = L.filter((x) => get('lesson', x.id)?.done).length, p = L.length ? Math.round((100 * d) / L.length) : 0;
    return (<li key={l} className={`card p-6 flex flex-col ${current === l ? '!border-red border-2' : ''}`}>
      <div className="flex items-baseline justify-between"><h3 className="text-4xl font-bold">N{l}</h3><span className="font-bold text-red">{i.name}</span></div>
      <p className="mt-3">{i.desc}</p>
      <ul className="mt-3 space-y-1 text-soft">{i.goals.map((g) => <li key={g} className="flex gap-2"><span aria-hidden="true" className="text-red">・</span>{g}</li>)}</ul>
      <p className="mt-3 text-sm"><b>About {i.hours} hours</b> of study in total{l < 5 ? `, including N5${l < 4 ? ` to N${l + 1}` : ''}` : ''}</p>
      <div className="mt-auto pt-4"><div className="flex justify-between text-sm mb-1"><span>{L.length ? `${L.length} lessons` : 'Lessons'}</span><span>{p}% complete</span></div><Bar value={d} max={L.length} label={`N${l} course completion`} /><button className="btn w-full mt-4" onClick={() => onPick(l)}>{current === l ? 'Your current level' : d ? 'Continue learning' : 'Start learning'}</button></div></li>);
  })}</ul>);
}
function Welcome() {
  const pick = (l) => { set('settings', 'level', l); window.scrollTo(0, 0); };
  return (<div>
    <section className="bg-[#14213d] text-[#fbf8f4] overflow-hidden">
      <div className="mx-auto max-w-6xl px-4 sm:px-8 py-10 lg:py-16 grid gap-8 lg:grid-cols-2 items-center">
        <div><div className="[&_br]:hidden"><Brand /></div><h1 className="mt-10 text-4xl sm:text-5xl font-bold leading-[1.1]">Your Journey to Japanese Starts Here.</h1><p className="mt-4 text-lg max-w-md">Learn Japanese from your first character to JLPT mastery.</p><a href="#levels" className="btn mt-7 !bg-[#ff7b78] !text-[#1c0b0d]">Choose my level</a><p className="mt-5 text-sm text-[#c4cad8] max-w-md">Every level starts from zero. If you choose N3, your course begins with hiragana, then N5 and N4.</p></div>
        <figure className="max-w-md w-full mx-auto"><div className="relative aspect-square"><div className="absolute inset-[3%] rounded-full bg-[#c1272d]" aria-hidden="true" /><div className="relative" style={{ '--line': 'rgb(255 255 255 / .16)', '--red': '#ffd9d6' }}><StrokeAnim d={HERO.d} n={HERO.n} color="#fbf8f4" numbers={false} speed={1.1} className="w-full" /></div></div><figcaption className="text-center mt-2"><span lang="ja">道（みち）</span> michi, “the way”: 12 strokes, in order</figcaption></figure>
      </div>
    </section>
    <section id="levels" className="mx-auto max-w-6xl px-4 sm:px-8 py-12 scroll-mt-4"><h2 className="h1 mb-2">Which JLPT level are you preparing for?</h2><p className="text-soft mb-8">You can change this at any time. Your progress is kept.</p><LevelCards onPick={pick} /></section>
  </div>);
}
const seedDay = () => { const d = new Date(); return Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12).getTime() / 864e5); };
export function useDaily(level) {
  const [d, setD] = useState(null);
  useEffect(() => {
    let on = true; const s = seedDay();
    Promise.all([load(`vocab-n${level}`), load('grammar')]).then(([v, g]) => { const V = v.filter((x) => x.x && !x.w.includes('～')), G = g.filter((x) => x.l === level); if (on) setD({ word: V[(s * 37) % V.length], sent: G[(s * 5) % G.length] }); }).catch(() => {});
    return () => { on = false; };
  }, [level]);
  return d;
}
function Dashboard() {
  const level = get('settings', 'level'), c = useCourse(level), n = counts(), due = dueIds(), daily = useDaily(level);
  const target = get('settings', 'target') || 20, today = get('day', dayKey()) || {}, mins = Math.floor((today.sec || 0) / 60), st = streak(), weak = weakAreas(), li = skillStats().listening;
  const total = entries('day').reduce((a, [, d]) => a + (d.sec || 0), 0), mocks = entries('mock').sort((a, b) => b[0] - a[0]), nx = c?.next;
  const [names, setNames] = useState([]);
  const dk = due.slice(0, 6).join('|');
  useEffect(() => { let on = true; Promise.all(dk ? dk.split('|').map((id) => item(id).catch(() => null)) : []).then((x) => on && setNames(x.filter(Boolean).map((d) => ({ vocab: d.w, grammar: d.p }[d.type] || (d.type === 'kana' || d.type === 'kanji' ? d.c : d.t))))); return () => { on = false; }; }, [dk]);
  const name = get('settings', 'name');
  return (<div className="space-y-8">
    <section className="rounded-3xl bg-[#14213d] text-[#fbf8f4] dark:border p-6 sm:p-9 relative overflow-hidden border border-line">
      <div className="absolute -right-14 -top-14 size-48 sm:-right-16 sm:-top-16 sm:size-64 rounded-full bg-[#c1272d]" aria-hidden="true" /><span className="absolute right-6 top-2 font-hand text-8xl" aria-hidden="true">{nx ? { hiragana: 'あ', katakana: 'ア' }[nx.unit] || nx.kanji[0] : '合'}</span>
      <div className="relative max-w-[70%]"><p>{name ? `${name}, your` : 'Your'} goal is <b>JLPT N{level}</b></p><h1 className="mt-2 text-3xl sm:text-4xl font-bold leading-tight">{!c ? 'Loading your course…' : nx ? nx.title : 'You finished every lesson'}</h1>
        {nx && <p className="mt-1">{nx.unit[0] === 'n' ? `JLPT ${nx.unit.toUpperCase()}, ${nx.chapter.toLowerCase()}` : `${nx.set[0].toUpperCase()}${nx.set.slice(1)}, ${nx.chapter.toLowerCase()}`}</p>}
        <Link href={nx ? `/course?lesson=${nx.id}` : '/mock'} className="btn mt-5 !bg-[#ff7b78] !text-[#1c0b0d]">{!nx && c ? 'Take a mock exam' : c?.done ? 'Continue learning' : 'Start the first lesson'}</Link></div>
      {c && <div className="relative mt-7"><div className="flex justify-between text-sm mb-1.5"><span>{c.done} of {c.total} lessons</span><span>{Math.round((100 * c.done) / c.total)}%</span></div><div className="h-2.5 rounded-full bg-white/15 overflow-hidden"><div className="h-full rounded-full bg-[#ff7b78] transition-[width] duration-700" style={{ width: `${(100 * c.done) / c.total}%` }} /></div></div>}
    </section>
    <section className="grid gap-4 md:grid-cols-3">
      <div className="card p-5"><h2 className="font-bold">Today’s study</h2><p className="mt-2 text-3xl font-bold">{mins} <span className="text-base font-normal text-soft">of {target} minutes</span></p><div className="mt-3"><Bar value={mins} max={target} label="Daily target" tone={mins >= target ? 'bg-ok' : 'bg-red'} /></div><p className="mt-3 text-sm text-soft">{mins >= target ? 'Target reached.' : `${target - mins} minutes to go.`} <Link className="underline" href="/settings">Change target</Link></p></div>
      <div className="card p-5"><h2 className="font-bold">Streak</h2><p className="mt-2 text-3xl font-bold">{st} <span className="text-base font-normal text-soft">{st === 1 ? 'day' : 'days'}</span></p><ol className="mt-3 flex justify-between" aria-label="This week">{Array.from({ length: 7 }, (_, i) => { const d = addDays(i - 6), on = activeDay(get('day', dayKey(d))); return <li key={i} className="text-center text-xs text-soft"><span className={`grid place-items-center size-8 rounded-full mb-1 ${on ? 'bg-red text-onred font-bold' : 'bg-mist'}`}>{on ? '○' : ''}<span className="sr-only">{on ? 'studied' : 'not studied'}</span></span>{d.toLocaleDateString('en', { weekday: 'narrow' })}</li>; })}</ol></div>
      <div className="card p-5 flex flex-col"><h2 className="font-bold">Daily revision</h2><p className="mt-2 text-3xl font-bold">{due.length} <span className="text-base font-normal text-soft">{due.length === 1 ? 'card' : 'cards'} due</span></p><p lang="ja" className="mt-1 truncate text-soft">{names.join('　') || 'Nothing is due right now.'}</p><Link href="/revision" className="btn2 mt-auto">{due.length ? 'Start revision' : 'Open revision'}</Link></div>
    </section>
    <section><h2 className="h2 mb-3">What you have learned</h2><dl className="grid grid-cols-2 lg:grid-cols-4 gap-4">{[['Kanji learned', n.kanji, '/kanji'], ['Words learned', n.vocab, '/vocabulary', `${n.vocabMastered} mastered`], ['Grammar points', n.grammar, '/grammar'], ['Listening accuracy', li ? `${Math.round((100 * li[0]) / li[1])}%` : 'Not yet', '/listening', li ? `${li[1]} questions` : 'Answer a listening question']].map(([t, v, h, s]) => <Link key={t} href={h} className="tile"><dt className="text-soft">{t}</dt><dd className="text-2xl font-bold">{v.toLocaleString()}</dd>{s && <span className="text-sm text-soft">{s}</span>}</Link>)}</dl>
      <p className="mt-3 text-soft">Total study time: {Math.floor(total / 3600)} h {Math.floor((total % 3600) / 60)} min. {mocks.length ? `Latest mock test: N${mocks[0][1].level}, ${mocks[0][1].pct}%.` : <>No mock test taken yet. <Link className="underline" href="/mock">See the tests</Link></>}</p></section>
    <section className="grid gap-4 md:grid-cols-2">
      <div className="card p-5"><h2 className="font-bold mb-3">Word of the day</h2>{daily ? <div><div className="flex items-center gap-3"><Say text={daily.word.w} reading={daily.word.k} /><div><p lang="ja" className="text-3xl font-bold">{daily.word.w}</p><p className="text-soft"><span lang="ja">{daily.word.k}</span> · {romaji(daily.word.k)}</p></div></div><p className="mt-2 text-lg">{daily.word.m}</p><div className="mt-3 pt-3 border-t border-line"><Sentence s={daily.word.x} /></div></div> : <p className="text-soft">Loading…</p>}</div>
      <div className="card p-5"><h2 className="font-bold mb-3">Sentence of the day</h2>{daily ? <div><Sentence s={daily.sent.pos} big force="full" /><p className="mt-4">Uses <Link className="font-bold underline" href={`/grammar?id=${daily.sent.id}`}>{daily.sent.p}</Link>: {daily.sent.m}.</p></div> : <p className="text-soft">Loading…</p>}</div>
    </section>
    <section><h2 className="h2 mb-3">Weak areas</h2>{weak.length ? <ul className="grid gap-3 sm:grid-cols-2">{weak.map((w) => <li key={w.k} className="card p-4"><div className="flex justify-between mb-2"><b>{SKILL[w.k]}</b><span>{w.pct}% correct</span></div><Bar value={w.pct} label={SKILL[w.k]} /><Link className="inline-block mt-3 font-bold text-red underline underline-offset-4" href={PRACTISE[w.k]}>Practise {SKILL[w.k].toLowerCase()}</Link></li>)}</ul> : <p className="text-soft">None found yet. Skills under 80% over at least five questions will show here.</p>}</section>
  </div>);
}
export const PRACTISE = { kana: '/hiragana?tab=quiz', kanji: '/kanji?tab=quiz', vocab: '/vocabulary?tab=quiz', grammar: '/grammar?tab=quiz', reading: '/reading', listening: '/listening', speaking: '/speaking', writing: '/writing' };
