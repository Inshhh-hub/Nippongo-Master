'use client';
import { useEffect, useState } from 'react';

const cache = new Map();
export function load(name) {
  if (!cache.has(name)) {
    const p = fetch(`/data/${name}.json`).then((r) => {
      if (!r.ok) throw new Error(`Could not load ${name} (${r.status})`);
      return r.json();
    });
    p.catch(() => cache.delete(name));
    cache.set(name, p);
  }
  return cache.get(name);
}
// useData('kana', 'grammar') -> { data: [kana, grammar] | null, error, retry }
export function useData(...names) {
  const key = names.join('|');
  const [st, set] = useState({ key: '', data: null, error: null });
  const [n, setN] = useState(0);
  useEffect(() => {
    let on = true;
    Promise.all(key ? key.split('|').map(load) : []).then(
      (data) => on && set({ key, data, error: null }),
      (error) => on && set({ key, data: null, error }),
    );
    return () => { on = false; };
  }, [key, n]);
  return { data: st.key === key ? st.data : null, error: st.key === key ? st.error : null, retry: () => setN((x) => x + 1) };
}

export const LEVELS = [5, 4, 3, 2, 1];
export const levelInfo = {
  5: { name: 'Complete beginner', hours: '325–600', desc: 'Read kana and basic kanji, and follow short, slow conversations about daily life.', goals: ['Hiragana, katakana and 80 kanji', 'About 700 everyday words', 'Basic sentences, particles and verb forms'] },
  4: { name: 'Elementary', hours: '575–1,000', desc: 'Understand familiar everyday topics and conversations spoken a little slowly.', goals: ['166 more kanji', 'Conditionals, potential, passive and causative', 'Short stories and notices'] },
  3: { name: 'Intermediate', hours: '950–1,700', desc: 'Bridge everyday Japanese to articles, notices and near-natural speech.', goals: ['369 more kanji', 'Nuance: ために, はず, わけ, ように', 'Articles and longer conversations'] },
  2: { name: 'Upper intermediate', hours: '1,600–2,800', desc: 'Read opinions and newspaper-style text, and follow talks at natural speed.', goals: ['367 more kanji', 'Formal and written grammar', 'Opinion pieces and complex texts'] },
  1: { name: 'Advanced', hours: '3,000–4,800', desc: 'Handle abstract, logically complex writing and speech in a wide range of settings.', goals: ['1,401 more kanji', 'Literary and formal expressions', 'Abstract essays and arguments'] },
};
export const upTo = (level) => LEVELS.filter((l) => l >= level); // N5 .. target

export async function item(id) {
  // ids: a:hiragana:あ | k:日 | v5-12 | g5-1 | l5-1 | r5-1 | q5-1
  if (id.startsWith('a:')) { const [, set, c] = id.split(':'); const k = await load('kana'); const d = k[set].find((x) => x.c === c); return d && { type: 'kana', set, ...d }; }
  if (id.startsWith('k:')) { const c = id.slice(2); const ix = await load('kanji-index'); const row = ix.find((x) => x[0] === c); if (!row) return null; const L = await load(`kanji-n${row[4]}`); return { type: 'kanji', level: row[4], ...L.find((x) => x.c === c) }; }
  const l = +id[1];
  if (id[0] === 'v') { const L = await load(`vocab-n${l}`); const d = L.find((x) => x.id === id); return d && { type: 'vocab', level: l, ...d }; }
  if (id[0] === 'g') { const L = await load('grammar'); const d = L.find((x) => x.id === id); return d && { type: 'grammar', level: l, ...d }; }
  if (id[0] === 'l') { const L = await load('listening'); const d = L.clips.find((x) => x.id === id); return d && { type: 'listening', level: l, ...d }; }
  if (id[0] === 'r') { const L = await load('reading'); const d = L.find((x) => x.id === id); return d && { type: 'reading', level: l, ...d }; }
  return null;
}
export const typeOf = (id) => id.startsWith('a:') ? 'kana' : id.startsWith('k:') ? 'kanji' : { v: 'vocab', g: 'grammar', l: 'listening', r: 'reading', q: 'listening' }[id[0]];
