import { P, PAL, rgb } from './pal.js';
import { clamp, smooth, ramp, noise, rng } from './noise.js';
import { texture, TW, TH, RINGS } from './worlds.js';

export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export function basis(yaw, pitch) {
  const a = Math.cos(yaw), b = Math.sin(yaw), c = Math.cos(pitch), s = Math.sin(pitch);
  return { f: [c * a, c * b, s], r: [-b, a, 0], u: [-s * a, -s * b, c] };
}
/** World to screen, seen from `dist` away. Returns [x, y, depth, pixels per unit] or null when behind the eye. */
export function project(cam, p) {
  const q = [p[0] - cam.at[0], p[1] - cam.at[1], p[2] - cam.at[2]], d = cam.dist - dot(q, cam.f);
  if (d < .02) return null;
  const k = cam.focal / d; return [cam.cx + dot(q, cam.r) * k, cam.cy - dot(q, cam.u) * k, d, k];
}
export function plot(fb, x, y, c, w = 1) {
  x = Math.floor(x); y = Math.floor(y); if (y < 0 || y >= fb.H) return;
  for (; w--; x++) if (x >= 0 && x < fb.W) fb.over[y * fb.W + x] = c;
}
export function sparkle(fb, x, y, c, dim, arm) {
  for (let i = 1; i <= arm; i++) for (const [a, b] of [[i, 0], [-i, 0], [0, i], [0, -i]]) plot(fb, x + a, y + b, i > arm / 2 ? dim : c);
  plot(fb, x, y, P.ice[5]);
}
const SKY = (() => { const r = rng(4), l = []; for (let i = 0; i < 1500; i++) { const z = r() * 2 - 1, a = r() * 6.283, s = Math.sqrt(1 - z * z), m = r(); l.push([[s * Math.cos(a), s * Math.sin(a), z], m > .97 ? P.ice[5] : m > .85 ? P.ice[4] : m > .7 ? P.grey[6] : m > .4 ? P.grey[4] : P.grey[3], r()]); } return l; })();
// The band of our own galaxy, seen from inside it.
const BAND = (() => { const r = rng(12), l = [], n = [-.8676, -.1981, .4560], a = [.1981, -.8676, 0].map(v => v / .89), b = [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]]; for (let i = 0; i < 15000; i++) { const q = r() * 6.2832, h = (r() + r() + r() - 1.5) * .3, c = Math.cos(q), s = Math.sin(q), p = [0, 1, 2].map(k => a[k] * c + b[k] * s + n[k] * h), d = noise(p[0] * 5 + 9, p[1] * 5 + 9, p[2] * 5 + 9); if (d > .4) l.push([p, d > .72 ? P.rose[1] : d > .6 ? P.night[6] : d > .5 ? P.night[5] : P.night[4], .5]); } return l; })();
/** Stars far enough away that only turning moves them. */
export function sky(fb, b, t, roll = 0, band = true) {
  const k = Math.max(fb.W, fb.H) * .9, c = Math.cos(roll), s = Math.sin(roll);
  for (const list of band ? [BAND, SKY] : [SKY]) for (const [p, col, q] of list) {
    const d = -dot(p, b.f); if (d < .3) continue;
    const X = dot(p, b.r) * k / d, Y = dot(p, b.u) * k / d;
    plot(fb, fb.W / 2 + X * c - Y * s, fb.H / 2 - X * s - Y * c, (t * .4 + q * 9) % 9 < .15 ? P.grey[2] : col);
  }
}

/**
 * A lit ball. o: { tex, spin, sun (unit vector), atmo [colour, height], ring, roll, moons [[pos, radius]], shade }
 * part: 'back' draws the ring behind the ball, 'front' the ball and the ring before it.
 */
export function ball(fb, X, Y, R, b, o) {
  const { W, H, rgb: C, over } = fb, { f, r, u } = b, S = o.sun, t = texture(o.tex), ring = o.ring && RINGS[o.ring];
  const reach = R * Math.max(1 + (o.atmo ? o.atmo[1] * 2.2 : 0), ring ? ring.to : 0) + 1, cr = Math.cos(o.roll || 0), sr = Math.sin(o.roll || 0);
  const x0 = Math.max(0, Math.floor(X - reach)), x1 = Math.min(W - 1, Math.ceil(X + reach)), y0 = Math.max(0, Math.floor(Y - reach)), y1 = Math.min(H - 1, Math.ceil(Y + reach));
  const spin = (o.spin || 0) / 6.2832, shade = o.shade ?? 1;
  for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) {
    const ax = (px + .5 - X) / R, ay = (Y - py - .5) / R, x = ax * cr + ay * sr, y = ay * cr - ax * sr, d2 = x * x + y * y, i = py * W + px, k = i * 3;
    let z = -9;
    if (d2 < 1) {
      z = Math.sqrt(1 - d2); over[i] = 0;
      const ex = r[0] * x + u[0] * y + f[0] * z, ey = r[1] * x + u[1] * y + f[1] * z, ez = r[2] * x + u[2] * y + f[2] * z;
      const lam = ex * S[0] + ey * S[1] + ez * S[2];
      let U = Math.atan2(ey, ex) / 6.2832 + .5 - spin; const V = Math.min(TH - 1, (.5 - Math.asin(clamp(ez, -1, 1)) / Math.PI) * TH | 0);
      const at = V * TW + ((U - Math.floor(U)) * TW & TW - 1);
      let cr0 = t.map[at * 3], cg = t.map[at * 3 + 1], cb = t.map[at * 3 + 2], l = lam <= 0 ? 0 : Math.min(1, lam * 1.5 + .04) ** .8 * shade;
      if (t.cloud) { U -= spin * .12; const a = t.cloud[V * TW + ((U - Math.floor(U)) * TW & TW - 1)] / 255; cr0 += (255 - cr0) * a; cg += (255 - cg) * a; cb += (255 - cb) * a; }
      if (l > 0 && ring && Math.abs(S[2]) > .01) { const q = -ez / S[2]; if (q > 0) { const g = ring.at(Math.hypot(ex + S[0] * q, ey + S[1] * q)); if (g) l *= 1 - g[0] * .75; } }
      if (l > 0 && o.moons) for (const [m, mr] of o.moons) { const h = m[0] * S[0] + m[1] * S[1] + m[2] * S[2]; if (h > 0) { const e = ex - m[0] + S[0] * (h - lam), g = ey - m[1] + S[1] * (h - lam), w = ez - m[2] + S[2] * (h - lam); if (e * e + g * g + w * w < mr * mr) l *= .12; } }
      // Sunset colours: on warm worlds the blue goes first as the light falls.
      cr0 *= l; cg *= o.warm ? l ** 1.2 : l; cb *= o.warm ? l ** 1.55 : l;
      if (o.atmo) { const e = (1 - z) ** 3 * clamp(lam * 2 + .35) * .8 * shade, a = o.atmo[0]; cr0 += a[0] * e; cg += a[1] * e; cb += a[2] * e; }
      if (t.city && lam < .06 && t.city[at]) { const e = t.city[at] / 255 * clamp(.5 - lam * 5); cr0 += 252 * e; cg += 190 * e; cb += 90 * e; }
      C[k] = cr0; C[k + 1] = cg; C[k + 2] = cb;
    } else if (o.atmo) {
      const d = Math.sqrt(d2), h = (d - 1) / o.atmo[1];
      if (h < 2.2) { const e = Math.exp(-h * 1.7) * clamp(((r[0] * x + u[0] * y) * S[0] + (r[1] * x + u[1] * y) * S[1] + (r[2] * x + u[2] * y) * S[2]) / d * 1.2 + .3) * shade, a = o.atmo[0]; C[k] += a[0] * e; C[k + 1] += a[1] * e; C[k + 2] += a[2] * e; if (e > .3) over[i] = 0; }
    }
    if (ring && Math.abs(f[2]) > .004) {
      const q = -(r[2] * x + u[2] * y) / f[2]; if (q <= z) continue;
      const gx = r[0] * x + u[0] * y + f[0] * q, gy = r[1] * x + u[1] * y + f[1] * q, g = ring.at(Math.hypot(gx, gy)); if (!g) continue;
      const s = gx * S[0] + gy * S[1], dark = R > 9 && s < 0 && gx * gx + gy * gy - s * s < 1, l = (dark ? .06 : S[2] * f[2] > 0 ? 1 : .45) * shade, a = g[0];
      C[k] = C[k] * (1 - a) + g[1][0] * l * a; C[k + 1] = C[k + 1] * (1 - a) + g[1][1] * l * a; C[k + 2] = C[k + 2] * (1 - a) + g[1][2] * l * a;
      if (a > .5) over[i] = 0;
    }
  }
}

const HEAT = [[0, 'gold1 fire0 fire1 fire2 fire3 gold6'], [3900, 'fire1 gold3 gold4 gold5 gold6 gold7'], [5200, 'gold3 gold4 gold5 gold6 gold7 ice5'], [6400, 'gold5 gold6 gold7 gold7 ice5 ice5'], [7500, 'ice2 ice3 ice4 ice5 ice5 ice5'], [11000, 'ice0 ice1 ice2 ice3 ice4 ice5']].map(([t, s]) => [t, s.split(' ').map(k => rgb(k.slice(0, -1), +k.slice(-1)))]);
export const heat = temp => HEAT.findLast(h => temp >= h[0])[1];
export const starColour = temp => P[temp < 3800 ? 'fire' : temp < 7500 ? 'gold' : 'ice'][temp < 3800 ? 3 : temp < 5200 ? 5 : temp < 7500 ? 6 : temp < 11000 ? 4 : 2];
/** A star's surface: two heat maps sliding over each other, dark at the edge, with a ragged glow around it. */
export function starBall(fb, X, Y, R, b, temp, t, glow = 1) {
  const { W, H, rgb: C, over } = fb, { f, r, u } = b, h = heat(temp), m = texture('star').map, reach = R * (1 + .9 * glow) + 4, cool = temp >= 7500, g = cool ? rgb('ice', 0) : h[2], g2 = cool ? rgb('ice', 2) : h[3];
  for (let py = Math.max(0, Math.floor(Y - reach)); py <= Math.min(H - 1, Y + reach); py++) for (let px = Math.max(0, Math.floor(X - reach)); px <= Math.min(W - 1, X + reach); px++) {
    const x = (px + .5 - X) / R, y = (Y - py - .5) / R, d2 = x * x + y * y, i = py * W + px, k = i * 3;
    if (d2 < 1) {
      over[i] = 0; const z = Math.sqrt(1 - d2), ex = r[0] * x + u[0] * y + f[0] * z, ey = r[1] * x + u[1] * y + f[1] * z, ez = r[2] * x + u[2] * y + f[2] * z;
      const U = (Math.atan2(ey, ex) / 6.2832 + .5) * TW, V = Math.min(TH - 1, (.5 - Math.asin(clamp(ez, -1, 1)) / Math.PI) * TH | 0) * TW;
      const a = m[(V + (U + t * 1.5 & TW - 1)) * 3], q = m[((TH - 1) * TW - V + (U * 1 - t * 2.2 + 200 & TW - 1)) * 3];
      const c = ramp(h, (a + q) / 510 * 1.15 * (.35 + .65 * z ** .6)); C[k] = c[0]; C[k + 1] = c[1]; C[k + 2] = c[2];
    } else {
      const d = Math.sqrt(d2), n = R > 14 ? noise(x / d * 5 + 9, y / d * 5 + 9, t * .25 - d * 1.3) * .7 + noise(x / d * 13 + 30, y / d * 13, t * .4 - d * 2) * .3 : .5;
      const e = Math.exp(-(d - 1) * (7 - 5 * n) / glow) * smooth(1.9 * glow + 1, 1, d), c = e > .75 ? g2 : g; if (e < .03) continue;
      C[k] += c[0] * e; C[k + 1] += c[1] * e; C[k + 2] += c[2] * e;
    }
  }
}
export { PAL };
