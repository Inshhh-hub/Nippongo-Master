'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { get, useStore } from '@/lib/store';
import { useData } from '@/lib/data';
import { arrangeQ, clozeQ, correctQ, grammarQuiz, shuffle } from '@/lib/quiz';
import { Bookmark, Data, Head, Level, Revise, Say, Tabs } from '@/components/ui';
import { DisplayToggle, Sentence } from '@/components/Jp';
import { Flashcards } from '@/components/Cards';
import Quiz from '@/components/Quiz';

const KINDS = [['all', 'All types'], ['particle', 'Particles'], ['verb', 'Verb forms'], ['link', 'Reasons and conditions'], ['guess', 'Guesses and judgments'], ['time', 'Time and order'], ['formal', 'Formal and written']];
export function kindOf(g) {
  const s = g.p + ' ' + g.m;
  if (g.l === 1) return 'formal';
  if (/particle|^(は|か|の|も|を|へ|に|で|と|が) ?\(|^も$|から \/ まで|より/.test(g.p)) return 'particle';
  if (/form|ます|たい|ください|てい|てみ|てお|てしま|てあげ|passive|causative|honorific|potential|adjective|ことができ|すぎ|やすい/i.test(s)) return 'verb';
  if (/before|after|while|time|moment|as soon|until|every time|spanning|past/i.test(g.m)) return 'time';
  if (/because|if|reason|although|but|though|despite|instead|thanks|purpose|sake|since|when/i.test(g.m)) return 'link';
  if (/think|might|should|must|seem|look|possib|doubt|heard|intend|ought|choice|cannot/i.test(g.m)) return 'guess';
  return g.l <= 2 ? 'formal' : 'link';
}
export default function Grammar() {
  const sp = useSearchParams(), router = useRouter(), q = useData('grammar'), id = sp.get('id'); useStore();
  const [lv, setLv] = useState(0), [tab, setTab] = useState(sp.get('tab') || 'list'), [f, setF] = useState(''), [k, setK] = useState('all');
  return <Data q={q}>{([G]) => {
    const g = id && G.find((x) => x.id === id);
    if (g) { const S = G.filter((x) => x.l === g.l), i = S.indexOf(g); return (<div><div className="flex flex-wrap justify-between gap-3 mb-6"><button className="btn2" onClick={() => router.push('/grammar')}>Grammar library</button><DisplayToggle /></div><GrammarDetail g={g} practise={S} /><div className="mt-10 flex justify-between"><button className="btn2" disabled={!i} onClick={() => router.push(`/grammar?id=${S[i - 1].id}`)}>Previous</button><button className="btn" disabled={i === S.length - 1} onClick={() => router.push(`/grammar?id=${S[i + 1].id}`)}>Next point</button></div></div>); }
    const s = f.trim().toLowerCase(), L = G.filter((x) => (!lv || x.l === lv) && (k === 'all' || kindOf(x) === k) && (!s || (x.p + x.m + x.u + x.f).toLowerCase().includes(s))), P = G.filter((x) => !lv || x.l === lv);
    return (<div><Head title="Grammar">{G.length} grammar points from は to literary forms. Each has positive, negative and past examples, common mistakes and comparisons.</Head>
      <div className="space-y-4 mb-8"><Level all value={lv} onChange={setLv} /><Tabs label="Activity" value={tab} onChange={setTab} items={[['list', 'Library'], ['cards', 'Flashcards'], ['quiz', 'Mixed quiz'], ['cloze', 'Fill the blank'], ['order', 'Build sentences'], ['fix', 'Find the correct one']]} /></div>
      {tab === 'list' ? <><div className="flex flex-wrap gap-3 mb-6"><label className="grow max-w-md"><span className="text-sm text-soft">Search by pattern or meaning</span><input type="search" className="field mt-1" value={f} onChange={(e) => setF(e.target.value)} /></label><label><span className="text-sm text-soft">Type</span><select className="field mt-1" value={k} onChange={(e) => setK(e.target.value)}>{KINDS.map(([a, b]) => <option key={a} value={a}>{b}</option>)}</select></label></div>
        {L.length ? <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{L.map((x) => <li key={x.id}><button className={`tile w-full h-full ${get('srs', x.id)?.reps ? '!border-ok' : ''}`} onClick={() => router.push(`/grammar?id=${x.id}`)}><span className="text-sm text-soft">N{x.l}</span><b className="block text-xl leading-snug" lang="ja">{x.p}</b><span>{x.m}</span></button></li>)}</ul> : <p>No grammar points match. Clear the search or choose another type.</p>}</>
        : tab === 'cards' ? <Flashcards key={lv} ids={shuffle(P).slice(0, 20).map((x) => x.id)} />
          : <Quiz key={tab + lv} kind="grammar" make={() => tab === 'quiz' ? grammarQuiz(P, 12) : shuffle(P).map((x) => tab === 'cloze' ? clozeQ(x) : tab === 'fix' ? correctQ(x) : arrangeQ(shuffle([x.pos, x.past, x.neg])[0], x.id, x.id + 'o')).filter(Boolean).slice(0, 12)} />}</div>);
  }}</Data>;
}
export function GrammarDetail({ g, practise }) {
  const mk = useMemo(() => () => { const q = [clozeQ(g), correctQ(g), arrangeQ(g.pos, g.id, g.id + 'p'), arrangeQ(g.past, g.id, g.id + 'a'), arrangeQ(g.neg, g.id, g.id + 'n')].filter(Boolean); return q; }, [g]);
  return (<article className="space-y-8">
    <header><p className="text-soft">JLPT N{g.l} grammar</p><h2 lang="ja" className="text-4xl font-bold leading-tight">{g.p}</h2><p className="text-xl mt-1">{g.m}</p><div className="mt-4 flex flex-wrap gap-2"><Revise id={g.id} /><Bookmark id={`grammar:${g.id}`} title={`${g.p}: ${g.m}`} href={`/grammar?id=${g.id}`} /></div></header>
    <section className="grid gap-4 md:grid-cols-2"><div className="card p-5"><h3 className="font-bold">How to build it</h3><p className="mt-2 text-lg" lang="ja">{g.f}</p></div><div className="card p-5"><h3 className="font-bold">When to use it</h3><p className="mt-2">{g.u}</p></div></section>
    <section><h3 className="h2 mb-3">Examples</h3><div className="space-y-4">{[['Positive', g.pos], ['Negative', g.neg], ['Past', g.past]].map(([t, s]) => <div key={t} className="card p-5"><p className="text-sm font-bold text-red mb-2">{t}</p><Sentence s={s} /></div>)}</div></section>
    <section className="grid gap-4 md:grid-cols-2"><div className="card p-5"><h3 className="font-bold mb-3">Common mistake</h3><p lang="ja" className="text-lg"><span className="sr-only">Wrong: </span><s className="text-soft">{g.bad[0]}</s>{g.bad[3] && <span className="text-sm text-soft" lang="en"> (meaning: {g.bad[3]})</span>}</p><div className="flex items-center gap-2 mt-1"><p lang="ja" className="text-lg font-bold"><span className="sr-only">Right: </span>{g.bad[1]}</p><Say text={g.bad[1]} /></div><p className="mt-2">{g.bad[2]}</p></div><div className="card p-5"><h3 className="font-bold mb-3">Compare with similar grammar</h3><p>{g.cmp}</p></div></section>
    {practise && <section><h3 className="h2 mb-3">Practise {g.p}</h3><Quiz key={g.id} kind="grammar" make={mk} /></section>}
  </article>);
}
