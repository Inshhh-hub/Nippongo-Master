'use client';
import { useSyncExternalStore } from 'react';
import { supabase } from './supabase';

/* Every piece of progress is one record: collection + key -> { v: value, t: updated-at ms }.
   Records live in localStorage and, when signed in, are mirrored to the user_records table.
   v === null means deleted (kept so the deletion also reaches other devices). */
const LS = 'nippongo-master:v1';
let db = {}, version = 0, ready = false, owner = null;
let dirty = new Set();
let sync = { state: 'local', error: null, user: null };
const subs = new Set();
const emit = () => { version++; subs.forEach((f) => f()); };
let saveTimer, pushTimer, pushing = false;

function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(writeNow, 150);
}
function writeNow() {
  clearTimeout(saveTimer);
  if (!ready) return;
  try { localStorage.setItem(LS, JSON.stringify({ db, owner, dirty: [...dirty] })); }
  catch { if (sync.state === 'local') setSync({ error: 'This browser is not allowing the app to save. Progress will be lost when you close the tab.' }); }
}
function setSync(p) { sync = { ...sync, ...p }; emit(); }

export function initStore() {
  if (ready || typeof window === 'undefined') return;
  try { const s = JSON.parse(localStorage.getItem(LS) || 'null'); if (s?.db) { db = s.db; owner = s.owner || null; dirty = new Set(s.dirty || []); } } catch { /* start fresh */ }
  ready = true;
  window.addEventListener('pagehide', writeNow);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { writeNow(); push(); } });
  window.addEventListener('online', push);
  // another tab changed the data
  window.addEventListener('storage', (e) => {
    if (e.key !== LS || !e.newValue) return;
    try {
      const s = JSON.parse(e.newValue);
      if ((s.owner || null) !== owner) { db = s.db; owner = s.owner || null; dirty = new Set(s.dirty || []); }
      else mergeAll(s.db);
      emit();
    } catch { /* ignore */ }
  });
  if (supabase) {
    supabase.auth.onAuthStateChange((_e, session) => { setTimeout(() => onUser(session?.user ?? null), 0); });
  }
  emit();
}
function mergeAll(other) {
  for (const c in other) for (const k in other[c]) { const a = db[c]?.[k], b = other[c][k]; if (!a || b.t > a.t) (db[c] ||= {})[k] = b; }
}

export const get = (c, k) => db[c]?.[k]?.v ?? undefined;
export function entries(c) { return Object.entries(db[c] || {}).filter(([, r]) => r.v !== null).map(([k, r]) => [k, r.v]); }
export function set(c, k, v) {
  (db[c] ||= {})[k] = { v, t: Date.now() };
  if (owner) { dirty.add(c + '\u0000' + k); clearTimeout(pushTimer); pushTimer = setTimeout(push, 1500); }
  persist(); emit();
}
export const del = (c, k) => set(c, k, null);
export const update = (c, k, fn) => set(c, k, fn(get(c, k)));

const snap = () => version;
export function useStore() { useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), snap, () => 0); return { ready, sync }; }

/* ---------- Supabase sync ---------- */
async function onUser(user) {
  if (!user) { if (sync.user) setSync({ user: null, state: 'local', error: null }); return; }
  if (sync.user?.id === user.id && sync.state === 'synced') return;
  // never mix two accounts' progress on one device
  if (owner && owner !== user.id) { db = {}; dirty = new Set(); }
  const guest = !owner;
  owner = user.id;
  if (guest) for (const c in db) for (const k in db[c]) dirty.add(c + '\u0000' + k);
  setSync({ user: { id: user.id, email: user.email }, state: 'syncing', error: null });
  await pull();
  await push();
}
async function pull() {
  const me = owner;
  try {
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase.from('user_records').select('collection,key,value,updated_ms').eq('user_id', me).order('collection').order('key').range(from, from + 999);
      if (error) throw error;
      if (owner !== me) return;
      for (const r of data) {
        const a = db[r.collection]?.[r.key];
        if (!a || Number(r.updated_ms) > a.t) { (db[r.collection] ||= {})[r.key] = { v: r.value, t: Number(r.updated_ms) }; dirty.delete(r.collection + '\u0000' + r.key); }
        else if (Number(r.updated_ms) === a.t) dirty.delete(r.collection + '\u0000' + r.key);
      }
      if (data.length < 1000) break;
    }
    persist(); setSync({ state: 'synced', error: null });
  } catch (e) { setSync({ state: 'error', error: e.message || 'Could not load your saved progress.' }); }
}
export async function push() {
  if (!supabase || !owner || !sync.user || pushing || !dirty.size) return;
  pushing = true;
  const me = owner;
  try {
    while (dirty.size && owner === me) {
      const keys = [...dirty].slice(0, 400);
      const rows = keys.map((x) => { const [collection, key] = x.split('\u0000'); const r = db[collection]?.[key]; return r && { user_id: me, collection, key, value: r.v, updated_ms: r.t }; }).filter(Boolean);
      const { error } = await supabase.from('user_records').upsert(rows, { onConflict: 'user_id,collection,key' });
      if (error) throw error;
      if (owner !== me) break;
      for (const r of rows) { if (db[r.collection]?.[r.key]?.t === r.updated_ms) dirty.delete(r.collection + '\u0000' + r.key); }
      persist();
    }
    if (owner === me && sync.state !== 'synced') setSync({ state: 'synced', error: null });
  } catch (e) { if (owner === me) setSync({ state: 'error', error: e.message || 'Could not save to your account. It will retry.' }); clearTimeout(pushTimer); pushTimer = setTimeout(push, 20000); }
  finally { pushing = false; }
}
export async function signOut() {
  await push();
  if (dirty.size) throw new Error('Some progress has not been saved to your account yet. Check your connection and try again.');
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
  db = {}; owner = null; dirty = new Set(); writeNow();
  setSync({ user: null, state: 'local', error: null });
}
export function resetAll() { for (const c in db) for (const k in db[c]) if (db[c][k].v !== null) set(c, k, null); }
export function exportAll() { return JSON.stringify({ app: 'nippongo-master', exported: new Date().toISOString(), db }, null, 1); }
export function importAll(text) {
  const o = JSON.parse(text);
  if (o?.app !== 'nippongo-master' || typeof o.db !== 'object') throw new Error('That file is not a NIPPONGO MASTER backup.');
  for (const c in o.db) for (const k in o.db[c]) { const r = o.db[c][k]; if (r && typeof r.t === 'number' && (!db[c]?.[k] || db[c][k].t < r.t)) { (db[c] ||= {})[k] = { v: r.v, t: r.t }; if (owner) dirty.add(c + '\u0000' + k); } }
  persist(); push(); emit();
}
