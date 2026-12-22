'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { get, set, useStore } from '@/lib/store';
import { useData } from '@/lib/data';
import { learn } from '@/lib/progress';
import { passageQs } from '@/lib/quiz';
import { hasKanji, romaji, sentenceRomaji } from '@/lib/romaji';
import { Bookmark, Data, Head, Level, Revise, Say } from '@/components/ui';
import { Ruby, Sentence } from '@/components/Jp';
import Quiz from '@/components/Quiz';

export default function Reading() {
  const sp = useSearchParams(), router = useRouter(), q = useData('reading'), id = sp.get('id'); useStore();
  const [lv, setLv] = useState(5);
  return <Data q={q}>{([R]) => {
    const p = id && R.find((x) => x.id === id);
    if (p) return (<div><button className="btn2 mb-6" onClick={() => router.push('/reading')}>All passages</button><Passage p={p} head /></div>);
    return (<div><Head title="Reading">Passages from simple introductions to abstract essays. English stays hidden until you choose to see it.</Head><div className="mb-8"><Level value={lv} onChange={setLv} /></div>
      <ul className="grid gap-4 sm:grid-cols-2">{R.filter((x) => x.l === lv).map((x) => { const r = get('read', x.id); return (<li key={x.id}><button className="tile w-full h-full" onClick={() => router.push(`/reading?id=${x.id}`)}><b lang="ja" className="block text-2xl">{x.t}</b><span>{x.te}</span><span className="block text-sm text-soft mt-2">{x.s.reduce((a, s) => a + s.j.length, 0)} characters, {x.q.length} questions{r ? `, best score ${r.best}%` : ''}</span></button></li>); })}</ul></div>);
  }}</Data>;
}
export function Passage({ p, head }) {
  const [furi, setFuri] = useState(true), [ro, setRo] = useState(false), [en, setEn] = useState(false), [w, setW] = useState(null);
  const vocab = useMemo(() => { const m = new Map(); p.s.forEach((s) => s.t.forEach((t) => { if (t.length > 1 && t[2] && [...t[0]].length > 1 && (hasKanji(t[0]) || /^[ァ-ヶー]+$/.test(t[0]))) m.set(t[0], t); })); return [...m.values()]; }, [p]);
  return (<div className="space-y-8">
    <header><p className="font-bold text-red">N{p.l} reading</p><h2 lang="ja" className={head ? 'h1' : 'h2'}>{p.t}</h2><p>{p.te}</p></header>
    <section><div className="flex flex-wrap gap-2 mb-4"><button className="btn2" aria-pressed={furi} onClick={() => setFuri(!furi)}>Furigana</button><button className="btn2" aria-pressed={ro} onClick={() => setRo(!ro)}>Romaji</button><button className="btn2" aria-pressed={en} onClick={() => setEn(!en)}>English</button></div>
      <div className="card p-6 sm:p-8"><div className="max-w-2xl mx-auto space-y-4">{p.s.map((s, i) => (<div key={i}><p lang="ja" className="text-xl sm:text-2xl leading-[2.1]">{s.t.map((t, j) => t.length === 1 ? t[0] : <span key={j} role="button" tabIndex={0} className={`cursor-pointer rounded hover:bg-pink ${w === `${i}-${j}` ? 'bg-pink' : ''}`} aria-label={`${t[0]}: ${t[2]}`} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.currentTarget.click(); } }} onClick={() => setW(w === `${i}-${j}` ? null : `${i}-${j}`)}>{furi ? <Ruby s={t[0]} r={t[1]} /> : t[0]}</span>)}</p>
        {w?.startsWith(`${i}-`) && (() => { const t = s.t[+w.split('-')[1]]; return <p className="bg-pink rounded-xl px-4 py-2 inline-block" role="status"><b lang="ja">{t[0]}</b> <span lang="ja">{t[1] !== t[0] && t[1]}</span> {t[3] || romaji(t[1])}: {t[2] || 'name'}</p>; })()}
        {ro && <p className="text-soft">{sentenceRomaji(s.t)}</p>}{en && <p>{s.e}</p>}</div>))}</div></div><p className="mt-3 text-sm text-soft">Tap any word to see its reading and meaning.</p></section>
    <section><h3 className="h2 mb-3">Comprehension questions</h3><Quiz kind="reading" make={() => passageQs(p, 'reading')} onDone={(r) => { set('read', p.id, { best: Math.max(get('read', p.id)?.best || 0, r.pct) }); learn(p.id); setEn(true); }} /></section>
    <section><h3 className="h2 mb-3">Grammar in this passage</h3><p className="card p-5">{p.g}</p></section>
    <details className="card p-5"><summary className="font-bold cursor-pointer min-h-8">Vocabulary ({vocab.length} words)</summary><ul className="mt-4 grid gap-2 sm:grid-cols-2">{vocab.map((t) => <li key={t[0]} className="flex items-center gap-3"><Say text={t[0]} reading={t[1]} /><span><b lang="ja">{t[0]}</b> <span className="text-soft"><span lang="ja">{t[1]}</span> {romaji(t[1])}</span><span className="block text-sm">{t[2]}</span></span></li>)}</ul></details>
    <details className="card p-5"><summary className="font-bold cursor-pointer min-h-8">Sentence by sentence, with audio</summary><div className="mt-4 space-y-5">{p.s.map((s, i) => <Sentence key={i} s={s} />)}</div></details>
    <div className="flex flex-wrap gap-2"><Revise id={p.id} /><Bookmark id={`reading:${p.id}`} title={p.te} href={`/reading?id=${p.id}`} /></div></div>);
}
