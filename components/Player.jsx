'use client';
import { useEffect, useRef, useState } from 'react';
import { say, stop } from '@/lib/audio';
import { Bar } from './ui';

/* Plays several lines in order, with speed, pause, skip and progress. */
export default function Player({ lines, onLine, once }) {
  const [i, setI] = useState(-1), [on, setOn] = useState(false), [rate, setRate] = useState(1), [plays, setPlays] = useState(0);
  const run = useRef(0), rt = useRef(1);
  rt.current = rate;
  useEffect(() => () => { run.current++; stop(); }, []);
  const play = async (from = 0) => {
    const me = ++run.current; setOn(true); if (from === 0) setPlays((p) => p + 1);
    for (let k = from; k < lines.length; k++) { setI(k); onLine?.(k); const ok = await say(lines[k].j, { rate: rt.current, voice: lines[k].v }); if (me !== run.current) return; if (!ok) { setOn(false); return; } await new Promise((r) => setTimeout(r, 300)); if (me !== run.current) return; }
    setOn(false); setI(-1); onLine?.(-1);
  };
  const pause = () => { run.current++; stop(); setOn(false); };
  const spent = once && plays > 0 && !on;
  return (<div className="card p-4"><div className="flex flex-wrap items-center gap-3">
    <button className="btn min-w-32" disabled={spent || (once && on)} onClick={() => (on ? pause() : play(i > 0 ? i : 0))}>{once ? (on ? 'Playing…' : spent ? 'Played' : 'Play audio') : on ? 'Pause' : i > 0 ? 'Continue' : plays ? 'Replay' : 'Play'}</button>
    {!once && <><button className="btn2" aria-label="Back one line" disabled={i < 1} onClick={() => play(i - 1)}>Back a line</button>{i > 0 && !on && <button className="btn2" onClick={() => play(0)}>From the start</button>}
      <label className="flex items-center gap-2"><span className="text-sm text-soft">Speed</span><select className="field !w-auto" value={rate} onChange={(e) => setRate(+e.target.value)}>{[0.6, 0.75, 0.9, 1, 1.15, 1.3].map((r) => <option key={r} value={r}>{r}×</option>)}</select></label></>}</div>
    <div className="mt-4"><Bar value={i + (on ? 1 : 0)} max={lines.length} label="Audio progress" /></div></div>);
}
