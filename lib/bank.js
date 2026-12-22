'use client';
import { load } from './data';
import { get, entries } from './store';
import { arrangeQ, clozeQ, contextQ, correctQ, grammarQuiz, kanaQuiz, kanjiQuiz, mixed, orthoQ, passageQs, quickQ, readingQ, shuffle, vocabQ, vocabQuiz } from './quiz';
import { hasKanji } from './romaji';

const studied = (id) => !!get('srs', id);
/* Daily and random practice: built from what the learner has met, so beginners never see unknown kanji. */
export async function dailyQuestions(level, n = 15, any = false) {
  const kana = await load('kana'), kn = entries('srs').filter(([id]) => id.startsWith('a:')).map(([id]) => id.split(':'));
  const K0 = kana.hiragana.filter((k) => kn.some((x) => x[1] === 'hiragana' && x[2] === k.c)), K1 = kana.katakana.filter((k) => kn.some((x) => x[1] === 'katakana' && x[2] === k.c));
  const parts = [], Q = [[], [], [], []];
  for (const l of [5, 4, 3, 2, 1].filter((x) => x >= level)) {
    const ids = any || entries('srs').some(([id]) => id[0] !== 'a' && (id.startsWith(`v${l}-`) || id.startsWith(`g${l}-`)));
    if (!ids) continue;
    const [K, V, G, D] = await Promise.all([load(`kanji-n${l}`), load(`vocab-n${l}`), load('grammar'), load('listening')]);
    const g = G.filter((x) => x.l === l), f = (L, id) => (any ? L : L.filter((x) => studied(id(x))));
    const v = f(V, (x) => x.id), k = f(K, (x) => `k:${x.c}`), gg = f(g, (x) => x.id);
    if (v.length) Q[0].push(...vocabQuiz(shuffle(v).slice(0, 20), V, 8));
    if (k.length) Q[1].push(...kanjiQuiz(k, K, 6));
    if (gg.length) Q[2].push(...grammarQuiz(gg, 6));
    if (gg.length > 3 || any) Q[3].push(...shuffle(D.quick.filter((x) => x.l === l)).slice(0, 2).map(quickQ));
  }
  Q.forEach((x) => parts.push(shuffle(x)));
  if (K0.length) parts.push(kanaQuiz(K0, 'hiragana', kana.hiragana, 6)); if (K1.length) parts.push(kanaQuiz(K1, 'katakana', kana.katakana, 6));
  if (!parts.some((p) => p.length)) parts.push(kanaQuiz(kana.hiragana.slice(0, 5), 'hiragana', kana.hiragana, 10));
  return mixed(parts, n);
}

/* Official section times (jlpt.jp, "Test sections and test times"). `full` is the approximate size of the real section,
   used only to scale our time limit to the number of questions we ask. */
export const EXAM = {
  5: { pass: 80, sections: [{ id: 'vocab', name: 'Language Knowledge (Vocabulary)', min: 20, full: 21, plan: { read: 7, ortho: 5, context: 6, mean: 3 } }, { id: 'grammar', name: 'Language Knowledge (Grammar) and Reading', min: 40, full: 22, plan: { form: 9, order: 4, passage: 3 } }, { id: 'listening', name: 'Listening', min: 30, full: 24, plan: { clips: 4, quick: 6 } }] },
  4: { pass: 90, sections: [{ id: 'vocab', name: 'Language Knowledge (Vocabulary)', min: 25, full: 28, plan: { read: 7, ortho: 5, context: 10, mean: 6 } }, { id: 'grammar', name: 'Language Knowledge (Grammar) and Reading', min: 55, full: 29, plan: { form: 13, order: 4, passage: 3 } }, { id: 'listening', name: 'Listening', min: 35, full: 28, plan: { clips: 4, quick: 6 } }] },
  3: { pass: 95, sections: [{ id: 'vocab', name: 'Language Knowledge (Vocabulary)', min: 30, full: 35, plan: { read: 8, ortho: 6, context: 11, mean: 10 } }, { id: 'grammar', name: 'Language Knowledge (Grammar) and Reading', min: 70, full: 39, plan: { form: 13, order: 5, passage: 3 } }, { id: 'listening', name: 'Listening', min: 40, full: 28, plan: { clips: 4, quick: 6 } }] },
  2: { pass: 90, sections: [{ id: 'vocab', name: 'Language Knowledge (Vocabulary and Grammar) and Reading', min: 105, full: 74, plan: { read: 5, ortho: 5, context: 12, mean: 8, form: 12, order: 5, passage: 3 } }, { id: 'listening', name: 'Listening', min: 50, full: 31, plan: { clips: 4, quick: 6 } }] },
  1: { pass: 100, sections: [{ id: 'vocab', name: 'Language Knowledge (Vocabulary and Grammar) and Reading', min: 110, full: 69, plan: { read: 6, context: 13, mean: 6, form: 10, order: 5, passage: 3 } }, { id: 'listening', name: 'Listening', min: 55, full: 30, plan: { clips: 4, quick: 6 } }] },
};
const PART = { read: 'Kanji reading', ortho: 'Orthography', context: 'Words in context', mean: 'Meaning', form: 'Grammar form', order: 'Sentence composition', passage: 'Reading comprehension', clips: 'Conversations and talks', quick: 'Quick response' };
export async function buildSection(level, plan) {
  const [K, V0, G0, R, D] = await Promise.all([load(`kanji-n${level}`), load(`vocab-n${level}`), load('grammar'), load('reading'), load('listening')]);
  const V = V0.filter((v) => !v.w.includes('～')), G = G0.filter((g) => g.l === level), kv = shuffle(V.filter((v) => hasKanji(v.w) && v.k.length > 1)), pool = V.map((v) => [v.w, v.k]);
  // related kanji from every level at or below the target make the wrong spellings plausible
  const rel = Object.fromEntries(K.map((k) => [k.c, k.r])), used = new Set(), out = [];
  const add = (part, L) => L.filter(Boolean).forEach((q) => out.push({ ...q, part: PART[part], pk: part }));
  const take = (src, n, f) => { const r = []; for (const x of src) { if (r.length >= n) break; if (used.has(x.id)) continue; const q = f(x); if (q) { used.add(x.id); r.push(q); } } return r; };
  if (plan.read) add('read', take(kv, plan.read, (v) => readingQ(v.w, v.k, v.m, v.id, pool)));
  if (plan.ortho) add('ortho', take(kv, plan.ortho, (v) => orthoQ(v.w, v.k, v.m, v.id, rel)));
  if (plan.context) add('context', take(shuffle(V), plan.context, (v) => contextQ(v, V)));
  if (plan.mean) add('mean', take(shuffle(V), plan.mean, (v) => vocabQ(v, V, 'ja-en')));
  if (plan.form) { const g = shuffle(G); add('form', [...g.map(clozeQ), ...shuffle(G).map(correctQ)].slice(0, plan.form)); }
  if (plan.order) add('order', shuffle(G.flatMap((g) => [arrangeQ(g.pos, g.id, g.id + 'p'), arrangeQ(g.past, g.id, g.id + 'a'), arrangeQ(g.neg, g.id, g.id + 'n')]).filter(Boolean)).slice(0, plan.order));
  if (plan.passage) add('passage', shuffle(R.filter((r) => r.l === level)).slice(0, plan.passage).flatMap((p) => passageQs(p, 'reading')));
  if (plan.clips) add('clips', shuffle(D.clips.filter((c) => c.l === level)).slice(0, plan.clips).flatMap((c) => passageQs(c, 'listening')));
  if (plan.quick) add('quick', shuffle(D.quick.filter((q) => q.l === level)).slice(0, plan.quick).map(quickQ));
  return out;
}
