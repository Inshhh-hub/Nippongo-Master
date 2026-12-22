'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { get, set, update, useStore } from '@/lib/store';
import { load, useData } from '@/lib/data';
import { lessonById, RULES } from '@/lib/course';
import { learn, logDay } from '@/lib/progress';
import { grammarQuiz, kanaQuiz, kanjiQuiz, mixed, passageQs, shuffle, vocabQuiz, kanjiQ } from '@/lib/quiz';
import { Bar, Bookmark, Data, Head, Loading, Say } from '@/components/ui';
import { DisplayToggle } from '@/components/Jp';
import Quiz from '@/components/Quiz';
import { Flashcards } from '@/components/Cards';
import { WriteBox } from '@/components/Stroke';
import { KanaDetail, RuleList } from './Kana';
import { KanjiDetail } from './Kanji';
import { WordRow } from './Vocabulary';
import { GrammarDetail } from './Grammar';
import { Clip } from './Listening';
import { Passage } from './Reading';
import { SpeakLine } from './Speaking';
import { useCourse } from './Home';

export default function Course() {
  const id = useSearchParams().get('lesson');
  useStore();
  return id ? <Lesson key={id} id={id} /> : <Map />;
}
function Map() {
  const level = get('settings', 'level') || 5, c = useCourse(level);
  const [open, setOpen] = useState(null);
  if (!c) return <Loading what="your course" />;
  const cur = open ?? c.next?.unit;
  return (<div><Head title="My course" right={<Link className="btn2" href="/settings#level">Change level</Link>}>From your first kana to JLPT N{level}: {c.total} lessons. Each one ends with a short test. Score 60% to complete it.</Head>
    <div className="mb-8"><div className="flex justify-between mb-1.5 text-sm"><span>{c.done} of {c.total} lessons complete</span><span>{Math.round((100 * c.done) / c.total)}%</span></div><Bar value={c.done} max={c.total} label="Course progress" /></div>
    <div className="space-y-4">{c.units.map((u) => { const d = u.lessons.filter((l) => get('lesson', l.id)?.done).length, on = cur === u.id, ch = [...new Set(u.lessons.map((l) => l.chapter))];
      return (<section key={u.id} className="card overflow-hidden"><h2><button className="w-full p-5 flex items-center gap-4 text-left" aria-expanded={on} onClick={() => setOpen(on ? '' : u.id)}><span className="font-hand text-4xl w-12 text-center" aria-hidden="true">{{ hiragana: 'あ', katakana: 'ア', n5: '五', n4: '四', n3: '三', n2: '二', n1: '一' }[u.id]}</span><span className="grow"><span className="h2 block">{u.title}</span><span className="text-sm text-soft">{d} of {u.lessons.length} lessons</span><span className="block mt-2"><Bar value={d} max={u.lessons.length} label={u.title} tone={d === u.lessons.length ? 'bg-ok' : 'bg-red'} /></span></span><span aria-hidden="true" className="text-2xl">{on ? '−' : '+'}</span></button></h2>
        {on && <div className="px-5 pb-5">{ch.map((h) => <div key={h}><h3 className="font-bold mt-4 mb-2">{h}</h3><ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{u.lessons.filter((l) => l.chapter === h).map((l) => { const p = get('lesson', l.id); return (<li key={l.id}><Link href={`/course?lesson=${l.id}`} className={`tile block h-full ${l.id === c.next?.id ? '!border-red' : ''}`}><span className="flex justify-between text-sm text-soft"><span>Lesson {u.lessons.indexOf(l) + 1}</span>{p?.done ? <b className="text-ok">{p.best}%</b> : l.id === c.next?.id ? <b className="text-red">Next</b> : null}</span><b className="block mt-1 leading-snug">{l.title}</b><span className="text-sm text-soft">{l.set ? (l.kana.length ? `${l.kana.length} characters` : 'Four rules') : [`${l.kanji.length} kanji`, `${l.vocab.length} words`, l.grammar.length && 'grammar', l.listening && 'listening', l.reading && 'reading'].filter(Boolean).join(', ')}</span></Link></li>); })}</ol></div>)}</div>}</section>); })}</div></div>);
}
function Lesson({ id }) {
  const router = useRouter();
  const [L, setL] = useState(undefined), [i, setI] = useState(0), [res, setRes] = useState(null);
  useEffect(() => { let on = true; lessonById(id).then((x) => { if (on) { setL(x); setI(Math.max(0, get('lesson', id)?.step || 0)); } }).catch(() => on && setL(null)); return () => { on = false; }; }, [id]);
  const l = L?.lesson, lv = l?.level || 5;
  const q = useData('kana', 'grammar', `kanji-n${lv}`, `vocab-n${lv}`, 'listening', 'reading');
  const D = useMemo(() => { if (!l || !q.data) return null; const [kana, gr, K, V, li, rd] = q.data; return l.set ? { pool: kana[l.set], kana: l.kana.map((c) => kana[l.set].find((x) => x.c === c)) } : { K, V, gr, kanji: l.kanji.map((c) => K.find((x) => x.c === c)), vocab: l.vocab.map((v) => V.find((x) => x.id === v)), grammar: l.grammar.map((g) => gr.find((x) => x.id === g)), clip: li.clips.find((x) => x.id === l.listening), passage: rd.find((x) => x.id === l.reading), G: gr.filter((x) => x.l === lv) }; }, [l, q.data, lv]);
  if (L === undefined) return <Loading what="the lesson" />;
  if (L === null) return <div><Head title="Lesson not found" /><Link className="btn" href="/course">Back to my course</Link></div>;
  if (q.error) return <Data q={q}>{() => null}</Data>;
  if (!D) return <Loading what="the lesson" />;
  const ids = l.set ? l.kana.map((c) => `a:${l.set}:${c}`) : [...l.kanji.map((c) => `k:${c}`), ...l.vocab, ...l.grammar];
  const steps = l.set ? [l.rules && { t: 'Rules', el: <RuleList rules={RULES[l.set]} /> }, l.kana.length && { t: 'Learn', el: <Walk items={D.kana} render={(k) => <KanaDetail k={k} set={l.set} />} label={(k) => k.c} /> }, l.kana.length && { t: 'Write', el: <Walk items={D.kana} render={(k) => <WriteBox glyphs={[...k.c].map((c, j) => ({ c, d: k.d[j], n: k.n[j] }))} id={`${l.set}:${k.c}`} />} label={(k) => k.c} /> }]
    : [l.kanji.length && { t: 'Kanji', el: <Walk items={D.kanji} render={(k) => <KanjiDetail k={k} level={lv} />} label={(k) => k.c} /> },
      { t: 'Words', el: <div><p className="mb-4 text-soft">Listen to each word and read its example. Bookmark the ones you want to keep.</p><ul className="space-y-3">{D.vocab.map((v) => <WordRow key={v.id} v={v} open />)}</ul></div> },
      l.grammar.length && { t: 'Grammar', el: <Walk items={D.grammar} render={(g) => <GrammarDetail g={g} />} label={(g) => g.p} /> },
      { t: 'Speak', el: <div className="space-y-4"><p className="text-soft">Listen, then say each sentence aloud.</p>{(D.grammar.length ? D.grammar.flatMap((g) => [g.pos, g.neg, g.past]) : D.vocab.filter((v) => v.x).map((v) => v.x)).slice(0, 4).map((s) => <SpeakLine key={s.j} s={s} />)}</div> },
      l.listening && { t: 'Listen', el: <Clip c={D.clip} /> }, l.reading && { t: 'Read', el: <Passage p={D.passage} /> }];
  const S = [...steps.filter(Boolean), ids.length && { t: 'Flashcards', el: <Flashcards ids={ids.slice(0, 24)} doneText="Cards finished. You’re ready for the test." /> }, { t: 'Test', test: true }].filter(Boolean);
  const cur = Math.min(i, S.length - 1);
  const go = (n) => { ids.forEach(learn); update('lesson', id, (p) => ({ best: 0, ...p, step: n })); logDay({ items: 1 }); setI(n); setRes(null); window.scrollTo(0, 0); };
  const make = async () => {
    if (l.set) return D.kana.length ? kanaQuiz(D.kana, l.set, D.pool, Math.max(8, Math.min(12, D.kana.length * 2))) : ruleQuiz(l.set);
    const kq = kanjiQuiz(D.kanji, D.K, 6).filter((x) => x.type !== 'write'), extra = D.clip ? passageQs(D.clip, 'listening') : D.passage ? passageQs(D.passage, 'reading') : [];
    const w = D.kanji.length ? [kanjiQ(shuffle(D.kanji)[0], D.K, 'write')] : [];
    return [...mixed([vocabQuiz(D.vocab, D.V, 6), kq, grammarQuiz(D.grammar, 4)], 13), ...extra, ...w];
  };
  const done = (r) => { const p = get('lesson', id) || {}; set('lesson', id, { ...p, best: Math.max(p.best || 0, r.pct), done: p.done || r.pct >= 60, step: S.length - 1, at: Date.now() }); setRes(r); };
  return (<div>
    <p className="mb-2"><Link className="underline text-soft" href="/course">My course</Link> <span className="text-soft">/ {L.unit.title}, {l.chapter.toLowerCase()}</span></p>
    <Head title={l.title} right={<div className="flex flex-wrap gap-2 items-center"><Bookmark id={`lesson:${id}`} title={`${L.unit.title}: ${l.title}`} href={`/course?lesson=${id}`} /></div>} />
    <div className="flex flex-wrap items-center justify-between gap-3 mb-6"><ol className="flex flex-wrap gap-2">{S.map((s, j) => <li key={s.t}><button className="btn2" aria-current={j === cur ? 'true' : undefined} onClick={() => go(j)}>{j < cur && <span aria-label="done">✓</span>}{s.t}</button></li>)}</ol><DisplayToggle /></div>
    {S[cur].test ? <><Quiz key={id} context make={make} kind="lesson" passMark={60} onDone={done} extra={{ lesson: id }} />{res && <div className="mt-5 flex flex-wrap gap-3 items-center">{res.pct >= 60 ? <><b className="text-ok text-lg">Lesson complete.</b>{L.next ? <button className="btn" onClick={() => router.push(`/course?lesson=${L.next.id}`)}>Next lesson: {L.next.title}</button> : <Link className="btn" href="/course">Back to my course</Link>}</> : <p>You need 60% to complete this lesson. Try new questions above, or go back over the steps.</p>}</div>}</>
      : <><div key={cur}>{S[cur].el}</div><div className="mt-10 pt-6 border-t border-line flex justify-between gap-3"><button className="btn2" disabled={!cur} onClick={() => go(cur - 1)}>Back</button><button className="btn" onClick={() => go(cur + 1)}>Next: {S[cur + 1].t}</button></div></>}
  </div>);
}
export function Walk({ items, render, label }) {
  const [i, setI] = useState(0);
  if (!items.length) return null;
  return (<div><div className="flex flex-wrap gap-2 mb-6">{items.map((x, j) => <button key={j} lang="ja" className="btn2 !px-3 text-lg" aria-pressed={i === j} onClick={() => setI(j)}>{label(x)}</button>)}</div><div key={i} className="rise">{render(items[i])}</div>{items.length > 1 && <div className="mt-6 flex gap-3"><button className="btn2" disabled={!i} onClick={() => setI(i - 1)}>Previous</button><button className="btn2" disabled={i === items.length - 1} onClick={() => setI(i + 1)}>Next one</button></div>}</div>);
}
function ruleQuiz(set) {
  const all = RULES[set].flatMap((r) => r.ex), o = shuffle(all).slice(0, 8);
  return o.map(([j, r, e], i) => i % 2 ? { id: `ru:${set}:${j}m`, skill: 'kana', type: 'choice', title: 'What does this mean?', jp: j, big: true, options: shuffle([e, ...shuffle(all.filter((x) => x[2] !== e)).slice(0, 3).map((x) => x[2])]), answer: e, explain: `${j} is read "${r}" and means "${e}".` } : { id: `ru:${set}:${j}`, skill: 'kana', type: 'input', title: 'Type the romaji', hint: 'Write long vowels with two letters, as in the lesson.', jp: j, big: true, answer: r, accept: [r], explain: `${j} is read "${r}" and means "${e}".` });
}
