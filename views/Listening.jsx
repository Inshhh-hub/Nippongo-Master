'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { get, set, useStore } from '@/lib/store';
import { load, useData } from '@/lib/data';
import { learn } from '@/lib/progress';
import { dictationQ, kanaQ, passageQs, quickQ, shuffle, vocabQ } from '@/lib/quiz';
import { Bookmark, Data, Head, Level, Revise, Tabs } from '@/components/ui';
import { DisplayToggle, Sentence } from '@/components/Jp';
import Quiz from '@/components/Quiz';
import Player from '@/components/Player';

export const KIND = { conversation: 'Conversation', announcement: 'Announcement', news: 'News and talks', story: 'Short story' };
export default function Listening() {
  const sp = useSearchParams(), router = useRouter(), q = useData('listening'), id = sp.get('id'); useStore();
  const [lv, setLv] = useState(5), [tab, setTab] = useState('clips');
  return <Data q={q}>{([D]) => {
    const c = id && D.clips.find((x) => x.id === id);
    if (c) return (<div><div className="flex flex-wrap justify-between gap-3 mb-6"><button className="btn2" onClick={() => router.push('/listening')}>All listening</button><DisplayToggle /></div><Clip c={c} head /></div>);
    const L = D.clips.filter((x) => x.l === lv);
    return (<div><Head title="Listening">Listen first and answer the questions. The transcript, romaji and English open afterwards.</Head>
      <div className="space-y-4 mb-8"><Level value={lv} onChange={setLv} /><Tabs label="Activity" value={tab} onChange={setTab} items={[['clips', 'Conversations and talks'], ['quick', 'Quick replies'], ['sent', 'Grammar sentences'], ['words', 'Words'], ['kana', 'Kana sounds'], ['exam', 'JLPT-style set']]} /></div>
      {tab === 'clips' ? <ul className="grid gap-4 sm:grid-cols-2">{L.map((x) => { const r = get('listen', x.id); return (<li key={x.id}><button className="tile w-full h-full" onClick={() => router.push(`/listening?id=${x.id}`)}><span className="text-sm font-bold text-red">{KIND[x.k]}</span><b lang="ja" className="block text-2xl">{x.t}</b><span>{x.te}</span><span className="block text-sm text-soft mt-2">{x.q.length} {x.q.length === 1 ? 'question' : 'questions'}{r ? `, best score ${r.best}%` : ''}</span></button></li>); })}</ul>
        : <Quiz key={tab + lv} context kind="listening" make={() => maker(tab, lv, D)} />}
      <p className="mt-8 text-sm text-soft">Dialogues, quick replies and most grammar sentences use a computer-generated Japanese voice that comes with the app. Other sentences use your device’s Japanese voice.</p></div>);
  }}</Data>;
}
async function maker(tab, lv, D) {
  if (tab === 'quick') return shuffle(D.quick.filter((x) => x.l === lv)).map(quickQ);
  if (tab === 'exam') return [...shuffle(D.clips.filter((x) => x.l === lv)).flatMap((c) => passageQs(c, 'listening')), ...shuffle(D.quick.filter((x) => x.l === lv)).map(quickQ)];
  if (tab === 'kana') { const K = await load('kana'), L = K.hiragana.filter((x) => !/^[ぢづを]/.test(x.c)); return shuffle(L).slice(0, 12).map((x) => kanaQ(x, 'hiragana', L, 'listen')); }
  if (tab === 'words') { const V = (await load(`vocab-n${lv}`)).filter((v) => !v.w.includes('～')); return shuffle(V).slice(0, 12).map((v) => vocabQ(v, V, 'listen')); }
  const G = (await load('grammar')).filter((g) => g.l === lv), S = G.flatMap((g) => [g.pos, g.past]); return shuffle(G.flatMap((g) => [[g.pos, g.id + 'p'], [g.past, g.id + 'a']])).slice(0, 12).map(([s, i]) => dictationQ(s, S, i));
}
export function Clip({ c, head }) {
  const [open, setOpen] = useState(false), [line, setLine] = useState(-1), [ask, setAsk] = useState(false);
  return (<div className="space-y-6">
    <header><p className="font-bold text-red">N{c.l} {KIND[c.k].toLowerCase()}</p><h2 lang="ja" className={head ? 'h1' : 'h2'}>{c.t}</h2><p>{c.te}</p></header>
    <Player lines={c.s} onLine={setLine} />
    <section><h3 className="h2 mb-3">Questions</h3><Quiz kind="listening" make={() => passageQs(c, 'listening')} onDone={(r) => { set('listen', c.id, { best: Math.max(get('listen', c.id)?.best || 0, r.pct) }); learn(c.id); setOpen(true); }} /></section>
    <section><div className="flex flex-wrap items-center gap-3 mb-3"><h3 className="h2">Transcript and translation</h3>{!open && !ask && <button className="btn2" onClick={() => setAsk(true)}>Show it now</button>}</div>
      {!open && (ask ? <div className="card p-4"><p>Try the questions first if you can. It trains your ear more.</p><button className="btn2 mt-3" onClick={() => setOpen(true)}>Show the transcript</button></div> : <p className="text-soft">Opens after you answer the questions.</p>)}
      {open && <ol className="space-y-3 rise">{c.s.map((s, i) => <li key={i} className={`card p-4 ${i === line ? '!border-red' : ''}`}><Sentence s={s} voice={s.v} /></li>)}</ol>}</section>
    <div className="flex flex-wrap gap-2"><Revise id={c.id} /><Bookmark id={`listening:${c.id}`} title={c.te} href={`/listening?id=${c.id}`} /></div></div>);
}
