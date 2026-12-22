'use client';
const NS = 'http://www.w3.org/2000/svg';
const memo = new Map();
export function sample(d, n = 32) {
  const k = d + n;
  if (memo.has(k)) return memo.get(k);
  const p = document.createElementNS(NS, 'path');
  p.setAttribute('d', d);
  const L = p.getTotalLength();
  const pts = Array.from({ length: n }, (_, i) => { const q = p.getPointAtLength((L * i) / (n - 1)); return [q.x, q.y]; });
  const r = { pts, len: L };
  memo.set(k, r);
  return r;
}
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export function resample(pts, n = 32) {
  if (pts.length < 2) return Array.from({ length: n }, () => pts[0]);
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + dist(pts[i - 1], pts[i]));
  const L = cum[cum.length - 1] || 1, o = [];
  let j = 0;
  for (let i = 0; i < n; i++) {
    const t = (L * i) / (n - 1);
    while (j < pts.length - 2 && cum[j + 1] < t) j++;
    const f = cum[j + 1] === cum[j] ? 0 : Math.min(1, (t - cum[j]) / (cum[j + 1] - cum[j]));
    o.push([pts[j][0] + (pts[j + 1][0] - pts[j][0]) * f, pts[j][1] + (pts[j + 1][1] - pts[j][1]) * f]);
  }
  return o;
}
export const lengthOf = (pts) => pts.reduce((a, p, i) => (i ? a + dist(pts[i - 1], p) : 0), 0);

// Compare one drawn stroke with its reference. Coordinates are in the 109 x 109 KanjiVG box.
export function compareStroke(user, d) {
  const ref = sample(d), u = resample(user);
  const mean = u.reduce((a, p, i) => a + dist(p, ref.pts[i]), 0) / u.length;
  const rev = u.reduce((a, p, i) => a + dist(p, ref.pts[ref.pts.length - 1 - i]), 0) / u.length;
  const ratio = lengthOf(user) / Math.max(4, ref.len);
  const reversed = ref.len > 12 && rev < mean * 0.6;
  let score = Math.max(0, Math.min(100, 108 - mean * 5));
  if (ref.len > 12 && (ratio < 0.6 || ratio > 1.7)) score *= 0.8;
  if (reversed) score = Math.min(score, 35);
  let tip = '';
  if (reversed) tip = 'Right place, wrong direction. ' + describe(d) + '.';
  else if (score < 70) {
    const c = (p) => p.reduce((a, q) => [a[0] + q[0] / p.length, a[1] + q[1] / p.length], [0, 0]);
    const a = c(u), b = c(ref.pts), dx = a[0] - b[0], dy = a[1] - b[1];
    if (ref.len > 12 && ratio < 0.6) tip = 'Too short. Make this stroke longer.';
    else if (ref.len > 12 && ratio > 1.7) tip = 'Too long. End this stroke earlier.';
    else if (Math.max(Math.abs(dx), Math.abs(dy)) > 7) tip = `Move it ${Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'left' : 'right') : dy > 0 ? 'up' : 'down'}.`;
    else tip = 'The shape is off. ' + describe(d) + '.';
  }
  return { score: Math.round(score), reversed, tip };
}
export function compareAll(strokes, paths) {
  const per = paths.map((d, i) => (strokes[i] ? compareStroke(strokes[i], d) : { score: 0, tip: 'This stroke is missing.' }));
  let score = per.reduce((a, p) => a + p.score, 0) / paths.length;
  const extra = strokes.length - paths.length;
  if (extra > 0) score -= extra * 10;
  let order = null;
  if (strokes.length === paths.length && paths.length > 1 && score < 70) {
    // are the right strokes there in the wrong order?
    const used = new Set(), seq = strokes.map((s) => { let b = -1, bs = -1; paths.forEach((d, i) => { if (!used.has(i)) { const c = compareStroke(s, d).score; if (c > bs) { bs = c; b = i; } } }); used.add(b); return [b, bs]; });
    if (seq.every(([, s]) => s >= 55) && seq.some(([b], i) => b !== i)) order = seq.map(([b]) => b + 1);
  }
  return { score: Math.max(0, Math.round(score)), per, extra, order };
}
// Plain-English direction of a stroke
export function describe(d) {
  const { pts, len } = sample(d);
  const a = pts[0], b = pts[pts.length - 1], dx = b[0] - a[0], dy = b[1] - a[1], chord = Math.hypot(dx, dy);
  const H = Math.abs(dx) > Math.abs(dy) * 2.2, V = Math.abs(dy) > Math.abs(dx) * 2.2;
  const lr = dx > 0 ? 'left to right' : 'right to left', tb = dy > 0 ? 'top to bottom' : 'bottom to top';
  const dir = H ? lr : V ? tb : `${dy > 0 ? 'down' : 'up'} to the ${dx > 0 ? 'right' : 'left'}`;
  if (len < 14) return `A short dot, ${dir}`;
  const r = len / Math.max(1, chord);
  if (r > 1.9) {
    // describe by its extreme point
    let far = pts[0], fd = 0; pts.forEach((p) => { const q = dist(p, a); if (q > fd) { fd = q; far = p; } });
    const fx = far[0] - a[0], fy = far[1] - a[1];
    const first = Math.abs(fx) > Math.abs(fy) * 1.6 ? (fx > 0 ? 'right' : 'left') : Math.abs(fy) > Math.abs(fx) * 1.6 ? (fy > 0 ? 'down' : 'up') : `${fy > 0 ? 'down' : 'up'} and to the ${fx > 0 ? 'right' : 'left'}`;
    return `One long stroke: start going ${first}, then turn back round without lifting`;
  }
  if (r > 1.22) return `Draw ${dir}, with a bend on the way`;
  return `Draw ${dir}`;
}
