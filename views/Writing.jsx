'use client';
import { useMemo, useState } from 'react';
import { entries, get, useStore } from '@/lib/store';
import { useData } from '@/lib/data';
import { Data, Head, Tabs } from '@/components/ui';
import { WriteBox } from '@/components/Stroke';

export default function Writing() {
  useStore();
  const [s, setS] = useState('hiragana'), kan = s[0] === 'n', q = useData(kan ? `kanji-${s}` : 'kana');
  const w = entries('writing'), good = w.filter(([, x]) => x.best >= 80).length;
  return (<div><Head title="Writing practice">Watch the strokes, trace them, then write from memory. Practise as often as you like. {w.length > 0 && `You have practised ${w.length} and scored 80 or more on ${good}.`}</Head>
    <div className="mb-6"><Tabs label="Characters" value={s} onChange={setS} items={[['hiragana', 'Hiragana'], ['katakana', 'Katakana'], ...[5, 4, 3, 2, 1].map((l) => [`n${l}`, `N${l} kanji`])]} /></div>
    <Data q={q}>{([d]) => <Body key={s} s={s} L={kan ? d.map((k) => ({ c: k.c, id: `k:${k.c}`, label: k.m[0], g: [{ c: k.c, d: k.d, n: k.n }] })) : d[s].filter((k) => k.g !== 'yoon' && k.g !== 'foreign').map((k) => ({ c: k.c, id: `${s}:${k.c}`, label: k.r, g: [{ c: k.c, d: k.d[0], n: k.n[0] }] }))} />}</Data></div>);
}
function Body({ L }) {
  const [page, setPage] = useState(0), [i, setI] = useState(0), P = L.slice(page * 24, page * 24 + 24), x = P[Math.min(i, P.length - 1)], g = useMemo(() => x.g, [x.id]); // eslint-disable-line
  const pages = Math.ceil(L.length / 24);
  return (<div>{pages > 1 && <label className="flex items-center gap-3 mb-4"><span className="text-soft">Set</span><select className="field !w-auto" value={page} onChange={(e) => { setPage(+e.target.value); setI(0); }}>{Array.from({ length: pages }, (_, j) => <option key={j} value={j}>{j * 24 + 1} to {Math.min(L.length, j * 24 + 24)}</option>)}</select></label>}
    <div className="grid grid-cols-6 sm:grid-cols-8 lg:grid-cols-12 gap-2 mb-8">{P.map((y, j) => { const b = get('writing', y.id)?.best; return (<button key={y.id} className={`card py-1 font-hand text-2xl sm:text-3xl ${j === i ? '!bg-ink text-paper' : ''} ${b >= 80 ? '!border-ok' : ''}`} aria-pressed={j === i} aria-label={`${y.c}, ${y.label}${b ? `, best ${b}` : ''}`} onClick={() => setI(j)}>{y.c}</button>); })}</div>
    <h2 className="h2 mb-4"><span lang="ja" className="font-hand text-3xl">{x.c}</span> {x.label}{get('writing', x.id) && <span className="text-soft text-base font-normal">, best score {get('writing', x.id).best}</span>}</h2>
    <WriteBox glyphs={g} id={x.id} /><div className="mt-6 text-center"><button className="btn" onClick={() => { if (i + 1 < P.length) setI(i + 1); else if (page + 1 < pages) { setPage(page + 1); setI(0); } else { setPage(0); setI(0); } }}>Next character</button></div></div>);
}
