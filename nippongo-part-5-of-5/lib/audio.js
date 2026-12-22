'use client';
import { load } from './data';
import { toHira, romaji } from './romaji';

/* Audio order: 1) recordings bundled in /public/audio, 2) the device's Japanese voice.
   If neither exists we say so instead of pretending to play. */
let el, stopTimer, cur = 0, voices = [];
const listeners = new Set();
export const onNoVoice = (f) => (listeners.add(f), () => listeners.delete(f));

function pickVoices() { try { voices = speechSynthesis.getVoices().filter((v) => v.lang.replace('_', '-').toLowerCase().startsWith('ja')); } catch { voices = []; } }
if (typeof window !== 'undefined' && 'speechSynthesis' in window) { pickVoices(); speechSynthesis.addEventListener?.('voiceschanged', pickVoices); }

export function stop() {
  cur++;
  clearTimeout(stopTimer);
  if (el) { el.onplaying = el.onended = el.onerror = el.ontimeupdate = null; el.pause(); }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) speechSynthesis.cancel();
}
function clip(file, start, dur, rate, me) {
  return new Promise((res, rej) => {
    el ||= new Audio();
    const src = `/audio/${file}.mp3`;
    const end = () => { if (me === cur) { el.pause(); el.ontimeupdate = el.onended = el.onerror = null; } clearTimeout(stopTimer); res(true); };
    el.onerror = () => rej(new Error('audio'));
    el.onended = end;
    el.ontimeupdate = () => { if (el.currentTime >= start + dur) end(); else { clearTimeout(stopTimer); if (!el.paused) stopTimer = setTimeout(end, ((start + dur - el.currentTime) / rate) * 1000 + 20); } };
    const go = () => { if (me !== cur) return res(false); el.currentTime = start; el.playbackRate = rate; el.preservesPitch = true; el.play().catch(rej); };
    if (el.dataset.f !== file) { el.dataset.f = file; el.src = src; el.load(); }
    if (el.readyState >= 1) go();
    else { el.addEventListener('loadedmetadata', go, { once: true }); el.play().then(() => { if (el.readyState >= 1 && me === cur && Math.abs(el.currentTime - start) > 0.5) el.currentTime = start; }).catch(() => {}); }
  });
}
function speak(text, rate, voice, me) {
  return new Promise((res) => {
    if (!('speechSynthesis' in window)) { listeners.forEach((f) => f()); return res(false); }
    if (!voices.length) pickVoices();
    const go = () => {
      if (me !== cur) return res(false);
      if (!voices.length) { listeners.forEach((f) => f()); return res(false); }
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'ja-JP'; u.rate = rate;
      u.voice = (voice === 'M' && (voices.find((v) => /otoya|ichiro|keita|male/i.test(v.name) && !/female/i.test(v.name)) || voices[1])) || voices[0];
      u.onend = () => res(true); u.onerror = () => res(false);
      speechSynthesis.speak(u);
    };
    voices.length ? go() : setTimeout(() => { pickVoices(); go(); }, 400);
  });
}
/* say('私は学生です。'), say('食べる', { reading: 'たべる' }), say('か', { kana: true }) */
export async function say(text, { reading, kana, rate = 1, voice } = {}) {
  stop();
  const me = cur;
  let ix = null;
  try { ix = await load('audio-index'); } catch { /* fall through to the device voice */ }
  if (me !== cur) return false;
  let hit;
  if (ix) {
    if (kana) hit = ix.kana[toHira(text)] && ['kana', ...ix.kana[toHira(text)]];
    hit ||= ix.sentences[text];
    // words are stored by reading as [start, length] in words.mp3 or [file, start, length]
    const w = ix.words[reading || text] || ix.words[text];
    hit ||= w && (w.length === 3 ? w : ['words', ...w]);
    if (!hit) { try { hit = (await load('audio-sentences'))[text]; } catch { /* use the device voice */ } if (me !== cur) return false; }
  }
  if (hit) { try { return await clip(...hit, rate, me); } catch { if (me !== cur) return false; } }
  return speak(kana && text === 'を' ? 'お' : reading && !/[\u4e00-\u9faf]/.test(text) ? reading : text, rate, voice, me);
}
export const hasDeviceVoice = () => { pickVoices(); return voices.length > 0; };
export const romajiOf = romaji;
