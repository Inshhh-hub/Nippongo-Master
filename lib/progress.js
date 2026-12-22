'use client';
import { get, set, entries, update } from './store';

export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const addDays = (n, d = new Date()) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); return x; };

/* ---------- spaced repetition (SM-2 style) ---------- */
const DAY = 864e5;
export function grade(id, g) {
  // g: again | hard (Difficult) | medium | easy
  const now = Date.now();
  const c = get('srs', id) || { ivl: 0, ease: 2.5, reps: 0, lapses: 0, due: now };
  let { ivl, ease, reps, lapses } = c;
  if (g === 'again') { lapses++; reps = 0; ivl = 0; ease = Math.max(1.3, ease - 0.2); }
  else {
    reps++;
    if (g === 'hard') { ease = Math.max(1.3, ease - 0.15); ivl = ivl < 1 ? 1 : ivl * 1.2; }
    if (g === 'medium') ivl = ivl < 1 ? 1 : ivl < 3 ? 3 : ivl * ease;
    if (g === 'easy') { ease = Math.min(3, ease + 0.15); ivl = ivl < 1 ? 3 : ivl * ease * 1.2; }
    ivl = Math.min(365, Math.round(ivl * 10) / 10);
  }
  set('srs', id, { ivl, ease: +ease.toFixed(2), reps, lapses, due: now + (g === 'again' ? 10 * 60e3 : ivl * DAY), last: g, flag: g === 'again' ? true : g === 'easy' || g === 'medium' ? false : !!c.flag });
}
export function learn(id) { if (!get('srs', id)) set('srs', id, { ivl: 0, ease: 2.5, reps: 0, lapses: 0, due: Date.now() + 4 * 3600e3, last: 'new', flag: false }); }
export function flag(id) { learn(id); update('srs', id, (c) => ({ ...c, flag: true, due: Date.now() })); }
export const dueIds = (types, limit = 999) => {
  const now = Date.now();
  return entries('srs').filter(([id, c]) => c.due <= now && (!types || types.includes(tp(id)))).sort((a, b) => (b[1].flag ? 1 : 0) - (a[1].flag ? 1 : 0) || b[1].lapses - a[1].lapses || a[1].due - b[1].due).slice(0, limit).map(([id]) => id);
};
export const tp = (id) => id.startsWith('a:') ? 'kana' : id.startsWith('k:') ? 'kanji' : { v: 'vocab', g: 'grammar', l: 'listening', r: 'reading', q: 'listening' }[id[0]];
export const mastered = (c) => c.reps >= 3 && c.ivl >= 7;

/* ---------- activity ---------- */
export function logDay(p) {
  update('day', dayKey(), (d) => { const n = { sec: 0, items: 0, right: 0, total: 0, ...d }; for (const k in p) n[k] = (n[k] || 0) + p[k]; return n; });
}
export const activeDay = (d) => !!d && (d.items > 0 || d.total > 0 || d.sec >= 120);
export function streak() {
  let n = 0, i = activeDay(get('day', dayKey())) ? 0 : -1;
  while (activeDay(get('day', dayKey(addDays(i))))) { n++; i--; }
  return n;
}
// result: { right, total, skills: { vocab: [right, total] }, missed: [question] }
export function logQuiz(kind, res, extra = {}) {
  set('attempt', String(Date.now()), { kind, right: res.right, total: res.total, skills: res.skills, day: dayKey(), ...extra });
  logDay({ right: res.right, total: res.total, items: 1 });
}
export function answered(q, ok) {
  if (q.ref) { if (ok) { const c = get('srs', q.ref); if (!c || c.due <= Date.now()) grade(q.ref, 'medium'); } else grade(q.ref, 'again'); }
  if (!ok && q.id) set('wrong', q.id, { ...q, at: Date.now() });
  if (ok && q.id && get('wrong', q.id)) set('wrong', q.id, null);
}
export function skillStats(days = 60) {
  const from = dayKey(addDays(-days)), o = {};
  for (const [, a] of entries('attempt')) if (a.day >= from) for (const k in a.skills || {}) { (o[k] ||= [0, 0]); o[k][0] += a.skills[k][0]; o[k][1] += a.skills[k][1]; }
  return o;
}
export const SKILL = { kana: 'Kana', kanji: 'Kanji', vocab: 'Vocabulary', grammar: 'Grammar', reading: 'Reading', listening: 'Listening', speaking: 'Speaking', writing: 'Writing' };
export function weakAreas() {
  return Object.entries(skillStats()).filter(([, [, t]]) => t >= 5).map(([k, [r, t]]) => ({ k, pct: Math.round((100 * r) / t), t })).filter((x) => x.pct < 80).sort((a, b) => a.pct - b.pct);
}
export function counts() {
  const o = { kana: 0, kanji: 0, vocab: 0, grammar: 0, vocabMastered: 0, kanjiMastered: 0 };
  for (const [id, c] of entries('srs')) { const t = tp(id); if (c.reps > 0) o[t] = (o[t] || 0) + 1; if (mastered(c)) o[t + 'Mastered'] = (o[t + 'Mastered'] || 0) + 1; }
  return o;
}
export const BADGES = [
  ['first', 'First step', 'Pass your first lesson test', (s) => s.lessons >= 1],
  ['kana', 'Kana reader', 'Answer all 92 basic kana correctly', (s) => s.basicKana >= 92],
  ['brush', 'Steady brush', 'Score 80 or more on 20 written characters', (s) => s.writing >= 20],
  ['kanji50', 'Fifty kanji', 'Learn 50 kanji', (s) => s.kanji >= 50],
  ['kanji500', 'Five hundred kanji', 'Learn 500 kanji', (s) => s.kanji >= 500],
  ['vocab100', 'Hundred words', 'Learn 100 words', (s) => s.vocab >= 100],
  ['vocab1000', 'Thousand words', 'Learn 1,000 words', (s) => s.vocab >= 1000],
  ['gram25', 'Sentence builder', 'Learn 25 grammar points', (s) => s.grammar >= 25],
  ['week', 'Seven-day streak', 'Study seven days in a row', (s) => s.streak >= 7],
  ['month', 'Thirty-day streak', 'Study thirty days in a row', (s) => s.streak >= 30],
  ['mock', 'Exam ready', 'Finish a full mock exam', (s) => s.mocks >= 1],
  ['hours', 'Ten hours', 'Study for ten hours in total', (s) => s.hours >= 10],
];
export function badgeStats() {
  const c = counts();
  return {
    ...c, streak: streak(), lessons: entries('lesson').filter(([, l]) => l.done).length,
    basicKana: entries('srs').filter(([id, x]) => { const k = id.startsWith('a:') && id.split(':')[2]; return k && x.reps > 0 && k.length === 1 && k.normalize('NFD').length === 1; }).length,
    writing: entries('writing').filter(([, w]) => w.best >= 80).length,
    mocks: entries('mock').filter(([, m]) => m.full).length,
    hours: entries('day').reduce((a, [, d]) => a + (d.sec || 0), 0) / 3600,
  };
}
export function checkBadges() {
  const s = badgeStats(), got = [];
  for (const [id, name, , f] of BADGES) if (!get('badge', id) && f(s)) { set('badge', id, { at: Date.now() }); got.push(name); }
  return got;
}
