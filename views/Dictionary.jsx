'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useDeferredValue, useMemo, useState } from 'react';
import { useStore } from '@/lib/store';
import { useData } from '@/lib/data';
import { hasKanji, romaji, toHira, toKana } from '@/lib/romaji';
import { Bookmark, Data, Head, More, Say, Tabs } from '@/components/ui';

export default function Dictionary() {
  const sp = useSearchParams(), q = useData('vocab-index', 'kanji-index'); useStore();
  const [s, setS] = useState(sp.get('q') || ''), [tab, setTab] = useState('words');
  return (<div><Head title="Dictionary">About 8,000 words and 2,383 kanji from the N5 to N1 lists. Search in English, romaji, kana or kanji.</Head>
    <label className="block max-w-xl"><span className="sr-only">Search the dictionary</span><input type="search" autoFocus className="field text-xl !min-h-14" placeholder="water, mizu, みず or 水" value={s} onChange={(e) => setS(e.target.value)} /></label>
    <div className="my-5"><Tabs label="Search in" value={tab} onChange={setTab} items={[['words', 'Words'], ['kanji', 'Kanji']]} /></div>
    <Data q={q}>{([V, K]) => <Results V={V} K={K} s={s} tab={tab} />}</Data></div>);
}
function Results({ V, K, s, tab }) {
  const t = useDeferredValue(s.trim().toLowerCase());
  const words = useMemo(() => {
    if (!t) return [];
    const k = toHira(toKana(t, true)), isRo = /^[a-z' -]+$/.test(t), o = [];
    for (const v of V) {
      const h = toHira(v[1]), m = v[2].toLowerCase(); let r = 0;
      if (v[0] === t || v[1] === t) r = 100; else if (h === k) r = 95;
      const ws = m.split(/[,;]/).map((x) => x.trim().replace(/^(to|a|an|the) /, ''));
      if (isRo && ws.some((x) => x === t)) r = Math.max(r, 98); else if (isRo && new RegExp(`\\b${t.replace(/[^a-z ]/g, '.')}`).test(m)) r = Math.max(r, 60);
      if (!r && (hasKanji(t) ? v[0].includes(t) : h.startsWith(k) && k.length > 1)) r = 50;
      if (r) o.push([r + v[3] * 0.1 - v[1].length * 0.05, v]);
    }
    return o.sort((a, b) => b[0] - a[0]).map((x) => x[1]);
  }, [V, t]);
  const kan = useMemo(() => {
    if (!t) return [];
    const kk = toHira(toKana(t, true)), cs = [...t].filter(hasKanji);
    return K.filter((x) => cs.length ? cs.includes(x[0]) : x[1].toLowerCase().split(/,\s*/).some((m) => m === t || (t.length > 2 && m.startsWith(t))) || (x[2] + '、' + x[3]).split('、').some((r) => toHira(r).replace(/[.\-]/g, '') === kk));
  }, [K, t]);
  if (!t) return <p className="text-soft">Type a word to begin.</p>;
  if (tab === 'words') return words.length ? <><p className="text-soft mb-3">{words.length} {words.length === 1 ? 'word' : 'words'}</p><More items={words} step={30} className="space-y-3" render={(v) => <div key={v[4]} className="card p-4 flex flex-wrap items-center gap-4"><Say text={v[0]} reading={v[1]} /><div className="grow min-w-0"><b lang="ja" className="text-2xl">{v[0]}</b> <span className="text-soft"><span lang="ja">{v[1]}</span> · {romaji(v[1])} · N{v[3]}</span><p className="text-lg">{v[2]}</p><p>{[...new Set([...v[0]].filter(hasKanji))].map((c) => <Link key={c} lang="ja" className="inline-grid place-items-center size-10 text-xl underline underline-offset-4 decoration-line" href={`/kanji?c=${c}`}>{c}</Link>)}</p></div><Bookmark id={`word:${v[4]}`} title={`${v[0]}（${v[1]}）${v[2]}`} href={`/dictionary?q=${encodeURIComponent(v[0])}`} /></div>} /></> : <p>No words match “{s}”. Try the dictionary form (食べる, not 食べます) or a simpler English word.</p>;
  return kan.length ? <More items={kan} step={40} className="grid gap-3 sm:grid-cols-2" render={(k) => <Link key={k[0]} href={`/kanji?c=${k[0]}`} className="tile flex gap-4 items-center"><span lang="ja" className="font-hand text-5xl">{k[0]}</span><span><b className="block">{k[1]}</b><span lang="ja" className="block text-sm text-soft">{[k[2], k[3]].filter(Boolean).join(' ／ ')}</span><span className="text-sm text-soft">N{k[4]}, {k[5]} strokes</span></span></Link>} /> : <p>No kanji match “{s}”. Search by one character, an English meaning or a reading.</p>;
}
