'use client';
import { romaji, hasKanji, toKata, toHira } from './romaji';

export const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
export const pick = (a, n) => shuffle(a).slice(0, n);
const uniq = (a) => [...new Set(a)];
export const gloss = (m) => m.split(/[;；]/)[0].split(',').slice(0, 2).join(',').trim();

/* A question: { id, skill, type, title, jp?, audio?, hint?, options?, answer, explain, ref }
   type: choice | input | arrange | match | write            answer: option text, string, array or pairs */
const choice = (o, right, wrong, n = 3) => {
  const w = uniq(wrong.filter((x) => x && x !== right)).slice(0, n);
  return { type: 'choice', ...o, answer: right, options: shuffle([right, ...w]) };
};

/* ---------- kana ---------- */
export function kanaQ(x, set, pool, kind) {
  const ref = `a:${set}:${x.c}`, base = { skill: 'kana', ref };
  const near = shuffle(pool.filter((p) => p.r !== x.r && p.c.length === x.c.length));
  const ex = `${x.c} is read "${x.r}"${x.w ? `, as in ${x.w[0]} (${x.w[1]}), ${x.w[2]}` : ''}.`;
  if (kind === 'read') return choice({ ...base, id: `kr:${ref}`, title: 'How is this read?', jp: x.c, big: true, explain: ex }, x.r, near.map((p) => p.r));
  if (kind === 'find') return choice({ ...base, id: `kf:${ref}`, title: `Which one is "${x.r}"?`, bigOptions: true, explain: ex }, x.c, near.map((p) => p.c));
  if (kind === 'listen') return choice({ ...base, id: `kl:${ref}`, skill: 'listening', title: 'Listen. Which character do you hear?', audio: { t: x.c, kana: true }, bigOptions: true, explain: ex }, x.c, near.map((p) => p.c));
  if (kind === 'write') return { ...base, id: `kw:${ref}`, skill: 'writing', type: 'write', title: `Write "${x.r}" in ${set}`, glyphs: [...x.c].map((c, i) => ({ c, d: x.d[i], n: x.n[i] })), answer: x.c, explain: ex };
  if (kind === 'h2k') return choice({ ...base, id: `hk:${ref}`, title: 'Which katakana matches this hiragana?', jp: toHira(x.c), big: true, bigOptions: true, explain: `${toHira(x.c)} and ${toKata(x.c)} are both "${x.r}".` }, toKata(x.c), near.map((p) => toKata(p.c)));
  if (kind === 'r2k') return { ...base, id: `rk:${ref}`, type: 'input', title: `Type the ${set} for "${x.r}"`, hint: 'Type romaji and it changes to kana.', kanaInput: set, answer: x.c, accept: [x.c, x.r], explain: ex };
  return { ...base, id: `ki:${ref}`, type: 'input', title: 'Type the romaji', jp: x.c, big: true, answer: x.r, accept: [x.r], explain: ex };
}
export function kanaQuiz(items, set, pool, n = 10) {
  const kinds = set === 'katakana' ? ['read', 'find', 'listen', 'type', 'h2k', 'r2k', 'write'] : ['read', 'find', 'listen', 'type', 'write'];
  // は-type particles aside, ぢ/じ and づ/ず sound the same, so skip them for sound-based questions
  const o = [];
  let i = Math.floor(Math.random() * kinds.length);
  while (o.length < n) { for (const x of shuffle(items)) { if (o.length >= n) break; let k = kinds[i++ % kinds.length]; if (/^[ぢづをヂヅヲ]/.test(x.c) && ['find', 'listen', 'r2k', 'write'].includes(k)) k = 'read'; o.push(kanaQ(x, set, pool, k)); } if (!items.length) break; }
  return o;
}

/* ---------- vocabulary ---------- */
const clean = (v) => !/～/.test(v.w + v.k);
export function vocabQ(v, pool, kind) {
  const base = { skill: 'vocab', ref: v.id, explain: `${v.w}${v.w !== v.k ? ` (${v.k})` : ''} ${romaji(v.k)} = ${v.m}` };
  const same = shuffle(pool.filter((p) => p.id !== v.id && p.k !== v.k && gloss(p.m) !== gloss(v.m) && !shares(p.m, v.m)));
  const like = [...same.filter((p) => p.p === v.p), ...same];
  if (kind === 'ja-en') return choice({ ...base, id: `vj:${v.id}`, title: 'What does this mean?', jp: v.w, sub: v.w !== v.k ? v.k : '', big: true }, gloss(v.m), like.map((p) => gloss(p.m)));
  if (kind === 'en-ja') return choice({ ...base, id: `ve:${v.id}`, title: `Which word means "${gloss(v.m)}"?` }, v.w, like.map((p) => p.w));
  if (kind === 'listen') return choice({ ...base, id: `vl:${v.id}`, skill: 'listening', title: 'Listen. What does the word mean?', audio: { t: v.w, reading: v.k } }, gloss(v.m), like.map((p) => gloss(p.m)));
  if (kind === 'spell') return { ...base, id: `vs:${v.id}`, type: 'input', title: `Spell the word for "${gloss(v.m)}"`, hint: `Type it in romaji or kana. It has ${[...v.k].length} kana and starts with ${v.k[0]}.`, kanaInput: /^[ァ-ヶー]+$/.test(v.k) ? 'katakana' : 'hiragana', answer: v.k, accept: [v.k, v.w, romaji(v.k)] };
  return null;
}
const words = (m) => new Set(m.toLowerCase().replace(/\(.*?\)/g, '').split(/[^a-z]+/).filter((w) => w.length > 2 && !['the', 'and', 'for', 'one', 'with'].includes(w)));
const shares = (a, b) => { const A = words(a); for (const w of words(b)) if (A.has(w)) return true; return false; };

// "Contextually-defined expression": blank the word in its example sentence. English is shown so only one answer fits.
export function contextQ(v, pool) {
  if (!v.x) return null;
  const i = v.x.t.findIndex((t) => t[0] === v.w || (t[0] === v.k && !hasKanji(v.w)));
  if (i < 0) return null;
  const blank = v.x.t.map((t, j) => (j === i ? '（　　）' : t[0])).join('');
  const same = shuffle(pool.filter((p) => p.id !== v.id && p.p === v.p && clean(p) && !shares(p.m, v.m)));
  if (same.length < 3) return null;
  return choice({ id: `vc:${v.id}`, skill: 'vocab', ref: v.id, title: 'Which word fits the blank?', jp: blank, hint: v.x.e, explain: `${v.x.j} ${v.w} (${v.k}) = ${v.m}` }, v.w, same.map((p) => p.w));
}
export function vocabQuiz(items, pool, n = 10) {
  const L = items.filter(clean), P = pool.filter(clean), kinds = ['ja-en', 'listen', 'en-ja', 'context', 'spell'], o = [];
  let i = 0;
  for (const v of shuffle(L)) { if (o.length >= n) break; const k = kinds[i++ % kinds.length]; o.push((k === 'context' ? contextQ(v, P) : [...v.k].length < 2 && k === 'spell' ? null : vocabQ(v, P, k)) || vocabQ(v, P, 'ja-en')); }
  if (L.length >= 5 && n >= 6) o.splice(Math.floor(o.length / 2), 1, matchQ(pick(L, 5)));
  return o;
}
export function matchQ(vs) {
  const seen = new Set(), L = vs.filter((v) => { const g = gloss(v.m); if (seen.has(g)) return false; seen.add(g); return true; });
  return { id: `vm:${L.map((v) => v.id).join('.')}`, skill: 'vocab', type: 'match', title: 'Match each word to its meaning', pairs: L.map((v) => [v.w, gloss(v.m)]), answer: '', explain: L.map((v) => `${v.w} (${v.k}) = ${gloss(v.m)}`).join('; ') };
}

/* ---------- kanji ---------- */
const VO = { か: 'が', き: 'ぎ', く: 'ぐ', け: 'げ', こ: 'ご', さ: 'ざ', し: 'じ', す: 'ず', せ: 'ぜ', そ: 'ぞ', た: 'だ', て: 'で', と: 'ど', は: 'ば', ひ: 'び', ふ: 'ぶ', へ: 'べ', ほ: 'ぼ' };
const UV = Object.fromEntries(Object.entries(VO).map(([a, b]) => [b, a]));
// plausible wrong readings: change voicing, vowel length or small っ
export function fakeReadings(k) {
  const o = [], C = [...k];
  C.forEach((c, i) => {
    if (VO[c] && !(C[i + 1] === undefined && i === 0)) o.push(k.slice(0, i) + VO[c] + k.slice(i + 1));
    if (UV[c]) o.push(k.slice(0, i) + UV[c] + k.slice(i + 1));
    if (c === 'っ') o.push(k.slice(0, i) + k.slice(i + 1), k.slice(0, i) + 'つ' + k.slice(i + 1));
    if (c === 'う' && i && /[おこそとのほもよろごぞどぼぽょゅ]/.test(C[i - 1])) o.push(k.slice(0, i) + k.slice(i + 1));
    if (/[ょゅ]/.test(c) && C[i + 1] !== 'う') o.push(k.slice(0, i + 1) + 'う' + k.slice(i + 1));
    if (/[ょゃゅ]/.test(c)) o.push(k.slice(0, i) + { ょ: 'ゅ', ゅ: 'ょ', ゃ: 'ょ' }[c] + k.slice(i + 1));
    if (/[こそとのもろ]/.test(c) && C[i + 1] !== 'う' && i === C.length - 1) o.push(k + 'う');
    if (/[かきくけことさしすせたて]/.test(c) && i && C[i - 1] !== 'っ' && C[i - 1] !== 'ん') o.push(k.slice(0, i) + 'っ' + k.slice(i));
  });
  return uniq(o).filter((x) => x !== k && !/っ[っぁ-お]/.test(x));
}
export function readingQ(w, k, m, ref, pool) {
  const f = shuffle(fakeReadings(k)), extra = shuffle(pool.filter((p) => p[1] !== k && [...p[1]].length === [...k].length).map((p) => p[1]));
  return choice({ id: `kd:${w}`, skill: 'kanji', ref, title: 'How is this word read?', jp: w, big: true, explain: `${w} is read ${k} (${romaji(k)}) and means "${gloss(m)}".` }, k, [...f.slice(0, 3), ...extra]);
}
export function orthoQ(w, k, m, ref, rel) {
  const o = [];
  [...w].forEach((c, i) => (rel[c] || []).forEach((r) => o.push([...w].map((x, j) => (j === i ? r : x)).join(''))));
  if (uniq(o).length < 3) return null;
  return choice({ id: `ko:${w}`, skill: 'kanji', ref, title: `Which is the correct kanji for ${k} ("${gloss(m)}")?`, bigOptions: true, explain: `${k} is written ${w}.` }, w, shuffle(o));
}
export function kanjiQ(x, pool, kind) {
  const ref = `k:${x.c}`, ex = `${x.c}: ${x.m.join(', ')}. On: ${x.on.join('、') || 'none'}. Kun: ${x.ku.join('、') || 'none'}.`;
  const others = shuffle([...pool.filter((p) => p.c !== x.c && x.r.includes(p.c)), ...shuffle(pool.filter((p) => p.c !== x.c))].filter((p) => p.m[0] !== x.m[0]));
  const near = [...pool.filter((p) => x.r.includes(p.c) && p.m[0] !== x.m[0]), ...others];
  if (kind === 'meaning') return choice({ id: `km:${x.c}`, skill: 'kanji', ref, title: 'What does this kanji mean?', jp: x.c, big: true, explain: ex }, x.m[0], near.map((p) => p.m[0]));
  if (kind === 'find') return choice({ id: `kg:${x.c}`, skill: 'kanji', ref, title: `Which kanji means "${x.m[0]}"?`, bigOptions: true, explain: ex }, x.c, near.map((p) => p.c));
  if (kind === 'write') return { id: `kt:${x.c}`, skill: 'writing', ref, type: 'write', title: `Write the kanji for "${x.m[0]}"`, glyphs: [{ c: x.c, d: x.d, n: x.n }], answer: x.c, explain: ex };
  const w = x.w.find((q) => q[0] !== q[1] && hasKanji(q[0]) && [...q[1]].length > 1);
  if (kind === 'reading' && w) return readingQ(w[0], w[1], w[2], ref, pool.flatMap((p) => p.w));
  if (kind === 'fill' && x.x && x.x.j.includes(x.c)) return choice({ id: `kx:${x.c}`, skill: 'kanji', ref, title: 'Which kanji fills the blank?', jp: x.x.j.replaceAll(x.c, '□'), hint: x.x.e, bigOptions: true, explain: `${x.x.j} ${ex}` }, x.c, near.map((p) => p.c));
  return kanjiQ(x, pool, 'meaning');
}
export function kanjiQuiz(items, pool, n = 10) {
  const kinds = ['meaning', 'reading', 'find', 'fill', 'write'], o = [];
  let i = 0, guard = 0;
  while (o.length < n && items.length && guard++ < 6) for (const x of shuffle(items)) { if (o.length >= n) break; const q = kanjiQ(x, pool, kinds[i++ % kinds.length]); if (!o.some((y) => y.id === q.id)) o.push(q); }
  return o;
}

/* ---------- grammar ---------- */
export function clozeQ(g) {
  return choice({ id: `gc:${g.id}`, skill: 'grammar', ref: g.id, title: 'Which form fits the blank?', jp: g.q[0], hint: g.pos.e, explain: `${g.pos.j} ${g.p}: ${g.m}. ${g.u}` }, g.q[1], g.q[2]);
}
export function correctQ(g) {
  return choice({ id: `ge:${g.id}`, skill: 'grammar', ref: g.id, title: g.bad[3] ? `Which sentence is correct? (Situation: ${g.bad[3]})` : 'Which sentence is correct?', explain: g.bad[2] }, g.bad[1], [g.bad[0]]);
}
export function arrangeQ(s, ref, id) {
  // join particles to the word before them so that only sensible orders are possible
  const parts = [];
  for (const t of s.t) {
    if (t.length === 1) { if ('「」'.includes(t[0])) return null; if (parts.length) parts[parts.length - 1] += t[0]; continue; }
    const glue = parts.length && !hasKanji(t[0]) && [...t[0]].length <= 3 && !/[、。]$/.test(parts[parts.length - 1]);
    if (glue) parts[parts.length - 1] += t[0]; else parts.push(t[0]);
  }
  const P = parts.map((p) => p.replace(/[。？]$/, ''));
  if (P.length < 3 || P.length > 7 || uniq(P).length !== P.length) return null;
  return { id: `ga:${id}`, skill: 'grammar', ref, type: 'arrange', title: 'Put the words in order', hint: s.e, pieces: shuffle(P), answer: P, explain: s.j };
}
export function grammarQuiz(items, n = 8) {
  const all = shuffle(items).flatMap((g) => [clozeQ(g), correctQ(g), arrangeQ(g.pos, g.id, g.id + 'p'), arrangeQ(g.past, g.id, g.id + 'a'), transQ(g, items)].filter(Boolean));
  const o = []; const by = {};
  all.forEach((q) => (by[q.id.slice(0, 2)] ||= []).push(q));
  while (o.length < n && Object.values(by).some((l) => l.length)) for (const k of Object.keys(by)) { const q = by[k].shift(); if (q && o.length < n) o.push(q); }
  return o;
}
export function transQ(g, pool) {
  const w = [g.neg.e, g.past.e, ...shuffle(pool.filter((p) => p.id !== g.id)).map((p) => p.pos.e)];
  return choice({ id: `gt:${g.id}`, skill: 'grammar', ref: g.id, title: 'What does this sentence mean?', jp: g.pos.j, audio: { t: g.pos.j }, audioOptional: true, explain: `${g.p}: ${g.m}.` }, g.pos.e, w);
}

/* ---------- passages and listening ---------- */
export function passageQs(p, kind) {
  return p.q.map((q, i) => ({ id: `${kind[0]}p:${p.id}:${i}`, skill: kind, ref: p.id, type: 'choice', title: q.q.j, titleEn: q.q.e, options: shuffle(q.o.map((o) => o.j)), en: Object.fromEntries(q.o.map((o) => [o.j, o.e])), answer: q.o[0].j, explain: `${q.o[0].j} = ${q.o[0].e}`, ...(kind === 'reading' ? { text: { t: p.t, s: p.s.map((x) => ({ j: x.j })) } } : { lines: p.s.map((x) => ({ j: x.j, v: x.v })) }) }));
}
export function quickQ(q) {
  return { id: `lq:${q.id}`, skill: 'listening', type: 'choice', title: 'Listen, then choose the best reply', audio: { t: q.p.j }, options: shuffle(q.o.map((o) => o.j)), en: Object.fromEntries([...q.o, q.p].map((o) => [o.j, o.e])), answer: q.o[0].j, explain: `"${q.p.j}" (${q.p.e}) → ${q.o[0].j} (${q.o[0].e})` };
}
export function dictationQ(s, pool, id) {
  return choice({ id: `ld:${id}`, skill: 'listening', title: 'Listen. What does the sentence mean?', audio: { t: s.j }, explain: `${s.j} = ${s.e}` }, s.e, shuffle(pool.filter((p) => p.j !== s.j)).map((p) => p.e));
}

/* ---------- mixed ---------- */
export function mixed(parts, n) { const o = []; let i = 0; const L = parts.map((p) => [...p]); while (o.length < n && L.some((p) => p.length)) { const q = L[i++ % L.length].shift(); if (q && !o.some((x) => x.id === q.id)) o.push(q); } return o; }

export function isRight(q, a) {
  if (q.type === 'choice') return a === q.answer;
  if (q.type === 'arrange') return a.join('') === q.answer.join('');
  if (q.type === 'match') return a === true;
  if (q.type === 'write') return a >= 60;
  const nz = (s) => toHira(String(s).trim().toLowerCase().replace(/\s|'/g, '')).replace(/ō/g, 'ou').replace(/ū/g, 'uu').replace(/でぃ/g, 'ぢ');
  return q.accept.some((x) => nz(x) === nz(a)) || q.accept.some((x) => nz(romaji(x)) === nz(romaji(a)));
}
