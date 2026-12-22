'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { get, useStore } from '@/lib/store';
import { useData } from '@/lib/data';
import { kanjiQ, kanjiQuiz, orthoQ, readingQ, shuffle } from '@/lib/quiz';
import { hasKanji, romaji } from '@/lib/romaji';
import { Bookmark, Data, Head, Level, More, Revise, Say, Tabs } from '@/components/ui';
import { DisplayToggle, Sentence } from '@/components/Jp';
import { WriteBox } from '@/components/Stroke';
import { Flashcards } from '@/components/Cards';
import Quiz from '@/components/Quiz';

export default function Kanji() {
  const sp = useSearchParams(), router = useRouter(); useStore();
  const c = sp.get('c'), [lv, setLv] = useState(+sp.get('level') || get('settings', 'kanjiLevel') || 5), [tab, setTab] = useState(sp.get('tab') || 'list');
  const ix = useData('kanji-index'), row = c && ix.data?.[0].find((x) => x[0] === c), L = row ? row[4] : lv, q = useData(`kanji-n${L}`);
  if (c) return <Data q={ix}>{() => !row ? <Head title={`${c} is not in the kanji list`}>The library covers 2,383 kanji from N5 to N1.</Head> : <Data q={q}>{([K]) => { const i = K.findIndex((x) => x.c === c), k = K[i]; return k ? (<div><button className="btn2 mb-6" onClick={() => router.push(`/kanji?level=${L}`)}>All N{L} kanji</button><KanjiDetail k={k} level={L} /><div className="mt-8 flex justify-between"><button className="btn2" disabled={!i} onClick={() => router.push(`/kanji?c=${K[i - 1].c}`)}>Previous</button><button className="btn" disabled={i === K.length - 1} onClick={() => router.push(`/kanji?c=${K[i + 1].c}`)}>Next kanji</button></div></div>) : null; }}</Data>}</Data>;
  return (<div><Head title="Kanji">2,383 kanji in learning order, easiest and most frequent first. JLPT publishes no official kanji list, so the levels follow a widely used community syllabus.</Head>
    <div className="space-y-4 mb-8"><Level value={lv} onChange={setLv} /><Tabs label="Activity" value={tab} onChange={setTab} items={[['list', 'All kanji'], ['cards', 'Flashcards'], ['quiz', 'Mixed test'], ['meaning', 'Meanings'], ['reading', 'Readings'], ['ortho', 'Recognition'], ['fill', 'Fill the blank'], ['write', 'Writing']]} /></div>
    <Data q={q}>{([K]) => <Body key={lv + tab} K={K} lv={lv} tab={tab} />}</Data></div>);
}
function Body({ K, lv, tab }) {
  const [f, setF] = useState('');
  const [n, setN] = useState(0);
  const groups = useMemo(() => { const o = []; for (let i = 0; i < K.length; i += 20) o.push(K.slice(i, i + 20)); return o; }, [K]);
  if (tab === 'list') {
    const s = f.trim().toLowerCase(), R = !s ? K : K.filter((k) => k.c === s || k.m.some((m) => m.toLowerCase().includes(s)) || [...k.on, ...k.ku].some((r) => r.replace(/[.\-]/g, '') === s || romaji(r.replace(/[.\-]/g, '')) === s));
    return (<div><label className="block mb-5 max-w-md"><span className="text-sm text-soft">Search N{lv} by meaning, reading or character</span><input className="field mt-1" value={f} onChange={(e) => setF(e.target.value)} type="search" /></label>
      {R.length ? <More items={R} step={100} className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-8 gap-2" render={(k) => <Link key={k.c} href={`/kanji?c=${k.c}`} className={`card p-2 text-center hover:!border-red ${get('srs', `k:${k.c}`)?.reps ? '!border-ok' : ''}`}><span lang="ja" className="block font-hand text-4xl">{k.c}</span><span className="block text-sm text-soft truncate">{k.m[0]}</span></Link>} /> : <p>No N{lv} kanji match “{f}”. Try the <Link className="underline" href={`/dictionary?q=${encodeURIComponent(f)}`}>dictionary</Link>, which covers every level.</p>}</div>);
  }
  const G = groups[n];
  const pickr = (<label className="flex items-center gap-3 mb-6"><span className="text-soft">Kanji set</span><select className="field !w-auto" value={n} onChange={(e) => setN(+e.target.value)}>{groups.map((g, i) => <option key={i} value={i}>{i * 20 + 1} to {i * 20 + g.length}: {g.slice(0, 5).map((k) => k.c).join('')}…</option>)}</select></label>);
  const rel = Object.fromEntries(K.map((k) => [k.c, k.r])), words = G.flatMap((k) => k.w.filter((w) => hasKanji(w[0])).slice(0, 2).map((w) => [k, w])), pool = K.flatMap((k) => k.w);
  const make = { quiz: () => kanjiQuiz(G, K, 12), meaning: () => shuffle(G).slice(0, 12).map((k, i) => kanjiQ(k, K, i % 2 ? 'meaning' : 'find')), reading: () => shuffle(words).slice(0, 12).map(([k, w]) => readingQ(w[0], w[1], w[2], `k:${k.c}`, pool)), ortho: () => shuffle(words).map(([k, w]) => orthoQ(w[0], w[1], w[2], `k:${k.c}`, rel)).filter(Boolean).slice(0, 12), fill: () => shuffle(G.filter((k) => k.x)).slice(0, 12).map((k) => kanjiQ(k, K, 'fill')), write: () => shuffle(G).slice(0, 8).map((k) => kanjiQ(k, K, 'write')) }[tab];
  return <div>{pickr}{tab === 'cards' ? <Flashcards ids={G.map((k) => `k:${k.c}`)} /> : <Quiz key={n} kind="kanji" make={make} />}</div>;
}
export function KanjiDetail({ k, level }) {
  const g = useMemo(() => [{ c: k.c, d: k.d, n: k.n }], [k]);
  const on = k.on.map((r) => [r, romaji(r)]), ku = k.ku.map((r) => [r, romaji(r.replace('.', ''))]);
  return (<div className="space-y-8">
    <div className="grid gap-6 sm:grid-cols-[auto_1fr]"><div className="card size-48 grid place-items-center mx-auto"><span lang="ja" className="font-hand text-9xl leading-none">{k.c}</span></div>
      <div><h2 className="text-3xl font-bold">{k.m.join(', ')}</h2><p className="text-soft">N{level} kanji, {k.s} strokes</p>
        <dl className="mt-4 grid gap-3 sm:grid-cols-2"><Read t="Onyomi (Chinese reading)" L={on} none="No common on reading" /><Read t="Kunyomi (Japanese reading)" L={ku} none="No common kun reading" dot /></dl>
        <p className="mt-4">{k.rad && <><b>Radical:</b> <span lang="ja" className="text-xl">{k.rad[0]}</span> {k.rad[1]}. </>}{k.k.length > 0 && <><b>Parts:</b> {k.k.map(([p, m]) => <span key={p} className="inline-block mr-3"><span lang="ja" className="text-xl">{p}</span> {m}</span>)}</>}</p>
        {k.r.length > 0 && <p className="mt-2"><b>Shares a part with:</b> {k.r.map((r) => <Link key={r} lang="ja" href={`/kanji?c=${r}`} className="inline-grid place-items-center size-11 text-2xl underline decoration-line underline-offset-4 hover:text-red">{r}</Link>)}</p>}
        <div className="mt-4 flex flex-wrap gap-2"><Revise id={`k:${k.c}`} /><Bookmark id={`kanji:${k.c}`} title={`${k.c}: ${k.m[0]}`} href={`/kanji?c=${k.c}`} /></div></div></div>
    {k.w.length > 0 && <section><h3 className="h2 mb-3">Common words</h3><ul className="grid gap-3 sm:grid-cols-2">{k.w.map((w) => <li key={w[0] + w[1]} className="card p-3 flex items-center gap-3"><Say text={w[0]} reading={w[1]} /><p><b lang="ja" className="text-xl">{w[0]}</b> <span lang="ja" className="text-soft">{w[1]}</span><span className="block text-sm">{romaji(w[1])}, {w[2]}</span></p></li>)}</ul></section>}
    {k.x && <section><div className="flex flex-wrap items-center justify-between gap-3 mb-3"><h3 className="h2">Example sentence</h3><DisplayToggle /></div><div className="card p-5"><Sentence s={k.x} /></div></section>}
    <section><h3 className="h2 mb-3">Write it</h3><WriteBox glyphs={g} id={`k:${k.c}`} /></section></div>);
}
function Read({ t, L, none, dot }) { return (<div><dt className="text-sm text-soft">{t}</dt><dd className="text-lg">{L.length ? L.map(([r, o]) => <span key={r} className="block"><span lang="ja">{dot && r.includes('.') ? <>{r.split('.')[0]}<span className="text-soft">（{r.split('.')[1]}）</span></> : r}</span> <span className="text-soft text-base">{o}</span></span>) : <span className="text-base text-soft">{none}</span>}</dd></div>); }
