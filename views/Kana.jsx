'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { get, useStore } from '@/lib/store';
import { useData } from '@/lib/data';
import { RULES } from '@/lib/course';
import { kanaQ, kanaQuiz, shuffle } from '@/lib/quiz';
import { soundGuide } from '@/lib/guide';
import { toHira } from '@/lib/romaji';
import { Bookmark, Data, Head, Revise, Say, Tabs } from '@/components/ui';
import { WriteBox } from '@/components/Stroke';
import Quiz from '@/components/Quiz';

const G = [['basic', 'Basic'], ['dakuten', 'Dakuten (two dots)'], ['handakuten', 'Handakuten (small circle)'], ['yoon', 'Combined sounds (yōon)'], ['foreign', 'Sounds for foreign words']];
export default function Kana({ set }) {
  const q = useData('kana'), sp = useSearchParams(), router = useRouter(); useStore();
  const [tab, setTab] = useState(sp.get('tab') || 'chart');
  const name = set === 'hiragana' ? 'Hiragana' : 'Katakana', ch = sp.get('c');
  return <Data q={q}>{([K]) => {
    const all = K[set], k = ch && all.find((x) => x.c === ch), i = all.indexOf(k);
    if (k) return (<div><button className="btn2 mb-6" onClick={() => router.push(`/${set}`)}>All {set}</button><KanaDetail k={k} set={set} /><hr className="my-8 border-line" /><WriteBox glyphs={glyphs(k)} id={`${set}:${k.c}`} /><div className="mt-8 flex justify-between"><button className="btn2" disabled={!i} onClick={() => router.push(`/${set}?c=${all[i - 1].c}`)}>Previous</button><button className="btn" disabled={i === all.length - 1} onClick={() => router.push(`/${set}?c=${all[i + 1].c}`)}>Next character</button></div></div>);
    return (<div><Head title={name}>{set === 'hiragana' ? 'The 46 basic characters of Japanese, used for native words and grammar. Start here.' : 'The same sounds as hiragana with sharper shapes, used mainly for foreign words and names.'}</Head>
      <Tabs label="View" value={tab} onChange={setTab} items={[['chart', 'Characters'], ['rules', 'Reading rules'], ...(set === 'katakana' ? [['words', 'Loanwords'], ['convert', 'Conversion drills']] : []), ['quiz', 'Quiz']]} />
      <div className="mt-8">
        {tab === 'chart' && G.map(([g, t]) => { const L = all.filter((x) => x.g === g); return L.length > 0 && (<section key={g} className="mb-10"><h2 className="h2 mb-3">{t}</h2><Chart L={L} g={g} set={set} /></section>); })}
        {tab === 'rules' && <RuleList rules={RULES[set]} />}
        {tab === 'words' && <div><p className="text-soft mb-4">Common words from other languages. Say each one aloud and listen for the original word.</p><ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{[...new Map(all.filter((x) => x.w).map((x) => [x.w[0], x.w])).values()].map((w) => <li key={w[0]} className="card p-3 flex items-center gap-3"><Say text={w[0]} /><div><b lang="ja" className="text-xl">{w[0]}</b><span className="block text-sm">{w[1]}, {w[2]}</span></div></li>)}</ul></div>}
        {tab === 'convert' && <Convert all={all} />}
        {tab === 'quiz' && <KanaQuiz all={all} set={set} />}
      </div></div>);
  }}</Data>;
}
const glyphs = (k) => [...k.c].map((c, j) => ({ c, d: k.d[j], n: k.n[j] }));
function Chart({ L, g, set }) {
  const router = useRouter();
  const cell = (x) => { const s = get('srs', `a:${set}:${x.c}`); return (<button key={x.c} onClick={() => router.push(`/${set}?c=${x.c}`)} className={`card py-2 text-center hover:!border-red ${s?.reps ? '!border-ok' : ''}`}><span lang="ja" className="block font-hand text-3xl sm:text-4xl">{x.c}</span><span className="text-sm text-soft">{x.r}{s?.reps ? <span className="sr-only"> (learned)</span> : ''}</span></button>); };
  if (g !== 'basic') return <div className={`grid gap-2 ${g === 'yoon' ? 'grid-cols-3 sm:grid-cols-6' : 'grid-cols-5'}`}>{L.map(cell)}</div>;
  const o = []; L.forEach((x) => { const h = toHira(x.c); o.push(cell(x)); if (h === 'や' || h === 'ゆ') o.push(<span key={h + '_'} />); if (h === 'わ') o.push(<span key="1" />, <span key="2" />, <span key="3" />); });
  return <><div className="grid grid-cols-5 gap-2">{o}</div><p className="mt-3 text-sm text-soft">A green border marks characters you have answered correctly. Choose any character to hear it and learn to write it.</p></>;
}
export function KanaDetail({ k, set }) {
  return (<div className="grid gap-6 sm:grid-cols-[auto_1fr] items-center"><div className="card size-48 grid place-items-center mx-auto"><span lang="ja" className="font-hand text-8xl whitespace-nowrap">{k.c}</span></div>
    <div><div className="flex items-center gap-4"><span className="text-5xl font-bold">{k.r}</span><Say text={k.c} kana /><Say text={k.c} kana slow label="Slow" /></div><p className="mt-3 text-lg">{soundGuide(k.r, k.c)}</p>
      {k.w ? <div className="mt-4 flex items-center gap-3"><Say text={k.w[0]} /><p><b lang="ja" className="text-2xl">{k.w[0]}</b><span className="block text-soft">{k.w[1]}, {k.w[2]}</span></p></div> : k.note && <p className="mt-4 text-soft">{k.note === 'object particle' ? 'Marks the object of a sentence, as in みずをのむ (mizu o nomu), “drink water”.' : 'This character is rare in everyday words, so there is no common example.'}</p>}
      <div className="mt-4 flex flex-wrap gap-2"><Revise id={`a:${set}:${k.c}`} /><Bookmark id={`kana:${k.c}`} title={`${k.c} (${k.r})`} href={`/${set}?c=${k.c}`} /></div></div></div>);
}
export function RuleList({ rules }) {
  return (<div className="grid gap-4 md:grid-cols-2">{rules.map((r) => <section key={r.h} className="card p-5"><h3 className="h2">{r.h}</h3><p className="mt-2">{r.t}</p><ul className="mt-4 space-y-2">{r.ex.map(([j, ro, e]) => <li key={j} className="flex items-center gap-3"><Say text={j} /><span><b lang="ja" className="text-xl">{j}</b> <span className="block text-soft text-sm">{ro}, {e}</span></span></li>)}</ul></section>)}</div>);
}
function KanaQuiz({ all, set }) {
  const [g, setG] = useState('basic');
  const L = g === 'all' ? all : all.filter((x) => (g === 'marks' ? /kuten/.test(x.g) : x.g === g));
  return (<div><div className="mb-6"><Tabs label="Characters to test" value={g} onChange={setG} items={[['basic', 'Basic'], ['marks', 'Dots and circles'], ['yoon', 'Combined'], ['all', 'Everything']]} /></div><Quiz key={g} kind="kana" make={() => kanaQuiz(L, set, all, 12)} /></div>);
}
function Convert({ all }) {
  const [k, setK] = useState('h2k');
  const L = all.filter((x) => x.g !== 'foreign' && !/^[ヂヅヲ]/.test(x.c));
  return (<div><div className="mb-6"><Tabs label="Conversion" value={k} onChange={setK} items={[['h2k', 'Hiragana to katakana'], ['type', 'Katakana to romaji'], ['r2k', 'Romaji to katakana']]} /></div><Quiz key={k} kind="kana" make={() => shuffle(L).slice(0, 12).map((x) => kanaQ(x, 'katakana', L, k))} /></div>);
}
