'use client';
import { load, upTo } from './data';

const chunk = (a, n) => { const o = []; for (let i = 0; i < a.length; i += n) o.push(a.slice(i, i + n)); return o; };
// split a into n nearly equal consecutive parts
const spread = (a, n) => Array.from({ length: n }, (_, i) => a.slice(Math.round((i * a.length) / n), Math.round(((i + 1) * a.length) / n)));

export const RULES = {
  hiragana: [
    { h: 'Small っ', t: 'A small っ is a short silent beat. Pause, then say the next consonant strongly. In romaji the consonant is doubled.', ex: [['きって', 'kitte', 'stamp'], ['がっこう', 'gakkou', 'school'], ['ざっし', 'zasshi', 'magazine']] },
    { h: 'Long vowels', t: 'Hold the vowel for two beats. A long "a", "i" or "u" repeats the vowel. A long "e" is usually written with い, and a long "o" with う.', ex: [['おかあさん', 'okaasan', 'mother'], ['せんせい', 'sensei', 'teacher'], ['おとうさん', 'otousan', 'father'], ['おおきい', 'ookii', 'big']] },
    { h: 'は, へ and を as particles', t: 'As particles, は is said "wa", へ is said "e" and を is said "o". Inside words, は and へ keep their normal sounds.', ex: [['わたしは', 'watashi wa', 'as for me'], ['がっこうへ', 'gakkou e', 'to school'], ['みずを', 'mizu o', 'water (object)']] },
    { h: 'ん', t: 'ん is a full beat of its own. Before p, b and m it sounds closer to "m". In romaji, n\' shows that ん is separate from the next vowel.', ex: [['しんぶん', 'shinbun', 'newspaper'], ['きんようび', "kin'youbi", 'Friday']] },
  ],
  katakana: [
    { h: 'Long vowel mark ー', t: 'In katakana, ー makes the vowel before it twice as long.', ex: [['コーヒー', 'koohii', 'coffee'], ['ケーキ', 'keeki', 'cake'], ['タクシー', 'takushii', 'taxi']] },
    { h: 'Small ッ', t: 'Works like small っ: a short pause before a strong consonant.', ex: [['ベッド', 'beddo', 'bed'], ['チケット', 'chiketto', 'ticket'], ['コップ', 'koppu', 'cup']] },
    { h: 'Small ァ ィ ゥ ェ ォ', t: 'Small vowels make sounds that older Japanese did not have, such as "fa" or "ti".', ex: [['カフェ', 'kafe', 'café'], ['パーティー', 'paatii', 'party'], ['チェック', 'chekku', 'check']] },
    { h: 'How foreign words are spelled', t: 'Words are spelled by sound, not by letters. Extra vowels are added after most consonants (usually u, but o after t and d). L and R both become ラ-row sounds, V usually becomes a B sound, and "th" becomes サ- or ザ-row.', ex: [['ホテル', 'hoteru', 'hotel'], ['ミルク', 'miruku', 'milk'], ['サービス', 'saabisu', 'service'], ['バス', 'basu', 'bus']] },
  ],
};

function kanaLessons(set, items) {
  const S = set === 'hiragana' ? 'Hiragana' : 'Katakana', by = (g) => items.filter((x) => x.g === g), o = [];
  const basic = by('basic'), rows = [[0, 5], [5, 10], [10, 15], [15, 20], [20, 25], [25, 30], [30, 35], [35, 38], [38, 43], [43, 46]];
  const mk = (part, title, kana, rules) => o.push({ id: `${set}-${o.length + 1}`, unit: set, chapter: part, title, kana: kana.map((k) => k.c), rules, set });
  rows.forEach(([a, b]) => { const k = basic.slice(a, b); mk('Basic characters', k.map((x) => x.c).join(' '), k); });
  mk('Voiced sounds', `${S === 'Hiragana' ? 'が and ざ' : 'ガ and ザ'} rows (dakuten)`, by('dakuten').slice(0, 10));
  mk('Voiced sounds', `${S === 'Hiragana' ? 'だ and ば' : 'ダ and バ'} rows (dakuten)`, by('dakuten').slice(10));
  mk('Voiced sounds', `${S === 'Hiragana' ? 'ぱ' : 'パ'} row (handakuten)`, by('handakuten'));
  chunk(by('yoon'), 9).forEach((k, i) => mk('Combined sounds', `${k[0].c} to ${k[k.length - 1].c} (yōon)`, k));
  if (set === 'katakana') mk('Combined sounds', 'Sounds for foreign words', by('foreign'));
  mk('Reading rules', set === 'hiragana' ? 'Small っ, long vowels and particles' : 'Long mark ー, small letters and loanwords', [], true);
  return o;
}
const COUNT = { 5: 36, 4: 38, 3: 70, 2: 66, 1: 90 };

let memo = null;
export async function allLessons() {
  if (memo) return memo;
  const [kana, gr, ix, vx, li, rd] = await Promise.all(['kana', 'grammar', 'kanji-index', 'vocab-index', 'listening', 'reading'].map(load));
  const units = [
    { id: 'hiragana', title: 'Hiragana', level: 5, lessons: kanaLessons('hiragana', kana.hiragana) },
    { id: 'katakana', title: 'Katakana', level: 5, lessons: kanaLessons('katakana', kana.katakana) },
  ];
  for (const l of [5, 4, 3, 2, 1]) {
    const n = COUNT[l], G = gr.filter((x) => x.l === l), K = spread(ix.filter((x) => x[4] === l).map((x) => x[0]), n), V = spread(vx.filter((x) => x[3] === l).map((x) => x[4]), n);
    const clips = li.clips.filter((x) => x.l === l), reads = rd.filter((x) => x.l === l);
    const at = (arr, i, off) => { // place arr items evenly through n lessons
      const step = n / arr.length, j = Math.floor(i / step); return arr[j] && Math.floor(j * step + step * off) === i ? arr[j].id : null;
    };
    const gAt = (i) => G.filter((_, j) => Math.floor((j * n) / G.length) === i).map((g) => g.id);
    const lessons = Array.from({ length: n }, (_, i) => {
      const g = gAt(i), gp = G.find((x) => x.id === g[0]), listening = at(clips, i, 0.55), reading = at(reads, i, 0.85);
      return { id: `n${l}-${i + 1}`, unit: `n${l}`, level: l, chapter: `Chapter ${Math.floor(i / 6) + 1}`, kanji: K[i], vocab: V[i], grammar: g, listening, reading, title: gp ? gp.p : `${K[i].slice(0, 3).join('・')}: words and practice` };
    });
    units.push({ id: `n${l}`, title: `JLPT N${l}`, level: l, lessons });
  }
  memo = units;
  return units;
}
export async function course(target) { const u = await allLessons(); const L = upTo(target); return u.filter((x) => L.includes(x.level)); }
export async function lessonById(id) { const u = await allLessons(); for (const x of u) { const i = x.lessons.findIndex((l) => l.id === id); if (i >= 0) return { unit: x, lesson: x.lessons[i], next: x.lessons[i + 1] || null }; } return null; }
