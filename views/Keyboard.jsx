'use client';
import { useEffect, useRef, useState } from 'react';
import { get, set, useStore } from '@/lib/store';
import { load } from '@/lib/data';
import { logDay } from '@/lib/progress';
import { shuffle } from '@/lib/quiz';
import { romaji, sentenceKana, toKana, toKata } from '@/lib/romaji';
import { Head, Loading, Say, Tabs } from '@/components/ui';

const ROWS = ['あいうえお', 'かきくけこ', 'さしすせそ', 'たちつてと', 'なにぬねの', 'はひふへほ', 'まみむめも', 'や　ゆ　よ', 'らりるれろ', 'わをんーっ'];
const DAK = { か: 'が', き: 'ぎ', く: 'ぐ', け: 'げ', こ: 'ご', さ: 'ざ', し: 'じ', す: 'ず', せ: 'ぜ', そ: 'ぞ', た: 'だ', ち: 'ぢ', つ: 'づ', て: 'で', と: 'ど', は: 'ば', ひ: 'び', ふ: 'ぶ', へ: 'べ', ほ: 'ぼ' }, HAN = { は: 'ぱ', ひ: 'ぴ', ふ: 'ぷ', へ: 'ぺ', ほ: 'ぽ' }, SML = { や: 'ゃ', ゆ: 'ゅ', よ: 'ょ', つ: 'っ', あ: 'ぁ', い: 'ぃ', う: 'ぅ', え: 'ぇ', お: 'ぉ' };
export default function Keyboard() {
  useStore();
  const [mode, setMode] = useState('words'), [L, setL] = useState(null), [i, setI] = useState(0), [t, setT] = useState(''), [stat, setStat] = useState({ n: 0, c: 0, ms: 0 }), t0 = useRef(0), ref = useRef(null), comp = useRef(false);
  useEffect(() => { let on = true; setL(null); setI(0); setT(''); setStat({ n: 0, c: 0, ms: 0 }); (async () => {
    if (mode === 'kana') { const K = await load('kana'); return shuffle(K.hiragana.filter((k) => !/^[ぢづ]/.test(k.c))).slice(0, 40).map((k) => ({ show: k.c, kana: k.c, en: k.w?.[2] || '' })); }
    if (mode === 'kata') { const K = await load('kana'); return shuffle(K.katakana.filter((k) => k.w && !/[ァィゥェォヴ]/.test(k.w[0]))).slice(0, 40).map((k) => ({ show: k.w[0], kana: k.w[0], en: k.w[2], kata: true })); }
    if (mode === 'sent') { const G = await load('grammar'); return shuffle(G.filter((g) => g.l >= 4)).map((g) => ({ show: g.pos.j, kana: sentenceKana(g.pos.t).replace(/[、。？「」]/g, ''), en: g.pos.e })).filter((x) => !/[ァ-ヶ]/.test(x.kana)); }
    return shuffle((await load('vocab-n5')).filter((v) => /^[ぁ-ん]+$/.test(v.k) && !/[ぢづ]/.test(v.k))).slice(0, 60).map((v) => ({ show: v.w, kana: v.k, en: v.m }));
  })().then((x) => on && setL(x)).catch(() => on && setL([])); return () => { on = false; }; }, [mode]);
  const x = L?.[i];
  const step = (v) => {
    if (!t0.current && v) t0.current = Date.now();
    setT(v);
    if (x && (v === x.kana || (v.endsWith('n') && conv(v, true) === x.kana))) { const ms = Date.now() - t0.current; t0.current = 0; const s = { n: stat.n + 1, c: stat.c + x.kana.length, ms: stat.ms + ms }; setStat(s); logDay({ items: 1 }); const cpm = Math.round(s.c / (s.ms / 60000)); if (s.n >= 5 && cpm > (get('typing', mode)?.best || 0)) set('typing', mode, { best: cpm }); setTimeout(() => { setT(''); setI((k) => (k + 1) % L.length); }, 250); }
  };
  const conv = (s, fin) => { const k = toKana(s, fin, x?.kata); return x?.kata ? toKata(k) : k; };
  const key = (c) => step(t + (x?.kata ? toKata(c) : c));
  const mod = (m) => { const l = t.slice(-1), h = [...l].map((c) => (c >= 'ァ' && c <= 'ヶ' ? String.fromCharCode(c.charCodeAt(0) - 96) : c))[0]; const r = m[h] || Object.keys(m).find((k) => m[k] === h); if (r) step(t.slice(0, -1) + (x?.kata ? toKata(r) : r)); };
  const good = x ? [...x.kana].findIndex((c, k) => t[k] !== c) : 0, okLen = good < 0 ? x?.kana.length : good, wrong = t && x && !x.kana.startsWith(t.replace(/[a-z']+$/i, ''));
  return (<div><Head title="Keyboard practice">Type romaji and watch it turn into kana, the way a Japanese keyboard works.</Head>
    <div className="mb-6"><Tabs label="Practise" value={mode} onChange={setMode} items={[['kana', 'Single kana'], ['words', 'Words'], ['kata', 'Katakana words'], ['sent', 'Sentences']]} /></div>
    {!L ? <Loading /> : !x ? <p>The words didn’t load. Check your connection and choose a set again.</p> : <div className="grid gap-6 lg:grid-cols-2">
      <div className="card p-6"><div className="flex items-start gap-3"><Say text={x.show} reading={x.kana} kana={mode === 'kana'} /><div><p lang="ja" className="text-3xl font-bold leading-relaxed">{x.show}</p><p className="text-soft">{x.en}</p></div></div>
        <p lang="ja" className="mt-4 text-2xl break-all" aria-hidden="true">{[...x.kana].map((c, k) => <span key={k} className={k < okLen ? 'text-ok font-bold' : 'text-soft'}>{c}</span>)}</p>{wrong && <p className="text-soft text-sm">Hint: {romaji(x.kana)}</p>}
        <input ref={ref} className={`field text-2xl mt-4 ${wrong ? '!border-red' : ''}`} lang="ja" aria-label={`Type ${x.show}`} autoFocus autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} value={t} onCompositionStart={() => { comp.current = true; }} onCompositionEnd={(e) => { comp.current = false; step(e.currentTarget.value); }} onChange={(e) => { const v = e.target.value; step(comp.current || v.length < t.length ? v : conv(v)); }} />
        <div className="mt-4 flex flex-wrap gap-3 items-center"><button className="btn2" onClick={() => { setT(''); t0.current = 0; setI((i + 1) % L.length); ref.current?.focus(); }}>Skip</button><span className="text-soft">{stat.n} typed{stat.ms > 0 && `, ${Math.round(stat.c / (stat.ms / 60000))} kana per minute`}{get('typing', mode) && `, best ${get('typing', mode).best}`}</span></div>
        <p className="mt-5 text-sm text-soft">Small っ: double the consonant (kitte). ん: n, or n' before a vowel. を: wo. Long mark ー: the minus key.</p></div>
      <div className="card p-4"><h2 className="font-bold mb-3">On-screen kana keyboard</h2><div className="grid grid-cols-10 grid-flow-col grid-rows-5 gap-1.5" dir="rtl">{ROWS.map((r) => [...r].map((c, j) => c === '　' ? <span key={r + j} /> : <button key={c + j} lang="ja" className="rounded-lg bg-mist min-h-11 text-lg hover:bg-pink" onClick={() => key(c)}>{x.kata ? toKata(c) : c}</button>))}</div><div className="mt-3 flex flex-wrap gap-2"><button className="btn2" aria-label="Add or remove two dots" onClick={() => mod(DAK)}>゛</button><button className="btn2" aria-label="Add or remove circle" onClick={() => mod(HAN)}>゜</button><button className="btn2" onClick={() => mod(SML)}>Small</button><button className="btn2" onClick={() => step(t.slice(0, -1))}>Delete</button></div></div></div>}</div>);
}
