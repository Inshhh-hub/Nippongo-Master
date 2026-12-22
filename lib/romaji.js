const H = 'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをんがぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽゔぁぃぅぇぉゃゅょゎ';
const R = 'a i u e o ka ki ku ke ko sa shi su se so ta chi tsu te to na ni nu ne no ha hi fu he ho ma mi mu me mo ya yu yo ra ri ru re ro wa o n ga gi gu ge go za ji zu ze zo da ji zu de do ba bi bu be bo pa pi pu pe po vu a i u e o ya yu yo wa'.split(' ');
const M = {};
[...H].forEach((c, i) => (M[c] = R[i]));
'き ky ぎ gy し sh じ j ち ch ぢ j に ny ひ hy び by ぴ py み my り ry'.split(' ').forEach((k, i, a) => {
  if (i % 2 === 0) [...'ゃゅょ'].forEach((y, j) => (M[k + y] = a[i + 1] + 'auo'[j]));
});
Object.assign(M, { ふぁ: 'fa', ふぃ: 'fi', ふぇ: 'fe', ふぉ: 'fo', てぃ: 'ti', でぃ: 'di', でゅ: 'dyu', とぅ: 'tu', うぃ: 'wi', うぇ: 'we', うぉ: 'wo', しぇ: 'she', じぇ: 'je', ちぇ: 'che', ゔぁ: 'va', ゔぃ: 'vi', ゔぇ: 've', ゔぉ: 'vo' });

export const toHira = (s) => [...s].map((c) => (c >= 'ァ' && c <= 'ヶ' ? String.fromCharCode(c.charCodeAt(0) - 96) : c)).join('');
export const toKata = (s) => [...s].map((c) => (c >= 'ぁ' && c <= 'ゖ' ? String.fromCharCode(c.charCodeAt(0) + 96) : c)).join('');
export const hasKanji = (s) => /[\u4e00-\u9faf々〆]/.test(s);

export function romaji(src) {
  const s = toHira(src);
  let out = '', i = 0, dbl = false;
  while (i < s.length) {
    const c = s[i];
    if (c === 'っ') { dbl = true; i++; continue; }
    if (c === 'ー') { out += out.slice(-1); i++; continue; }
    if (c === 'ん' && 'あいうえおやゆよ'.includes(s[i + 1] || '#')) { out += "n'"; i++; continue; }
    let r = M[s.slice(i, i + 2)];
    if (r && s[i + 1]) i += 2; else { r = M[c] ?? c; i += 1; }
    if (dbl) { r = (r.startsWith('ch') ? 't' : r[0]) + r; dbl = false; }
    out += r;
  }
  return out;
}

const PUNCT = { '。': '.', '、': ',', '？': '?', '！': '!', '「': '"', '」': '"', '・': ' ', '…': '...' };
// tokens: [surface, reading, gloss, romajiOverride?]
export function sentenceRomaji(tokens) {
  let o = '';
  for (const t of tokens) {
    if (t.length === 1) { const p = PUNCT[t[0]] ?? t[0]; o = p === '"' && t[0] === '「' ? o + ' "' : o.trimEnd() + p; continue; }
    const r = t[3] || romaji(t[1]);
    o += (o && !o.endsWith(' "') ? ' ' : '') + r;
  }
  o = o.trim();
  return o.charAt(0).toUpperCase() + o.slice(1);
}
export const sentenceKana = (tokens) => tokens.map((t) => t[1] || t[0]).join('');

// romaji -> kana for typing practice and typed answers
const REV = {};
Object.entries(M).forEach(([k, v]) => { if (!'ぁぃぅぇぉゃゅょゎぢづを'.includes(k) && !(v in REV)) REV[v] = k; });
Object.assign(REV, { wo: 'を', si: 'し', ti: 'ち', tu: 'つ', hu: 'ふ', zi: 'じ', di: 'ぢ', du: 'づ', nn: 'ん', "n'": 'ん', xtu: 'っ', sya: 'しゃ', syu: 'しゅ', syo: 'しょ', tya: 'ちゃ', tyu: 'ちゅ', tyo: 'ちょ', zya: 'じゃ', zyu: 'じゅ', zyo: 'じょ', jya: 'じゃ', jyu: 'じゅ', jyo: 'じょ', '-': 'ー', thi: 'てぃ', dhi: 'でぃ' });
// Extra spellings that only make sense in katakana words
const KATA = { ti: 'てぃ', di: 'でぃ', tu: 'とぅ' };
// final: the learner has finished typing, so a lone n becomes ん
export function toKana(input, final = false, kata = false) {
  const s = input.toLowerCase();
  let o = '', i = 0;
  while (i < s.length) {
    const c = s[i], n = s[i + 1];
    if (c === n && /[bcdfghjklmpqrstvwxyz]/.test(c)) { o += 'っ'; i++; continue; }
    if (c === 't' && n === 'c' && s[i + 2] === 'h') { o += 'っ'; i++; continue; }
    if (c === 'n' && n === 'n') { o += 'ん'; i += s[i + 2] && !/[aiueoy]/.test(s[i + 2]) ? 2 : 1; continue; } // konna -> こんな
    if (c === 'n' && !n && final && o.endsWith('ん')) { i++; continue; } // honn -> ほん
    if (kata && KATA[s.slice(i, i + 2)]) { o += KATA[s.slice(i, i + 2)]; i += 2; continue; }
    let hit = null;
    for (const L of [3, 2, 1]) { const p = s.slice(i, i + L); if (p.length === L && REV[p] && !(p === 'n')) { hit = p; break; } }
    if (hit) { o += REV[hit]; i += hit.length; continue; }
    if (c === 'n' && (n ? !/[aiueoy]/.test(n) : final)) { o += 'ん'; i++; continue; }
    o += c; i++;
  }
  return o;
}
