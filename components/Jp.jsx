'use client';
import { useState } from 'react';
import { get, set, useStore } from '@/lib/store';
import { hasKanji, romaji, sentenceKana, sentenceRomaji } from '@/lib/romaji';
import { Say } from './ui';

// furigana only over the kanji part of a word
export function Ruby({ s, r }) {
  if (!r || !hasKanji(s) || s === r) return s;
  let a = 0, b = 0;
  while (a < s.length && s[a] === r[a] && !hasKanji(s[a])) a++;
  while (b < s.length - a && b < r.length - a - 1 && s[s.length - 1 - b] === r[r.length - 1 - b] && !hasKanji(s[s.length - 1 - b])) b++;
  return <>{s.slice(0, a)}<ruby>{s.slice(a, s.length - b)}<rt>{r.slice(a, r.length - b)}</rt></ruby>{s.slice(s.length - b)}</>;
}
export const MODES = [['full', 'Full learning'], ['jp', 'Japanese only'], ['kana', '+ Hiragana'], ['romaji', '+ Romaji'], ['en', '+ English']];
export const mode = () => get('settings', 'display') || 'full';
export function DisplayToggle() {
  useStore();
  return (<label className="flex items-center gap-2 text-sm"><span className="text-soft whitespace-nowrap">Show Japanese as</span><select className="field !w-auto !min-h-11 !py-1" value={mode()} onChange={(e) => set('settings', 'display', e.target.value)}>{MODES.map(([k, t]) => <option key={k} value={k}>{k === 'full' ? 'Full learning mode' : k === 'jp' ? 'Japanese only' : `Japanese ${t}`}</option>)}</select></label>);
}
export function Breakdown({ t }) {
  return (<dl className="mt-3 flex flex-wrap gap-2">{t.filter((x) => x.length > 1).map((x, i) => (<div key={i} className="rounded-xl bg-mist px-3 py-2 max-w-60"><dt className="font-bold leading-snug"><span lang="ja">{x[0]}</span> <span className="font-normal text-soft text-sm">{hasKanji(x[0]) ? `${x[1]} · ` : ''}{x[3] || romaji(x[1])}</span></dt><dd className="text-sm leading-snug">{x[2] || 'name'}</dd></div>))}</dl>);
}
/* One sentence with audio, reading, romaji, English and word breakdown.
   force: ignore the display setting; hide: hide translation (for example until the reader finishes) */
export function Sentence({ s, big, force, hideEn, hideRomaji, voice, breakdown = true, audio = true }) {
  useStore();
  const [open, setOpen] = useState(false);
  const m = force || mode();
  const kana = m === 'full' || m === 'kana', ro = (m === 'full' || m === 'romaji') && !hideRomaji, en = (m === 'full' || m === 'en') && !hideEn;
  return (
    <div>
      <div className="flex items-start gap-3">
        {audio && <Say text={s.j} voice={voice} />}
        <div className="min-w-0 pt-1">
          <p lang="ja" className={`${big ? 'text-2xl' : 'text-xl'} leading-[1.9]`}>{s.t.map((x, i) => <span key={i}>{kana ? <Ruby s={x[0]} r={x[1]} /> : x[0]}</span>)}</p>
          {m === 'kana' && s.t.some((x) => hasKanji(x[0])) && <p lang="ja" className="text-soft">{sentenceKana(s.t)}</p>}
          {ro && <p className="text-soft">{sentenceRomaji(s.t)}</p>}
          {en && s.e && <p>{s.e}</p>}
          {breakdown && !hideEn && <button type="button" className="mt-1 min-h-8 text-sm font-bold text-red underline underline-offset-4" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Hide word by word' : 'Word by word'}</button>}
          {open && breakdown && !hideEn && <Breakdown t={s.t} />}
        </div>
      </div>
    </div>
  );
}
