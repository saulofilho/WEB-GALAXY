import { P, rgb, quantize, mirror, clear } from './pal.js';
import { rng, noise, clamp, smooth } from './noise.js';
import { basis, project, plot, sparkle, sky, ball, starBall, starColour, dot } from './draw.js';
import { PLANETS } from './worlds.js';
import { position, path, squeeze } from './orbits.js';
import { STARS, squeezeLy } from './stars.js';

const base = fb => Math.min(fb.W * .5, fb.H * .98);
/** view: { yaw, pitch, zoom, at }. `span` is the world size that fills the screen at zoom 1. */
const camera = (fb, v, span, dist, up = 0) => { const z = base(fb) / span * dist, d = dist / v.zoom; return { ...basis(v.yaw, v.pitch), at: v.at, dist: d, focal: z, cx: fb.W / 2, cy: fb.H / 2 - up * fb.H }; };

// ---------------------------------------------------------------- the galaxy
export const SUN_AT = [0, -.53, 0];
const TURN = .02, ARM = -.064, WIND = 4; // radians a second; angle where the Perseus arm leaves the bar; how loosely it winds
const armAngle = (r, k) => ARM + k * Math.PI / 2 + Math.log(r / .2) * WIND;
const GALAXY = (() => {
  const r = rng(26), g = () => (r() + r() + r() + r() - 2) * .87, L = [], add = (x, y, z, c, glow, q) => L.push([x, y, z, c, glow, q ?? r()]);
  const pick = (...a) => a[r() * a.length | 0];
  for (let i = 0; i < 2300; i++) { const a = g() * .13, b = g() * .062; add(a, b, g() * .042, pick(P.gold[4], P.gold[4], P.gold[5], P.gold[5], P.gold[6], P.sand[4]), 2); }
  for (let i = 0; i < 11500; i++) {
    const k = r() < .8 ? pick(0, 2) : pick(1, 3), R = .19 + .85 * r() ** .8, major = k % 2 === 0, a = armAngle(R, k), w = (major ? .062 : .034) * (.6 + R), n = noise(Math.cos(a) * R * 9 + 20, Math.sin(a) * R * 9 + 20, k * 7);
    if (n < .3 && r() < .75) continue;
    const q = R + g() * w, d = g() * .05, x = Math.cos(a + d) * q, y = Math.sin(a + d) * q, core = Math.abs(q - R) < w * .45;
    const c = n > .62 && core ? pick(P.rose[4], P.rose[5], P.rose[4], P.rose[3]) : core ? pick(P.ice[1], P.ice[2], P.ice[3], P.ice[3], P.ice[4], P.ice[5]) : R > .8 && r() < .2 ? pick(P.gold[5], P.gold[6]) : pick(P.ice[0], P.ice[0], P.ice[1], P.ice[1], P.night[7], P.night[6]);
    add(x, y, g() * .012, c, n > .62 && core ? 3 : 1);
  }
  for (let i = 0; i < 420; i++) { const t = g(), a = -Math.PI / 2 + t * .42, q = .53 + t * .05 + g() * .018; add(Math.cos(a) * q, Math.sin(a) * q, g() * .01, pick(P.ice[1], P.ice[2], P.ice[3]), 1); }
  for (let i = 0; i < 1500; i++) { const R = .1 + r() * 1.05, a = r() * 6.283; add(Math.cos(a) * R, Math.sin(a) * R, g() * .03, pick(P.night[6], P.night[7], P.ice[0], P.gold[4], P.sand[4]), .3); }
  for (let i = 0; i < 260; i++) { const R = .2 + r() * .9, a = r() * 6.283, z = g(); add(Math.cos(a) * R * .7, Math.sin(a) * R * .7, z * .5, pick(P.sand[3], P.gold[3], P.grey[4]), 0); }
  return L;
})();
const GLOW = [null, [52, 58, 190], [96, 62, 150], [120, 62, 170]];
const spin = (p, a) => { const c = Math.cos(a), s = Math.sin(a); return [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]]; };
const galaxy = {
  id: 'galaxy', name: 'The Milky Way', min: .6, max: 9, home: { yaw: -1.9, pitch: .23, zoom: 1.0 }, arrive: { yaw: -1.5, pitch: .95, zoom: 1.05, secs: 14 },
  note: 'About 200 billion stars. Light needs 100,000 years to cross it. Tilt it flat to see it over still water.',
  focus: t => spin(SUN_AT, -t * TURN),
  draw(fb, v, t, ui) {
    clear(fb); const { W, H } = fb, flat = smooth(.62, .3, v.pitch), cam = camera(fb, v, 1.1, 2.6, flat * .1), a = -t * TURN;
    sky(fb, cam, t, 0, false);
    const gw = Math.ceil(W / 4), gh = Math.ceil(H / 4), A = new Float32Array(gw * gh * 3), ca = Math.cos(a), sa = Math.sin(a), px = [];
    for (const [x, y, z, c, glow, q] of GALAXY) {
      const s = project(cam, [x * ca - y * sa, x * sa + y * ca, z]); if (!s) continue;
      const X = s[0] | 0, Y = s[1] | 0; if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
      if (glow) { const k = ((Y >> 2) * gw + (X >> 2)) * 3, e = Math.min(4, (v.zoom * v.zoom)) * .055, G = GLOW[Math.max(1, glow | 0)], f = e * (glow < 1 ? .4 : 1); A[k] += G[0] * f; A[k + 1] += G[1] * f; A[k + 2] += G[2] * f; }
      if ((t * .5 + q * 7) % 7 > .2 && q < .42 + v.zoom * .22) px.push(X, Y, c, s[2] < cam.dist && q < .3 ? 2 : 1);
    }
    // Soften the glow twice, but leave it in 4-pixel blocks.
    let S = A; for (let n = 0; n < 3; n++) { const D = new Float32Array(A.length); for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) for (let c = 0; c < 3; c++) { let s = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const X = clamp(x + i, 0, gw - 1), Y = clamp(y + j, 0, gh - 1); s += S[(Y * gw + X) * 3 + c]; } D[(y * gw + x) * 3 + c] = s / 9; } S = D; }
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 3) { const k = ((y >> 2) * gw + (x >> 2)) * 3; for (let c = 0; c < 3; c++) { const g = S[k + c]; fb.rgb[i + c] = (c === 2 ? 190 : 125) * g / (g + (c === 2 ? 130 : 170)); } }
    for (let i = 0; i < px.length; i += 4) plot(fb, px[i], px[i + 1], px[i + 2], px[i + 3]);
    const sun = project(cam, spin(SUN_AT, a));
    if (sun) sparkle(fb, sun[0], sun[1], P.gold[6], P.gold[4], 3 + (t * 2 & 1));
    quantize(fb);
    const y0 = H * (.74 + (1 - flat) * .5); if (flat > 0) mirror(fb, y0, t);
    if (ui) {
      if (sun) ui.label(sun, 'You are here', 'stars', 9);
      const at = (r, k) => project(cam, spin([Math.cos(armAngle(r, k)) * r, Math.sin(armAngle(r, k)) * r, 0], a));
      if (v.pitch > .5) for (const [n, p] of [['Galactic centre', project(cam, [0, 0, 0])], ['Perseus Arm', at(.8, 0)], ['Scutum-Centaurus Arm', at(.72, 2)], ['Sagittarius Arm', at(.5, 1)], ['Outer Arm', at(.85, 3)]]) if (p) ui.label(p, n, null, 1);
    }
  },
};

// ---------------------------------------------------------------- the stars around us
const stars = {
  id: 'stars', name: 'The stars around us', min: .7, max: 12, home: { yaw: .4, pitch: .42, zoom: 1 }, drift: .035,
  note: 'Twenty-four real stars, in their real directions from the Sun. Distances are squeezed: the rings are 10, 100 and 1,000 light years. Choose one to visit it.',
  focus: () => [0, 0, 0],
  draw(fb, v, t, ui) {
    clear(fb); const cam = camera(fb, v, 1.08, 3); sky(fb, cam, t);
    for (const ly of [10, 100, 1000]) { const r = squeezeLy(ly); for (let i = 0; i < 240; i++) { const a = i / 240 * 6.2832, s = project(cam, [Math.cos(a) * r, Math.sin(a) * r, 0]); if (s) plot(fb, s[0], s[1], P.night[i % 2 ? 4 : 6]); } const s = project(cam, [cam.r[0] * r, cam.r[1] * r, 0]); if (s && ui) ui.label(s, `${ly.toLocaleString('en')} light years`, null, 0); }
    const list = STARS.map(s => [project(cam, s.pos), s]).filter(q => q[0]).sort((a, b) => b[0][2] - a[0][2]);
    for (const [p, s] of list) { const f = project(cam, [s.pos[0], s.pos[1], 0]); if (f) { const n = Math.abs(f[1] - p[1]) | 0; for (let i = 0; i < n; i += 2) plot(fb, p[0], Math.min(p[1], f[1]) + i, P.night[5]); plot(fb, f[0] - 1, f[1], P.night[7], 3); } }
    for (const [p, s] of list) {
      const lum = Math.log10(s.size ** 2 * (s.temp / 5772) ** 4 + 1e-4), R = clamp(1 + lum * .3, 0, 2.6) * Math.min(2.2, 3 / p[2]) * .8, c = starColour(s.temp), warm = s.temp < 7500;
      const X = p[0] | 0, Y = p[1] | 0, n = Math.min(6, Math.round(R));
      sparkle(fb, X, Y, c, warm ? P.gold[3] : P.ice[0], n * 2 + 1 + ((t * 1.5 + s.pos[0] * 9 + 9) % 3 < .3 ? 1 : 0));
      for (let y = -n; y <= n; y++) for (let x = -n; x <= n; x++) { const d = x * x + y * y; if (d <= n * n + .5) plot(fb, X + x, Y + y, d <= n * n * .4 ? P.ice[5] : c); }
      if (ui) ui.label([p[0], p[1] + n], s.name, s.id === 'sun' ? 'system' : s.id, s.id === 'sun' ? 9 : 4 + lum * .1 + (s.ly < 30 ? 1 : 0));
    }
    quantize(fb);
  },
};

// ---------------------------------------------------------------- one star
const starScene = s => ({
  id: s.id, name: s.name, star: s, min: .5, max: 5, home: { yaw: 0, pitch: .1, zoom: 1 }, drift: .05, parent: s.id === 'sun' ? 'system' : 'stars', note: s.note, focus: () => [0, 0, 0],
  facts: [['Distance', s.ly ? `${s.ly.toLocaleString('en')} light years` : '8.3 light minutes'], ['Width', s.size === 1 ? '1.39 million km' : `${s.size < 1 ? '' : 'about '}${s.size} Suns`], ['Surface', `${s.temp.toLocaleString('en')} K`], ['Class', s.cls]],
  draw(fb, v, t, ui) {
    clear(fb); const b = basis(v.yaw, v.pitch), m = Math.min(fb.W, fb.H), X = fb.W / 2, Y = fb.H * .46, one = m * .3 * v.zoom, R = s.size < 1 ? one * s.size : one;
    sky(fb, b, t); starBall(fb, X, Y, R, b, s.temp, t);
    if (s.size < 1) { for (let i = 0; i < 160; i++) { const a = i / 160 * 6.2832; plot(fb, X + Math.cos(a) * one, Y + Math.sin(a) * one, P.gold[3]); } ui?.label([X, Y + one], 'The size of the Sun', null, 5); }
    else if (s.size > 1) {
      const q = R / s.size, sx = X + R * 1.35 + q, sy = Y + R * .62;
      if (q > 2.5) starBall(fb, sx, sy, q, b, 5772, t, .35); else { plot(fb, sx, sy, P.gold[6], Math.max(1, Math.round(q * 2))); for (const [i, j] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) plot(fb, sx + i, sy + j, P.night[7]); }
      ui?.label([sx, sy + Math.max(q, 4)], 'The Sun, to scale', null, 5);
    }
    quantize(fb);
  },
});

// ---------------------------------------------------------------- the solar system
const PATHS = Object.fromEntries(PLANETS.map(p => [p.id, path(p.id, 420).map(squeeze)]));
const ROCKS = (() => { const r = rng(9), l = []; const put = (n, a0, a1, h, cols, skip = []) => { while (n) { const a = a0 + (a1 - a0) * (r() + r()) / 2; if (skip.some(g => Math.abs(a - g) < .035)) continue; const q = r() * 6.283; l.push([a, q, (r() - .5) * h, cols[r() * cols.length | 0]]); n--; } }; put(750, 2.05, 3.35, .16, [P.grey[3], P.grey[4], P.sand[2], P.sand[3]], [2.5, 2.82, 2.96]); put(520, 37, 50, .6, [P.night[6], P.night[7], P.grey[3]]); return l; })();
export const sizeOf = km => .085 * (km / 12742) ** .36;
const HALLEY = path('halley', 420).map(squeeze);
const DUST = (() => { const r = rng(61), g = () => r() + r() + r() - 1.5; return Array.from({ length: 260 }, () => [r(), g(), g(), r()]); })();
/** The comet in the solar system: asleep far out, two tails near the Sun. They always point away from it. */
function comet(fb, cam, ms, t, ui) {
  let last = null; for (const q of [...HALLEY, HALLEY[0]]) { const s = project(cam, q); if (s && last) { const n = Math.min(600, Math.max(1, Math.abs(s[0] - last[0]), Math.abs(s[1] - last[1])) | 0); for (let j = 0; j < n; j++) { const X = last[0] + (s[0] - last[0]) * j / n | 0, Y = last[1] + (s[1] - last[1]) * j / n | 0; if ((X + Y) % 3 === 0) plot(fb, X, Y, P.teal[1]); } } last = s; }
  const real = position('halley', ms), au = Math.hypot(...real), at = squeeze(real), was = squeeze(position('halley', ms - 86400000 * 4)), R = Math.hypot(...at), out = at.map(v => v / R), back = was.map((v, i) => v - at[i]), bl = Math.hypot(...back) || 1, wake = clamp(1.25 - au / 5), len = 1.5 * wake;
  if (wake > 0) for (const [d, a, b, k] of DUST) {
    const q = (d + t * .25) % 1, gold = k > .5, bend = gold ? q * q * len * .55 / bl : 0, w = q * (gold ? .13 : .05) * wake + .01, p = project(cam, at.map((v, i) => v + out[i] * q * len + back[i] * bend + (i === 0 ? a : i === 1 ? b : (a - b) * .7) * w));
    if (p && q < .25 + k) plot(fb, p[0], p[1], gold ? P.gold[q < .3 ? 7 : q < .6 ? 6 : 4] : P.ice[q < .3 ? 4 : q < .6 ? 2 : 0]);
  }
  const s = project(cam, at); if (s) { sparkle(fb, s[0], s[1], P.teal[5], P.teal[3], wake > 0 ? 2 : 1); ui?.label([s[0], s[1] + 3], "Halley's Comet", 'halley', 6); }
}
const WARM = new Set(['venus', 'mars', 'jupiter', 'saturn']);
const system = {
  id: 'system', name: 'The solar system', min: .6, max: 14, home: { yaw: -1.2, pitch: .5, zoom: 1 }, drift: .012, clock: true, focus: () => [0, 0, 0],
  note: 'Every planet is where it really is on this date. Distances are squeezed and the planets are drawn far too big, or you would see nothing.',
  where: (id, ms) => squeeze(position(id, ms)),
  draw(fb, v, t, ui, ms) {
    clear(fb); const cam = camera(fb, v, 6.2, 17); sky(fb, cam, t, 0, false);
    const now = PLANETS.map(p => ({ p, at: squeeze(position(p.id, ms)) })), yr = (ms / 86400000 + 2440587.5) / 365.25;
    for (const [a, q, z, c] of ROCKS) { const n = q + (yr % 5000) * 6.2832 / a ** 1.5, r = Math.sqrt(a), s = project(cam, [Math.cos(n) * r, Math.sin(n) * r, z]); if (s) plot(fb, s[0], s[1], c); }
    for (const { p, at } of now) {
      const L = PATHS[p.id], me = Math.atan2(at[1], at[0]); let last = null;
      for (let i = 0; i <= L.length; i++) {
        const q = L[i % L.length], s = project(cam, q); if (!s) { last = null; continue; }
        if (last) { const n = Math.max(1, Math.max(Math.abs(s[0] - last[0]), Math.abs(s[1] - last[1])) | 0); if (n < 900) { const back = (me - Math.atan2(q[1], q[0]) + 12.5664) % 6.2832; for (let j = 0; j < n; j++) { const X = last[0] + (s[0] - last[0]) * j / n | 0, Y = last[1] + (s[1] - last[1]) * j / n | 0; if (back < 1) plot(fb, X, Y, back < .35 ? P.ice[2] : back < .65 ? P.ice[0] : P.night[7]); else if ((X + Y) & 1) plot(fb, X, Y, P.night[5]); } } }
        last = s;
      }
    }
    comet(fb, cam, ms, t, ui);
    const things = [{ sun: 1, at: [0, 0, 0] }, ...now].map(o => ({ ...o, s: project(cam, o.at) })).filter(o => o.s).sort((a, b) => b.s[2] - a.s[2]);
    for (const { sun, p, at, s } of things) {
      if (sun) { const R = .27 * s[3]; starBall(fb, s[0], s[1], R, cam, 5772, t, .8); ui?.label([s[0], s[1] + R], 'The Sun', 'sun', 8); continue; }
      const R = Math.max(1.4, sizeOf(p.km) * s[3]), n = Math.hypot(...at), sunDir = at.map(q => -q / n);
      if (s[0] > -R * 3 && s[0] < fb.W + R * 3 && s[1] > -R * 3 && s[1] < fb.H + R * 3) ball(fb, s[0], s[1], R, cam, { tex: p.id, spin: t * .3 * p.spin, sun: sunDir, warm: WARM.has(p.id), ring: R > 3 ? p.ring : null, atmo: R > 7 ? p.atmo : null });
      ui?.label([s[0], s[1] + R + 1], p.name, p.id, 7);
    }
    quantize(fb);
  },
};

// ---------------------------------------------------------------- one planet
const FACE = { earth: .95, mars: 1.1, jupiter: -.75, pluto: 1 }; // which side greets you: South America, the great canyon, the red spot, the heart
const DEC = { earth: .3, saturn: .3, mars: .2, uranus: .75, neptune: .3, jupiter: .05, pluto: .3 };
const planetScene = p => {
  const dec = DEC[p.id] ?? .03, sun = [Math.cos(dec), 0, Math.sin(dec)], roll = p.tilt * Math.PI / 180 * (p.id === 'uranus' ? 1 : .7);
  return {
    id: p.id, name: p.name, planet: p, roll, min: .35, max: 5, parent: 'system', note: p.note, focus: () => [0, 0, 0],
    home: { yaw: 2.35, pitch: .06, zoom: 1.15 }, arrive: { yaw: .75, pitch: p.ring ? .3 : .14, zoom: p.ring === 'saturn' ? .72 : p.id === 'pluto' ? .78 : p.ring ? .85 : 1, secs: 6 },
    facts: ms => { const a = position(p.id, ms), e = position('earth', ms), min = Math.hypot(a[0] - e[0], a[1] - e[1], a[2] - e[2]) * 8.3167, h = Math.floor(min / 60); return [['Width', `${p.km.toLocaleString('en')} km`], ['Day', p.day], ['Year', p.year], p.id === 'earth' ? ['Sunlight takes', '8 min to get here'] : ['Light from it reaches us in', `${h ? h + ' h ' : ''}${Math.round(min % 60)} min`]]; },
    draw(fb, v, t, ui) {
      clear(fb); const b = basis(v.yaw, v.pitch), R = Math.min(fb.W * .8, fb.H) * .41 * v.zoom, X = fb.W / 2, Y = fb.H * .46, c = Math.cos(roll), s = Math.sin(roll);
      sky(fb, b, t, -roll);
      const moons = p.moons.map(([name, r, size, days, tex], i) => { const a = i * 2.1 + ({ earth: .5, pluto: .3 }[p.id] ?? 5.2) + (v.age ?? 6) * .22 * Math.sign(days) / Math.abs(days / p.moons[0][3]) ** .6, at = [Math.cos(a) * r, Math.sin(a) * r, 0], x = dot(at, b.r), y = dot(at, b.u), h = dot(at, sun); return { name, at, size, tex, near: dot(at, b.f), x: X + (x * c - y * s) * R, y: Y - (x * s + y * c) * R, dark: h < 0 && Math.hypot(at[0] - sun[0] * h, at[1] - sun[1] * h, at[2] - sun[2] * h) < 1 }; });
      const moon = m => { const q = Math.max(1, m.size * R); ball(fb, m.x, m.y, q, b, { tex: m.tex, sun, roll, shade: m.dark ? .06 : 1 }); if (ui && (m.near > 0 || Math.hypot(m.x - X, m.y - Y) > R)) ui.label([m.x, m.y + q + 1], m.name, null, 3); };
      moons.filter(m => m.near <= 0).forEach(moon);
      ball(fb, X, Y, R, b, { tex: p.id, spin: (v.age ?? 6) * .09 * p.spin + (FACE[p.id] || 0), sun, atmo: p.atmo, warm: WARM.has(p.id), ring: p.ring, roll, moons: moons.map(m => [m.at, m.size]) });
      moons.filter(m => m.near > 0).forEach(moon);
      quantize(fb);
    },
  };
};
// ---------------------------------------------------------------- the comet, close up
const halley = {
  id: 'halley', name: "Halley's Comet", planet: { id: 'halley' }, min: .4, max: 4, parent: 'system', focus: () => [0, 0, 0], home: { yaw: 1.9, pitch: .1, zoom: .8 }, arrive: { yaw: 1.1, pitch: .2, zoom: 1, secs: 7 }, drift: .03,
  note: 'A dark lump of ice and dust. This is how it looks near the Sun. For most of its life it is asleep, far from here.',
  facts: ms => { const a = position('halley', ms), e = position('earth', ms), min = Math.hypot(...a.map((v, i) => v - e[i])) * 8.3167, h = Math.floor(min / 60); return [['Length', '15 km'], ['Year', 'about 75 years'], ['Next visit', 'July 2061'], ['Light from it reaches us in', `${h ? h + ' h ' : ''}${Math.round(min % 60)} min`]]; },
  draw(fb, v, t) {
    clear(fb); const b = basis(v.yaw, v.pitch), R = Math.min(fb.W * .8, fb.H) * .17 * v.zoom, X = fb.W * .46, Y = fb.H * .46, sun = [Math.cos(.12), 0, Math.sin(.12)], turn = t * .12;
    sky(fb, b, t);
    const to = p => [X + dot(p, b.r) * R, Y - dot(p, b.u) * R], c = fb.rgb;
    // The haze around it, stretched away from the Sun.
    const away = [-dot(sun, b.r), -dot(sun, b.u)];
    for (let y = 0, i = 0; y < fb.H; y++) for (let x = 0; x < fb.W; x++, i += 3) { const p = (x - X) / R, q = (Y - y) / R, l = Math.max(0, p * away[0] + q * away[1]), d = Math.hypot(p - away[0] * l * .92, q - away[1] * l * .92), e = Math.exp(-d * (1.5 / (1 + l * .16))) * Math.exp(-l * .1), n = .75 + .5 * noise(p * 1.3 + 40 - away[0] * t * .5, q * 1.3 + 40 - away[1] * t * .5, 3); c[i] += 34 * e * n; c[i + 1] += 150 * e * n; c[i + 2] += 165 * e * n; }
    const long = [Math.cos(turn) * .9, Math.sin(turn) * .9, .25], ends = [[long.map(v => v * .62), .82], [long.map(v => -v * .72), .62], [long.map(v => v * -.05), .55]].sort((p, q) => dot(p[0], b.f) - dot(q[0], b.f));
    for (const [p, s] of ends) ball(fb, ...to(p), R * s, b, { tex: 'comet', spin: turn, sun });
    // Jets: gas leaves the warm side, then the Sun pushes it back.
    for (const [d, a, g, k] of DUST) for (let j = 0; j < 2; j++) {
      const q = (d + j * .5 + t * .11) % 1, m = q * 5, side = Math.floor(k * 5) * 1.3 + turn, dir = [Math.cos(side) * .5 + .75, Math.sin(side) * .8, Math.sin(side * 2.3) * .6];
      const p = dir.map((v, i) => v * (.75 + Math.min(m, 1.5 + m * .22)) + (i === 1 ? a : g) * .1 * m - sun[i] * m * m * .3), s = to(p), l = Math.hypot(s[0] - X, s[1] - Y) / R;
      if (dot(p, b.f) < 0 && l < 1.2) continue; plot(fb, s[0], s[1], q < .18 ? P.ice[5] : q < .4 ? P.teal[5] : q < .7 ? P.teal[4] : P.teal[2], k > .6 ? 2 : 1);
    }
    quantize(fb);
  },
};
export const SCENES = Object.fromEntries([galaxy, stars, system, ...PLANETS.map(planetScene), halley, ...STARS.map(starScene)].map(s => [s.id, s]));
stars.parent = 'galaxy'; system.parent = 'stars'; galaxy.into = 'stars'; stars.into = 'system';
