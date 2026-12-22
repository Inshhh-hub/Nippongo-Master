'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { NAV } from '@/lib/nav';
import { get, initStore, set, useStore } from '@/lib/store';
import { checkBadges, logDay } from '@/lib/progress';
import { hasDeviceVoice, onNoVoice, stop } from '@/lib/audio';

export default function Shell({ children }) {
  const { ready, sync } = useStore();
  const path = usePathname(), here = path === '/' ? 'home' : path.slice(1);
  const [open, setOpen] = useState(false), [toast, setToast] = useState(null);
  const last = useRef(Date.now()), menu = useRef(null);
  useEffect(() => { initStore(); hasDeviceVoice(); }, []);
  useEffect(() => { setOpen(false); stop(); window.scrollTo(0, 0); }, [path]);
  useEffect(() => { if (!open) return; const f = (e) => { if (e.key === 'Escape') { setOpen(false); menu.current?.focus(); } }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, [open]);
  useEffect(() => onNoVoice(() => setToast({ t: 'This device has no Japanese voice', d: 'This word has no bundled recording, so it needs your device’s Japanese voice. Add Japanese under text-to-speech in your phone or computer settings, then reload.' })), []);
  // study time: counts only while the page is visible and used in the last two minutes
  useEffect(() => {
    const touch = () => { last.current = Date.now(); };
    ['pointerdown', 'keydown', 'scroll'].forEach((e) => addEventListener(e, touch, { passive: true }));
    const t = setInterval(() => { if (get('settings', 'level') && !document.hidden && Date.now() - last.current < 120e3) logDay({ sec: 20 }); }, 20e3);
    return () => { clearInterval(t); ['pointerdown', 'keydown', 'scroll'].forEach((e) => removeEventListener(e, touch)); };
  }, []);
  useEffect(() => { if (!ready) return; const t = setInterval(() => { const b = checkBadges(); if (b.length) setToast({ badge: true, t: `Badge earned: ${b.join(', ')}`, d: 'See all your badges on the Progress page.' }); }, 3000); return () => clearInterval(t); }, [ready]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 9000); return () => clearTimeout(t); }, [toast]);
  // in-page reminder while the app is open
  useEffect(() => {
    const t = setInterval(() => {
      const r = get('settings', 'remind'); if (!r?.on || typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
      const d = new Date(), k = d.toDateString(), hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      if (hm === r.at && get('settings', 'reminded') !== k) { set('settings', 'reminded', k); try { new Notification('NIPPONGO MASTER', { body: 'Time for today’s Japanese.' }); } catch { /* Android needs a service worker; the calendar reminder covers it */ } }
    }, 20e3);
    return () => clearInterval(t);
  }, []);
  const theme = ready && (get('settings', 'theme') || (typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  useEffect(() => { if (ready) { theme === 'dark' ? (document.documentElement.dataset.theme = 'dark') : delete document.documentElement.dataset.theme; } }, [ready, theme]);
  const welcome = ready && !get('settings', 'level') && here === 'home';
  const item = (n) => (
    <li key={n.id}><Link href={n.id === 'home' ? '/' : `/${n.id}`} aria-current={here === n.id ? 'page' : undefined} onClick={() => setOpen(false)}
      className={`flex items-center gap-3 min-h-11 px-3 rounded-xl ${here === n.id ? 'bg-ink text-paper font-bold' : 'hover:bg-mist'}`}><span lang="ja" className="font-hand text-xl w-6 text-center" aria-hidden="true">{n.k}</span>{n.label}</Link></li>);
  return (
    <div className={welcome ? '' : 'lg:pl-64'}>
      {!welcome && <>
        <header className="noprint sticky top-0 z-30 flex items-center gap-2 bg-paper/95 backdrop-blur border-b border-line px-4 h-16 lg:hidden">
          <button ref={menu} className="btn2 !px-3" aria-expanded={open} aria-controls="nav" aria-label="Menu" onClick={() => setOpen(!open)}><svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d={open ? 'M5 5l14 14M19 5L5 19' : 'M3 6h18M3 12h18M3 18h18'} /></svg></button>
          <Brand /><div className="ml-auto"><Theme theme={theme} /></div>
        </header>
        {open && <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setOpen(false)} />}
        <nav id="nav" aria-label="Main" className={`noprint fixed z-40 inset-y-0 left-0 w-64 bg-card border-r border-line overflow-y-auto p-4 transition-[translate,visibility] duration-200 lg:translate-x-0 lg:visible ${open ? 'translate-x-0 visible' : '-translate-x-full invisible'}`}>
          <div className="flex items-center justify-between mb-4"><Brand /><span className="hidden lg:block"><Theme theme={theme} /></span></div>
          <ul className="space-y-0.5">{NAV.filter((n) => !n.extra).map(item)}</ul>
          <hr className="my-3 border-line" />
          <ul className="space-y-0.5">{NAV.filter((n) => n.extra).map(item)}</ul>
          <p className="mt-4 px-3 text-sm text-soft">{sync.user ? (sync.state === 'synced' ? 'Saved to your account' : sync.state === 'syncing' ? 'Saving…' : 'Not saved yet, will retry') : 'Saved in this browser'}</p>
        </nav></>}
      {sync.error && <div role="alert" className="noprint bg-pink px-4 py-3 text-sm">{sync.error}</div>}
      <main className={welcome ? '' : 'mx-auto max-w-6xl px-4 sm:px-8 py-8 pb-24'}>{ready ? children : <p className="p-10 text-soft">Loading…</p>}</main>
      {toast && <div role="status" className="noprint pop fixed z-50 bottom-4 inset-x-4 sm:left-auto sm:right-6 sm:w-96 rounded-2xl bg-ink text-paper p-4 shadow-xl"><div className="flex gap-3">{toast.badge && <span lang="ja" className="font-hand text-3xl leading-none" aria-hidden="true">祝</span>}<div className="grow"><b>{toast.t}</b><p className="text-sm">{toast.d}</p></div><button aria-label="Close message" className="size-11 -m-2 text-xl" onClick={() => setToast(null)}>×</button></div></div>}
    </div>
  );
}
export function Brand() { return (<Link href="/" className="flex items-center gap-2 font-bold leading-none whitespace-nowrap"><span className="grid place-items-center size-9 rounded-full bg-red text-onred font-hand text-xl" aria-hidden="true">日</span>NIPPONGO<br className="hidden lg:block" /> MASTER</Link>); }
export function Theme({ theme }) {
  return (<button className="btn2 !px-3" aria-label={theme === 'dark' ? 'Use light mode' : 'Use dark mode'} onClick={() => set('settings', 'theme', theme === 'dark' ? 'light' : 'dark')}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" aria-hidden="true">{theme === 'dark' ? <><circle cx="12" cy="12" r="4.500" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.500 1.500M17.500 17.500L19 19M19 5l-1.500 1.500M6.500 17.500L5 19" /></> : <path d="M20 14.500A8.500 8.500 0 0 1 9.500 4 8.500 8.500 0 1 0 20 14.500z" />}</svg></button>);
}
