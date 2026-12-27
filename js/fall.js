// Falling from one place into another: the first rushes past while the second grows, pixel by pixel.
import { bayer8 } from './pal.js';
import { smooth } from './noise.js';
/** p: 0 to 1. dir: 1 deeper, -1 back out, 0 sideways. target: the point in the first place that we fall towards. */
export function fall(p, dir, a, b, target) {
  const e = p * p * (3 - 2 * p);
  return [{ ...a, zoom: a.zoom * Math.exp(dir * e * 2.6), at: dir > 0 ? target.map((q, i) => a.at[i] + (q - a.at[i]) * Math.min(1, e * 1.6)) : a.at }, { ...b, zoom: b.zoom * Math.exp(-dir * (1 - e) * 1.8) }];
}
/** Which of the two frames each pixel comes from. */
export function dissolve(p, A, B, put) { const cut = smooth(.35, .9, p), { W } = A; for (let i = 0; i < A.idx.length; i++) put(i, bayer8(i % W, i / W | 0) < cut ? B.idx[i] : A.idx[i]); }
