'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { get, set, useStore } from '@/lib/store';
import { useData } from '@/lib/data';
import { stop, say } from '@/lib/audio';
import { logQuiz } from '@/lib/progress';
import { sentenceKana, toHira } from '@/lib/romaji';
import { Data, Head, Level, Tabs } from '@/components/ui';
import { DisplayToggle, Sentence } from '@/components/Jp';

const norm = (s) => toHira(s.normalize('NFKC').replace(/[\s、。，．,.？?！!「」『』・ー〜~]/g, ''));
// longest common subsequence: marks which characters of the target were heard
function diff(target, heard) {
  const a = [...target], b = [...heard], m = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) m[i][j] = a[i] === b[j] ? m[i + 1][j + 1] + 1 : Math.max(m[i + 1][j], m[i][j + 1]);
  const out = []; let i = 0, j = 0;
  while (i < a.length) { if (j < b.length && a[i] === b[j]) { out.push([a[i], true]); i++; j++; } else if (j < b.length && m[i][j + 1] >= m[i + 1][j]) j++; else { out.push([a[i], false]); i++; } }
  return { out, score: Math.round((200 * m[0][0]) / Math.max(1, a.length + b.length)) };
}
export function compareSpeech(s, heard) {
  // recognisers may return kanji or kana, so score against both and keep the better one
  const A = diff(norm(s.j), norm(heard)), B = diff(norm(sentenceKana(s.t)), norm(heard));
  return A.score >= B.score ? A : B;
}
const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
const REC = typeof window !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';

export function SpeakLine({ s, voice, hide }) {
  const [st, setSt] = useState('idle'), [r, setR] = useState(null), [url, setUrl] = useState(null), [err, setErr] = useState('');
  const rec = useRef(null), stream = useRef(null), sr = useRef(null), dead = useRef(false);
  useEffect(() => { dead.current = false; return () => { dead.current = true; try { sr.current?.abort(); } catch {} try { if (rec.current?.state !== 'inactive') rec.current?.stop(); } catch {} stream.current?.getTracks().forEach((t) => t.stop()); }; }, []);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  const micErr = (e) => setErr(e === 'NotAllowedError' || e === 'not-allowed' ? 'The microphone is blocked. Allow it for this site in your browser settings, then try again.' : e === 'NotFoundError' || e === 'audio-capture' ? 'No microphone was found on this device.' : e === 'no-speech' ? 'Nothing was heard. Move closer to the microphone and try again.' : e === 'network' ? 'Speech recognition needs an internet connection.' : 'Speech recognition isn’t available here. Use “Record my voice” and compare by ear.');
  const recognise = () => {
    stop(); setErr(''); setR(null);
    const x = new SR(); sr.current = x; x.lang = 'ja-JP'; x.interimResults = false; x.maxAlternatives = 5;
    let got = false;
    x.onresult = (e) => { got = true; const best = [...e.results[0]].map((a) => ({ t: a.transcript, ...compareSpeech(s, a.transcript) })).sort((a, b) => b.score - a.score)[0]; setR(best); save(best.score); };
    x.onerror = (e) => { got = true; if (e.error !== 'aborted' && !dead.current) micErr(e.error); };
    x.onend = () => { if (dead.current) return; setSt('idle'); if (!got) micErr('no-speech'); };
    try { x.start(); setSt('listening'); } catch { micErr('x'); }
  };
  const save = (score) => { const p = get('speak', s.j)?.best || 0; set('speak', s.j, { best: Math.max(p, score) }); logQuiz('speaking', { right: score >= 80 ? 1 : 0, total: 1, skills: { speaking: [score >= 80 ? 1 : 0, 1] } }); };
  const record = async () => {
    stop(); setErr('');
    try {
      const m = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (dead.current) return m.getTracks().forEach((t) => t.stop());
      stream.current = m; const x = new MediaRecorder(m), parts = []; rec.current = x;
      x.ondataavailable = (e) => parts.push(e.data);
      x.onstop = () => { m.getTracks().forEach((t) => t.stop()); if (!dead.current) { setUrl(URL.createObjectURL(new Blob(parts, { type: x.mimeType }))); setSt('idle'); } };
      x.start(); setSt('recording'); setTimeout(() => x.state === 'recording' && x.stop(), 20000);
    } catch (e) { micErr(e.name); }
  };
  return (<div className="card p-5"><Sentence s={s} voice={voice} hideEn={hide} hideRomaji={hide} breakdown={!hide} />
    <div className="mt-4 flex flex-wrap gap-2">
      <button className="btn2" onClick={() => say(s.j, { voice, rate: 0.7 })}>Play slowly</button>
      {SR && <button className="btn" disabled={st === 'recording'} onClick={() => (st === 'listening' ? sr.current.stop() : recognise())}>{st === 'listening' ? 'Listening… tap when done' : 'Say it and check'}</button>}
      {REC && <button className="btn2" disabled={st === 'listening'} onClick={() => (st === 'recording' ? rec.current.stop() : record())}>{st === 'recording' ? 'Stop recording' : 'Record my voice'}</button>}</div>
    {!SR && !REC && <p className="mt-3 text-sm text-soft">This browser can’t use the microphone. Listen and repeat aloud, or open the app in Chrome, Edge or Safari.</p>}
    {!SR && REC && <p className="mt-3 text-sm text-soft">This browser has no speech recognition. Record yourself and compare with the model, or use Chrome or Safari for a score.</p>}
    {err && <p role="alert" className="mt-3 text-red">{err}</p>}
    {url && <div className="mt-4 flex flex-wrap items-center gap-3"><span className="text-sm">Your recording</span><audio controls src={url} className="max-w-full h-11" /></div>}
    {r && <div className="mt-4 rounded-2xl bg-mist p-4 rise" role="status"><p className="text-2xl font-bold">{r.score}% match</p><p lang="ja" className="text-2xl mt-1">{r.out.map(([c, ok], i) => <span key={i} className={ok ? '' : 'text-red underline decoration-2 underline-offset-4 font-bold'}>{c}{!ok && <span className="sr-only">(not heard)</span>}</span>)}</p><p className="mt-1">Heard: <span lang="ja">{r.t}</span></p><p className="text-sm text-soft mt-1">{r.score >= 95 ? 'Every sound was recognised.' : 'Underlined characters were not recognised. Listen again and copy those sounds.'} The score shows what the browser recognised, not your accent.</p></div>}</div>);
}
const DRILLS = [
  ['Long and short vowels', 'Hold the long vowel for two beats. Length changes the meaning.', [['おばさん', 'aunt'], ['おばあさん', 'grandmother'], ['おじさん', 'uncle'], ['おじいさん', 'grandfather'], ['ゆき', 'snow'], ['ゆうき', 'courage']]],
  ['Small っ', 'Stop the sound for one beat before the consonant.', [['きて', 'come (please)'], ['きって', 'stamp'], ['かこ', 'past'], ['かっこ', 'brackets'], ['さか', 'slope'], ['さっか', 'writer']]],
  ['The Japanese r', 'Tap the tongue once behind the teeth. It is neither English r nor l.', [['らいねん', 'next year'], ['りんご', 'apple'], ['れいぞうこ', 'fridge'], ['ろく', 'six']]],
  ['ん before vowels', 'Give ん a full beat, then start the next vowel.', [['きんえん', 'no smoking'], ['てんいん', 'shop clerk'], ['ほんや', 'bookshop']]],
];
export default function Speaking() {
  useStore();
  const q = useData('listening', 'grammar', 'reading'), [lv, setLv] = useState(5), [tab, setTab] = useState('repeat'), [n, setN] = useState(0);
  return <Data q={q}>{([D, G, R]) => <Body {...{ D, G, R, lv, setLv, tab, setTab, n, setN }} />}</Data>;
}
function Body({ D, G, R, lv, setLv, tab, setTab, n, setN }) {
  const sent = useMemo(() => G.filter((g) => g.l === lv).flatMap((g) => [g.pos, g.neg, g.past]), [G, lv]);
  const clips = D.clips.filter((c) => c.l === lv && c.k === 'conversation'), reads = R.filter((r) => r.l === lv), clip = clips[n % clips.length], read = reads[n % reads.length];
  const [me, setMe] = useState('M');
  const pager = (total) => (<div className="mt-6 flex gap-3 items-center"><button className="btn2" disabled={!n} onClick={() => setN(n - 1)}>Previous</button><button className="btn" disabled={n + 1 >= total} onClick={() => setN(n + 1)}>Next</button><span className="text-soft">{n + 1} of {total}</span></div>);
  const change = (f) => (v) => { stop(); f(v); setN(0); };
  return (<div><Head title="Speaking" right={<DisplayToggle />}>Listen, copy the voice, then check what the browser heard.</Head>
    <div className="space-y-4 mb-8"><Level value={lv} onChange={change(setLv)} /><Tabs label="Exercise" value={tab} onChange={change(setTab)} items={[['repeat', 'Listen and repeat'], ['shadow', 'Shadowing'], ['read', 'Read aloud'], ['role', 'Conversations'], ['sounds', 'Difficult sounds']]} /></div>
    {tab === 'repeat' && <div key={n}><SpeakLine s={sent[n]} />{pager(sent.length)}</div>}
    {tab === 'shadow' && <div key={n}><p className="mb-4 text-soft">Start the audio and speak along with it, half a beat behind. Don’t pause it.</p><Shadow c={clip} />{pager(clips.length)}</div>}
    {tab === 'read' && <div key={n}><p className="mb-4 text-soft">Read each line aloud before you play it.</p><h2 className="h2 mb-3" lang="ja">{read.t}</h2><div className="space-y-3">{read.s.map((s) => <SpeakLine key={s.j} s={s} />)}</div>{pager(reads.length)}</div>}
    {tab === 'role' && <div key={n}><div className="flex flex-wrap items-center gap-3 mb-4"><span className="text-soft">I play</span><Tabs label="My role" value={me} onChange={setMe} items={[['M', 'the man'], ['F', 'the woman']]} /></div><h2 className="h2 mb-3">{clip.te}</h2><div className="space-y-3">{clip.s.map((s, i) => s.v === me ? <div key={i} className="sm:pl-10"><p className="text-sm font-bold text-red mb-1">Your line</p><SpeakLine s={s} voice={s.v} /></div> : <div key={i} className="card p-5 sm:mr-10"><Sentence s={s} voice={s.v} /></div>)}</div>{pager(clips.length)}</div>}
    {tab === 'sounds' && <div className="grid gap-5">{DRILLS.map(([t, d, L]) => <section key={t} className="card p-5"><h2 className="h2">{t}</h2><p className="text-soft mb-4">{d}</p><div className="grid gap-3 sm:grid-cols-2">{L.map(([w, e]) => <SpeakLine key={w} s={{ j: w, e, t: [[w, w, e]] }} />)}</div></section>)}</div>}</div>);
}
function Shadow({ c }) {
  const [i, setI] = useState(-1), [on, setOn] = useState(false), [rate, setRate] = useState(0.9), run = useRef(0);
  useEffect(() => () => { run.current++; stop(); }, []);
  const go = async () => { if (on) { run.current++; stop(); setOn(false); return; } const me = ++run.current; setOn(true); for (let k = 0; k < c.s.length; k++) { setI(k); await say(c.s[k].j, { rate, voice: c.s[k].v }); if (me !== run.current) return; await new Promise((r) => setTimeout(r, 650)); if (me !== run.current) return; } setOn(false); setI(-1); };
  return (<div><div className="flex flex-wrap gap-3 mb-4"><button className="btn" onClick={go}>{on ? 'Stop' : 'Start shadowing'}</button><label className="flex items-center gap-2"><span className="text-soft">Speed</span><select className="field !w-auto" value={rate} onChange={(e) => setRate(+e.target.value)}>{[0.6, 0.75, 0.9, 1, 1.15].map((r) => <option key={r} value={r}>{r}×</option>)}</select></label></div><ol className="space-y-3">{c.s.map((s, k) => <li key={k} className={`card p-4 ${k === i ? '!border-red' : ''}`}><Sentence s={s} voice={s.v} breakdown={false} /></li>)}</ol></div>);
}
