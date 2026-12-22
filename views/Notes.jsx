'use client';
import Link from 'next/link';
import { useState } from 'react';
import { entries, get, set, useStore } from '@/lib/store';
import { load } from '@/lib/data';
import { tp } from '@/lib/progress';
import { romaji, sentenceRomaji } from '@/lib/romaji';
import { download, Head, Tabs } from '@/components/ui';

export default function Notes() {
  useStore();
  const [tab, setTab] = useState('notes');
  return (<div><Head title="Notes and bookmarks" /><div className="mb-8"><Tabs label="View" value={tab} onChange={setTab} items={[['notes', 'My notes'], ['marks', `Bookmarks (${entries('bookmark').length})`], ['sheets', 'Revision sheets']]} /></div>{tab === 'notes' ? <Mine /> : tab === 'marks' ? <Marks /> : <Sheets />}</div>);
}
function Mine() {
  const L = entries('note').sort((a, b) => b[1].at - a[1].at), [id, setId] = useState(null), [t, setT] = useState(''), [b, setB] = useState(''), [ask, setAsk] = useState(null), [gone, setGone] = useState(null);
  const open = (k, n) => { setId(k); setT(n?.t || ''); setB(n?.b || ''); setAsk(null); };
  const save = () => { set('note', id === 'new' ? String(Date.now()) : id, { t: t.trim() || 'Untitled note', b, at: Date.now() }); setId(null); };
  if (id) return (<form className="space-y-4 max-w-2xl" onSubmit={(e) => { e.preventDefault(); save(); }}><label className="block"><span className="font-bold">Title</span><input className="field mt-1" value={t} onChange={(e) => setT(e.target.value)} autoFocus /></label><label className="block"><span className="font-bold">Note</span><textarea className="field mt-1 min-h-64" value={b} onChange={(e) => setB(e.target.value)} /></label><div className="flex gap-3"><button className="btn" disabled={!t.trim() && !b.trim()}>Save note</button><button type="button" className="btn2" onClick={() => setId(null)}>Cancel</button></div></form>);
  return (<div><button className="btn mb-6" onClick={() => open('new')}>Write a note</button>{gone && <p className="mb-4" role="status">Note deleted. <button className="underline font-bold min-h-11" onClick={() => { set('note', gone[0], gone[1]); setGone(null); }}>Undo</button></p>}
    {L.length ? <ul className="grid gap-4 md:grid-cols-2">{L.map(([k, n]) => <li key={k} className="card p-5"><h2 className="h2 break-words">{n.t}</h2><p className="whitespace-pre-wrap break-words mt-2 max-h-60 overflow-y-auto">{n.b}</p><div className="mt-4 flex gap-2"><button className="btn2" onClick={() => open(k, n)}>Edit</button><button className="btn2" onClick={() => { setGone([k, n]); set('note', k, null); }}>Delete</button></div></li>)}</ul> : <p className="text-soft">Keep mnemonics, questions for your teacher or anything you want to remember.</p>}</div>);
}
function Marks() {
  const L = entries('bookmark').sort((a, b) => b[1].at - a[1].at), G = { lesson: 'Lessons', word: 'Words', kanji: 'Kanji', kana: 'Kana', grammar: 'Grammar', listening: 'Listening', reading: 'Reading' };
  if (!L.length) return <p className="text-soft">Nothing bookmarked yet. Use the Bookmark button on any lesson, word, kanji or grammar point.</p>;
  return <div className="space-y-8">{Object.entries(G).map(([k, t]) => { const M = L.filter(([id]) => id.startsWith(k + ':')); return M.length > 0 && (<section key={k}><h2 className="h2 mb-3">{t}</h2><ul className="card divide-y divide-line px-5">{M.map(([id, m]) => <li key={id} className="py-2 flex items-center justify-between gap-4"><Link className="underline underline-offset-4 decoration-line py-2" href={m.href}>{m.title}</Link><button className="btn2" aria-label={`Remove ${m.title}`} onClick={() => set('bookmark', id, null)}>Remove</button></li>)}</ul></section>); })}</div>;
}
function Sheets() {
  const [lv, setLv] = useState(get('settings', 'level') || 5), [what, setWhat] = useState('mine'), [sheet, setSheet] = useState(null), [msg, setMsg] = useState('');
  const build = async () => {
    setMsg('Preparing…');
    try {
      const mine = what === 'mine', lvls = mine ? [5, 4, 3, 2, 1] : [lv], known = new Set(entries('srs').map(([id]) => id)), o = [];
      if (mine || what === 'kana') { const K = await load('kana'); for (const s of ['hiragana', 'katakana']) { const L = K[s].filter((k) => !mine || known.has(`a:${s}:${k.c}`)); if (L.length) o.push({ h: s[0].toUpperCase() + s.slice(1), r: L.map((k) => [k.c, k.r, k.w ? `${k.w[0]} (${k.w[1]}) ${k.w[2]}` : '']) }); } }
      for (const l of lvls) {
        const need = (t) => (mine ? [...known].some((id) => tp(id) === t && (t === 'kanji' || +id[1] === l)) : what === t);
        if (need('kanji')) { const L = (await load(`kanji-n${l}`)).filter((k) => !mine || known.has(`k:${k.c}`)); if (L.length) o.push({ h: `N${l} kanji`, r: L.map((k) => [k.c, [...k.on, ...k.ku].join('、'), k.m.join(', ')]) }); }
        if (need('vocab')) { const L = (await load(`vocab-n${l}`)).filter((v) => !mine || known.has(v.id)); if (L.length) o.push({ h: `N${l} vocabulary`, r: L.map((v) => [v.w, `${v.k} / ${romaji(v.k)}`, v.m]) }); }
        if (need('grammar')) { const L = (await load('grammar')).filter((g) => g.l === l && (!mine || known.has(g.id))); if (L.length) o.push({ h: `N${l} grammar`, r: L.map((g) => [g.p, g.m, `${g.f}\n${g.pos.j}\n${sentenceRomaji(g.pos.t)}\n${g.pos.e}`]) }); }
      }
      setSheet(o); setMsg(o.length ? '' : 'You have not studied anything yet, so this sheet is empty. Choose a full list instead.');
    } catch { setMsg('The sheet could not be prepared. Check your connection and try again.'); }
  };
  const text = () => sheet.map((s) => `${s.h}\n${'='.repeat(30)}\n${s.r.map((r) => r.map((x) => x.replace(/\n/g, ' | ')).join('\t')).join('\n')}`).join('\n\n');
  return (<div><div className="noprint flex flex-wrap items-end gap-3 mb-6"><label><span className="text-sm text-soft">Include</span><select className="field mt-1" value={what} onChange={(e) => { setWhat(e.target.value); setSheet(null); }}><option value="mine">Everything I have studied</option><option value="kana">All kana</option><option value="kanji">All kanji of a level</option><option value="vocab">All words of a level</option><option value="grammar">All grammar of a level</option></select></label>{['kanji', 'vocab', 'grammar'].includes(what) && <label><span className="text-sm text-soft">Level</span><select className="field mt-1" value={lv} onChange={(e) => { setLv(+e.target.value); setSheet(null); }}>{[5, 4, 3, 2, 1].map((l) => <option key={l} value={l}>N{l}</option>)}</select></label>}<button className="btn" onClick={build}>Make the sheet</button>{sheet?.length > 0 && <><button className="btn2" onClick={() => window.print()}>Print or save as PDF</button><button className="btn2" onClick={() => download('nippongo-revision-sheet.txt', '\ufeff' + text())}>Download text</button></>}</div>
    {msg && <p role="status">{msg}</p>}
    {sheet?.map((s) => <section key={s.h} className="mb-8"><h2 className="h2 mb-2">{s.h}</h2><table className="w-full text-left text-sm sm:text-base"><tbody>{s.r.slice(0, 1500).map((r, i) => <tr key={i} className="border-t border-line align-top break-inside-avoid"><td lang="ja" className="py-1.5 pr-3 font-bold text-lg">{r[0]}</td><td className="py-1.5 pr-3">{r[1]}</td><td className="py-1.5 whitespace-pre-line">{r[2]}</td></tr>)}</tbody></table>{s.r.length > 1500 && <p className="mt-2 text-soft">Showing the first 1,500. The text download has all {s.r.length}.</p>}</section>)}</div>);
}
