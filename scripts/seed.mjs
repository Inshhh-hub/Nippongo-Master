// Optional: copies the course content from /public/data into the Supabase content tables.
// Usage: put NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local, then: npm run seed
import { readFileSync, existsSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');
const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) { console.error('Add NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to .env.local first.'); process.exit(1); }
const db = createClient(url, key, { auth: { persistSession: false } });

export function rows(read) {
  const extra = read('supabase/seed-data.json'), d = (n) => read(`public/data/${n}.json`), L = [5, 4, 3, 2, 1], kana = d('kana'), ix = d('audio-index'), li = d('listening');
  const mods = ['Hiragana', 'Katakana', 'Kanji', 'Vocabulary', 'Grammar', 'Reading comprehension', 'Listening comprehension', 'Speaking and pronunciation', 'Writing practice', 'JLPT examination preparation'];
  return [
    ['jlpt_levels', extra.levels, 'level'], ['courses', extra.courses, 'id'],
    ['modules', L.flatMap((l) => mods.map((title, i) => ({ id: `n${l}-${i + 1}`, level: l, title, position: i + 1 }))), 'id'],
    ['lessons', extra.lessons, 'id'],
    ['kana', ['hiragana', 'katakana'].flatMap((s) => kana[s].map((k) => ({ id: `${s}:${k.c}`, script: s, character: k.c, romaji: k.r, kind: k.g, example: k.w || null, strokes: k.d }))), 'id'],
    ['kanji', L.flatMap((l) => d(`kanji-n${l}`).map((k) => ({ character: k.c, level: l, meanings: k.m, onyomi: k.on, kunyomi: k.ku, stroke_count: k.s, strokes: k.d, words: k.w, related: k.r, example: k.x || null }))), 'character'],
    ['vocabulary', L.flatMap((l) => d(`vocab-n${l}`).map((v) => ({ id: v.id, level: l, word: v.w, reading: v.k, meaning: v.m, category: v.c, part_of_speech: v.p || null, example: v.x || null }))), 'id'],
    ['grammar', d('grammar').map((g) => ({ id: g.id, level: g.l, pattern: g.p, meaning: g.m, structure: g.f, usage: g.u, content: g })), 'id'],
    ['passages', [...d('reading').map((p) => ['reading', p]), ...li.clips.map((p) => [`listening: ${p.k}`, p])].map(([kind, p]) => ({ id: p.id, level: p.l, kind, title: p.t, title_en: p.te, content: p })), 'id'],
    ['audio_resources', [...['kana', 'words'].flatMap((s) => Object.entries(ix[s]).map(([text, [a, b]]) => ({ text, scope: s, file: `/audio/${s}.mp3`, start_seconds: a, duration_seconds: b }))), ...Object.entries(ix.sentences).map(([text, [f, a, b]]) => ({ text, scope: 'sentence', file: `/audio/${f}.mp3`, start_seconds: a, duration_seconds: b }))], 'scope,text'],
    ['quizzes', extra.quizzes, 'id'], ['mock_exams', extra.exams, 'id'],
  ];
}
for (const [table, data, onConflict] of rows((p) => JSON.parse(readFileSync(p, 'utf8')))) {
  for (let i = 0; i < data.length; i += 200) {
    const { error } = await db.from(table).upsert(data.slice(i, i + 200), { onConflict });
    if (error) { console.error(`${table}: ${error.message}`); process.exit(1); }
  }
  console.log(`${table}: ${data.length} rows`);
}
