'use client';
import { useState } from 'react';
import { get, set, entries, useStore } from '@/lib/store';
import { load } from '@/lib/data';
import { dayKey } from '@/lib/progress';
import { dailyQuestions } from '@/lib/bank';
import { shuffle, vocabQ } from '@/lib/quiz';
import { Head, Tabs } from '@/components/ui';
import Quiz from '@/components/Quiz';

export default function DailyQuiz() {
  useStore();
  const level = get('settings', 'level') || 5, [tab, setTab] = useState('daily'), wrong = entries('wrong').length;
  const done = get('daily', dayKey()), ch = get('challenge', dayKey());
  const make = {
    daily: () => dailyQuestions(level, 15),
    words: async () => { const V = (await load(`vocab-n${level}`)).filter((v) => !v.w.includes('～')); const L = shuffle(V).sort((a, b) => (get('srs', b.id)?.flag ? 1 : 0) - (get('srs', a.id)?.flag ? 1 : 0)).slice(0, 10); return L.map((v, i) => vocabQ(v, V, ['ja-en', 'listen', 'en-ja'][i % 3])); },
    random: () => dailyQuestions(level, 15, true),
    wrong: async () => shuffle(entries('wrong')).slice(0, 15).map(([, q]) => ({ ...q, options: q.options && shuffle(q.options), pieces: q.pieces && shuffle(q.pieces) })),
  }[tab];
  return (<div><Head title="Daily quiz">A short mixed test each day. Retake it as often as you like; you get new questions each time.</Head>
    <div className="mb-6"><Tabs label="Quiz" value={tab} onChange={setTab} items={[['daily', `Today’s quiz${done ? ` (${done.best}%)` : ''}`], ['words', `Vocabulary challenge${ch ? ` (${ch.best}%)` : ''}`], ['random', 'Random practice'], ['wrong', `Past mistakes (${wrong})`]]} /></div>
    <p className="mb-5 text-soft">{{ daily: 'Fifteen questions from the lessons you have started.', words: `Ten words from the N${level} list. New words are fine: this is how you meet them.`, random: `Anything from N5 up to your N${level} goal, including material you have not studied yet.`, wrong: 'Questions you missed before. Answer one correctly and it leaves this list.' }[tab]}</p>
    {tab === 'wrong' && !wrong ? <p className="card p-6">No past mistakes. Questions you miss in any quiz are collected here.</p> : <Quiz key={tab} context kind={tab} make={make} onDone={(r) => { const c = { daily: 'daily', words: 'challenge' }[tab]; if (c) set(c, dayKey(), { best: Math.max(get(c, dayKey())?.best || 0, r.pct) }); }} />}</div>);
}
