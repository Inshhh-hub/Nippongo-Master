'use client';
import { useEffect, useRef, useState } from 'react';
import { say, stop } from '@/lib/audio';
import { get, set as put, useStore } from '@/lib/store';
import { flag } from '@/lib/progress';

export const Loading = ({ what = '' }) => <p className="py-10 text-soft" role="status">Loading{what ? ` ${what}` : ''}…</p>;
export function LoadError({ error, retry }) {
  return (<div className="card p-6 my-6" role="alert"><p className="font-bold">This part didn’t load.</p><p className="text-soft">{error.message}. Check your connection and try again.</p><button className="btn2 mt-4" onClick={retry}>Try again</button></div>);
}
// <Data q={useData('kana')}>{([kana]) => ...}</Data>
export function Data({ q, children }) { if (q.error) return <LoadError {...q} />; if (!q.data) return <Loading />; return children(q.data); }

export const Speaker = () => (<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.500V5.500L7.500 9.500zM15.500 9a4.200 4.200 0 0 1 0 6M18.300 6.500a8 8 0 0 1 0 11" /></svg>);
export function Say({ text, reading, kana, voice, label, slow, className = '' }) {
  const [on, setOn] = useState(false);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const go = async (e) => { e.stopPropagation(); e.preventDefault(); setOn(true); await say(text, { reading, kana, voice, rate: slow ? 0.65 : 1 }); if (alive.current) setOn(false); };
  return (<button type="button" onClick={go} className={`${label ? 'btn2' : 'inline-grid place-items-center size-11 rounded-full border border-line bg-card shrink-0'} ${on ? 'text-red' : ''} ${className}`} aria-label={label ? undefined : `Play ${text}${slow ? ' slowly' : ''}`}><Speaker />{label}</button>);
}
export function Bar({ value, max = 100, label, tone = 'bg-red' }) {
  const p = max ? Math.max(0, Math.min(100, Math.round((100 * value) / max))) : 0;
  return (<div className="h-2.5 rounded-full bg-mist overflow-hidden" role="progressbar" aria-label={label} aria-valuenow={p} aria-valuemin={0} aria-valuemax={100}><div className={`h-full rounded-full ${tone} transition-[width] duration-700`} style={{ width: `${p}%` }} /></div>);
}
export function Tabs({ value, onChange, items, label }) {
  return (<div className="flex flex-wrap gap-2" role="group" aria-label={label}>{items.map(([k, t]) => <button key={k} type="button" className="btn2" aria-pressed={value === k} onClick={() => onChange(k)}>{t}</button>)}</div>);
}
export function Head({ title, children, right }) {
  return (<header className="mb-6 flex flex-wrap items-end justify-between gap-4"><div className="max-w-2xl"><h1 className="h1">{title}</h1>{children && <p className="mt-2 text-soft">{children}</p>}</div>{right}</header>);
}
export function Bookmark({ id, title, href }) {
  useStore();
  const on = !!get('bookmark', id);
  return (<button type="button" className="btn2" aria-pressed={on} onClick={() => put('bookmark', id, on ? null : { title, href, at: Date.now() })}><svg width="16" height="16" viewBox="0 0 24 24" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="M6 3.500h12V21l-6-4.500L6 21z" /></svg>{on ? 'Bookmarked' : 'Bookmark'}</button>);
}
export function Revise({ id }) {
  const s = useStore(); void s;
  const on = !!get('srs', id)?.flag;
  return (<button type="button" className="btn2" aria-pressed={on} onClick={() => flag(id)}>{on ? 'In today’s revision' : 'Need to revise'}</button>);
}
export function useLeave(fn) { useEffect(() => () => { stop(); fn?.(); }, []); } // eslint-disable-line
export function download(name, text, type = 'text/plain') {
  const u = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  const a = document.createElement('a'); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000);
}
export function Level({ value, onChange, all }) {
  return <Tabs label="JLPT level" value={value} onChange={onChange} items={[...(all ? [[0, 'All levels']] : []), ...[5, 4, 3, 2, 1].map((l) => [l, `N${l}`])]} />;
}
export function More({ items, render, step = 40, className }) {
  const [n, setN] = useState(step);
  useEffect(() => setN(step), [items, step]);
  return (<><div className={className}>{items.slice(0, n).map(render)}</div>{items.length > n && <div className="mt-6 text-center"><button className="btn2" onClick={() => setN(n + step)}>Show more ({(items.length - n).toLocaleString()} left)</button></div>}</>);
}
