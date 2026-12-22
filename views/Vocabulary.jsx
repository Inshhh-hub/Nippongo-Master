'use client';
import { useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { get, useStore } from '@/lib/store';
import { useData } from '@/lib/data';
import { contextQ, matchQ, pick, shuffle, vocabQ, vocabQuiz } from '@/lib/quiz';
import { romaji } from '@/lib/romaji';
import { Bookmark, Data, Head, Level, More, Say, Tabs } from '@/components/ui';
import { DisplayToggle, Sentence } from '@/components/Jp';
import { Flashcards } from '@/components/Cards';
import Quiz from '@/components/Quiz';
import { flag } from '@/lib/progress';

export const CATS = ['Greetings', 'Numbers', 'Days and months', 'Time', 'Family', 'Food and drinks', 'School and education', 'Travel and transportation', 'Shopping', 'Workplace', 'Daily activities', 'Emotions', 'Weather', 'Nature', 'Technology', 'Society', 'General', 'Advanced vocabulary'];
export default function Vocabulary() {
  const sp = useSearchParams(); useStore();
  const [lv, setLv] = useState(+sp.get('level') || 5), [tab, setTab] = useState(sp.get('tab') || 'list'), [cat, setCat] = useState('all'), [f, setF] = useState('');
  const q = useData(`vocab-n${lv}`);
  return (<div><Head title="Vocabulary" right={<DisplayToggle />}>About 8,000 words from N5 to N1 with readings, meanings and audio, grouped by topic.</Head>
    <div className="space-y-4 mb-8"><Level value={lv} onChange={(l) => { setLv(l); setCat('all'); }} /><Tabs label="Activity" value={tab} onChange={setTab} items={[['list', 'Word list'], ['cards', 'Flashcards'], ['quiz', 'Mixed quiz'], ['listen', 'Listen and identify'], ['ja-en', 'Japanese to English'], ['en-ja', 'English to Japanese'], ['spell', 'Spelling'], ['match', 'Matching'], ['context', 'Fill the blank']]} />
      <Data q={q}>{([V]) => <label className="flex flex-wrap items-center gap-3"><span className="text-soft">Topic</span><select className="field !w-auto" value={cat} onChange={(e) => setCat(e.target.value)}><option value="all">All topics ({V.length})</option>{CATS.map((c) => { const n = V.filter((v) => v.c === c).length; return n > 0 && <option key={c} value={c}>{c} ({n})</option>; })}<option value="saved">My bookmarked words</option></select></label>}</Data></div>
    <Data q={q}>{([V]) => <Body key={`${lv}${cat}${tab}`} V={V} cat={cat} tab={tab} f={f} setF={setF} />}</Data></div>);
}
function Body({ V, cat, tab, f, setF }) {
  const saved = V.filter((v) => get('bookmark', `word:${v.id}`)).map((v) => v.id).join();
  const L = useMemo(() => cat === 'all' ? V : cat === 'saved' ? V.filter((v) => saved.split(',').includes(v.id)) : V.filter((v) => v.c === cat), [V, cat, saved]);
  const s = f.trim().toLowerCase();
  const R = useMemo(() => !s ? L : L.filter((v) => v.w.includes(s) || v.k.includes(s) || romaji(v.k).startsWith(s) || v.m.toLowerCase().includes(s)), [L, s]);
  const ids = useMemo(() => { const k = shuffle(L); return [...k.filter((v) => !get('srs', v.id)?.reps), ...k.filter((v) => get('srs', v.id)?.reps)].slice(0, 20).map((v) => v.id); }, [L]);
  if (!L.length) return <p className="card p-6">You have no bookmarked words at this level. Use Bookmark on any word to collect it here.</p>;
  if (tab === 'list') return (<div><label className="block mb-5 max-w-md"><span className="text-sm text-soft">Search in Japanese, romaji or English</span><input type="search" className="field mt-1" value={f} onChange={(e) => setF(e.target.value)} /></label>{R.length ? <More items={R} step={30} className="space-y-3" render={(v) => <WordRow key={v.id} v={v} />} /> : <p>No words match “{f}”.</p>}</div>);
  if (tab === 'cards') return <Flashcards ids={ids} />;
  // words answered wrongly are asked first, more often
  const weighted = () => { const w = shuffle(L); return [...w.filter((v) => get('srs', v.id)?.flag), ...w.filter((v) => !get('srs', v.id)?.flag)]; };
  const ok = (v) => !v.w.includes('～');
  const make = { quiz: () => vocabQuiz(weighted().slice(0, 24), V, 12), context: () => weighted().map((v) => contextQ(v, V)).filter(Boolean).slice(0, 12), match: () => Array.from({ length: 4 }, () => matchQ(pick(L.filter(ok), 5))).filter((m) => m.pairs.length > 2) }[tab] || (() => weighted().filter((v) => ok(v) && (tab !== 'spell' || v.k.length > 1)).slice(0, 12).map((v) => vocabQ(v, V.filter(ok), tab)));
  return <Quiz kind="vocab" make={make} />;
}
export function WordRow({ v, open }) {
  const [x, setX] = useState(false);
  const s = get('srs', v.id), show = open || x;
  return (<li className="card p-4 list-none"><div className="flex items-start gap-3"><Say text={v.w} reading={v.k} /><div className="min-w-0 grow grid gap-x-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.6fr)] items-baseline"><b lang="ja" className="text-2xl break-words">{v.w}</b><span><span lang="ja">{v.k}</span><span className="text-soft sm:block"> <span className="sm:hidden">· </span>{romaji(v.k)}</span></span><span className="text-lg leading-snug">{v.m}{v.p && <span className="block text-sm text-soft">{v.p}{s?.reps ? ', learned' : ''}</span>}</span></div></div>
    <div className="mt-3 flex flex-wrap gap-2 pl-14">{v.x && !open && <button className="btn2" aria-expanded={x} onClick={() => setX(!x)}>{x ? 'Hide example' : 'Example'}</button>}<Bookmark id={`word:${v.id}`} title={`${v.w}（${v.k}）${v.m}`} href={`/vocabulary?level=${v.id[1]}`} />{!open && <button className="btn2" aria-pressed={!!s?.flag} onClick={() => flag(v.id)}>{s?.flag ? 'In today’s revision' : 'Need to revise'}</button>}</div>
    {show && v.x && <div className="mt-4 pt-3 border-t border-line"><Sentence s={v.x} /></div>}</li>);
}
