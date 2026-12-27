import { rgb } from './pal.js';
import { fbm, noise, clamp, smooth, mix, ramp, rng } from './noise.js';
import { isLand } from './land.js';
export const TW = 512, TH = 256;
const c = (s) => s.split(' ').map(k => rgb(k.slice(0, -1), +k.slice(-1)));
const ridge = v => 1 - Math.abs(v * 2 - 1);

// km across, one turn, one year. `spin` is the direction and rough speed on screen. Moons: name, distance and size on screen (planet radii), days, texture.
export const PLANETS = [
  { id: 'mercury', name: 'Mercury', km: 4879, day: '59 days', year: '88 days', tilt: 0, spin: .25, atmo: null, note: 'Small, airless and covered in craters. Its noon would melt lead and its night is colder than any on Earth.', moons: [] },
  { id: 'venus', name: 'Venus', km: 12104, day: '243 days, backwards', year: '225 days', tilt: 3, spin: -.2, atmo: [rgb('gold', 6), .07], note: 'The hottest planet. What you see is cloud, the ground is always hidden.', moons: [] },
  { id: 'earth', name: 'Earth', km: 12742, day: '23 h 56 min', year: '365 days', tilt: 23.4, spin: 1, atmo: [rgb('ice', 1), .09], note: 'Turn to the night side to see the cities.', moons: [['Moon', 2.7, .2, 27.3, 'moon']] },
  { id: 'mars', name: 'Mars', km: 6779, day: '24 h 37 min', year: '687 days', tilt: 25.2, spin: 1, atmo: [rgb('sand', 4), .04], note: 'Rust, dust and two caps of ice.', moons: [['Phobos', 1.6, .03, .32, 'moon'], ['Deimos', 2.4, .02, 1.26, 'moon']] },
  { id: 'jupiter', name: 'Jupiter', km: 139820, day: '9 h 56 min', year: '11.9 years', tilt: 3.1, spin: 1.7, atmo: [rgb('ice', 1), .05], note: 'The red spot is a storm wider than the Earth. Watch for the shadows of the moons.', moons: [['Io', 1.6, .055, 1.77, 'io'], ['Europa', 2.05, .048, 3.55, 'europa'], ['Ganymede', 2.6, .075, 7.15, 'moon'], ['Callisto', 3.2, .07, 16.7, 'callisto']] },
  { id: 'saturn', name: 'Saturn', km: 116460, day: '10 h 33 min', year: '29.5 years', tilt: 26.7, spin: 1.6, atmo: [rgb('gold', 6), .04], ring: 'saturn', note: 'The rings are ice, wide as a planet and in most places only about ten metres thick.', moons: [['Rhea', 2.65, .035, 4.5, 'europa'], ['Titan', 3.3, .08, 15.9, 'titan']] },
  { id: 'uranus', name: 'Uranus', km: 50724, day: '17 h 14 min, on its side', year: '84 years', tilt: 82, spin: -1.1, atmo: [rgb('teal', 4), .06], ring: 'uranus', note: 'It lies on its side, so each pole has 42 years of day and 42 of night.', moons: [['Titania', 2.6, .04, 8.7, 'moon']] },
  { id: 'neptune', name: 'Neptune', km: 49244, day: '16 h 6 min', year: '165 years', tilt: 28.3, spin: 1.1, atmo: [rgb('ice', 1), .08], note: 'The windiest planet. It has gone round the Sun only once since it was found, in 1846.', moons: [['Triton', 2.4, .06, -5.9, 'europa']] },
  { id: 'pluto', name: 'Pluto', km: 2377, day: '6.4 days, backwards', year: '248 years', tilt: 58, spin: -.3, atmo: [rgb('ice', 1), .025], note: 'A dwarf planet, smaller than our Moon, with a heart of frozen nitrogen. Its moon Charon is half as wide as it is.', moons: [['Charon', 2.2, .51, 6.4, 'charon']] },
];

// Rings: for a distance in planet radii, how solid (0-1) and how bright.
export const RINGS = {
  saturn: { from: 1.24, to: 2.27, at(r) {
    if (r < 1.24 || r > 2.27) return null;
    const g = noise(r * 60, 1, 1) * .5 + noise(r * 140, 5, 1) * .5;
    if (r < 1.53) return [.28 + g * .2, mix(rgb('grey', 2), rgb('grey', 4), g)];
    if (r < 1.95) return [.97, ramp(c('sand4 sand5 sand6 gold7 sand6'), g * 1.1)];
    if (r < 2.03) return [.1, rgb('grey', 3)];
    if (r > 2.2 && r < 2.225) return null;
    return [.85, ramp(c('grey3 grey4 grey5 grey6'), g)];
  } },
  uranus: { from: 1.6, to: 2.02, at(r) { return Math.abs(r - 2) < .018 ? [.9, rgb('grey', 5)] : Math.abs(r - 1.78) < .01 || Math.abs(r - 1.65) < .008 ? [.5, rgb('grey', 3)] : null; } },
};

function craters(seed, n, big = .22) {
  const r = rng(seed), l = [];
  for (let i = 0; i < n; i++) { const z = r() * 2 - 1, a = r() * 6.283, s = Math.sqrt(1 - z * z); l.push([s * Math.cos(a), s * Math.sin(a), z, .02 + big * r() ** 7 + .025 * r(), r()]); }
  let row = 9, near = l; // a map is painted row by row, so only the craters that reach this row matter
  return (x, y, z) => {
    if (z !== row) { row = z; near = l.filter(q => Math.abs(q[2] - z) < q[3] * 1.31); }
    let v = 0;
    for (const [a, b, d, R, k] of near) {
      const q = (x - a) ** 2 + (y - b) ** 2 + (z - d) ** 2; if (q > R * R * 1.7) continue;
      const t = Math.sqrt(q) / R; v += t < .82 ? -.14 + (x - a + z - d) / R * .1 : t < 1.05 ? .2 : .05 * (1 - (t - 1.05) / .25);
      if (t < .14 && R > .06) v += .22; if (k > .93) v += .05;
    }
    return v;
  };
}
const spot = (lon, lat, a, b, w, h) => { let d = lon - a; d -= Math.round(d / 360) * 360; return Math.hypot(d * Math.cos(lat * .01745) / w, (lat - b) / h); };
const bands = (list, lat) => { for (let i = 1; i < list.length; i++) if (lat > list[i][0]) { const a = list[i - 1], b = list[i]; return mix(b[1], a[1], smooth(.25, .75, (lat - b[0]) / (a[0] - b[0]))); } return list.at(-1)[1]; };

const J = [[90, 'grey3'], [62, 'sand2'], [48, 'sand5'], [40, 'sand3'], [34, 'sand6'], [24, 'sand7'], [19, 'sand2'], [9, 'sand3'], [6, 'sand7'], [-5, 'gold7'], [-8, 'sand3'], [-17, 'sand2'], [-21, 'sand6'], [-31, 'sand7'], [-36, 'sand4'], [-42, 'sand6'], [-50, 'sand3'], [-62, 'sand2'], [-90, 'grey3']].map(([a, k]) => [a, c(k)[0]]);
const S = [[90, 'gold3'], [72, 'sand4'], [60, 'sand5'], [48, 'sand6'], [40, 'sand5'], [28, 'gold6'], [18, 'sand5'], [10, 'gold7'], [-10, 'gold6'], [-20, 'sand5'], [-34, 'sand6'], [-50, 'sand5'], [-90, 'sand4']].map(([a, k]) => [a, c(k)[0]]);
const CITIES = [[-75, 40, 9], [-87, 41, 8], [-96, 32, 8], [-119, 35, 6], [-99, 19, 6], [-46, -23, 7], [-58, -34, 4], [5, 50, 11], [18, 50, 9], [-3, 40, 6], [12, 43, 6], [31, 30, 4], [6, 7, 6], [28, -26, 4], [38, 55, 6], [77, 28, 9], [77, 14, 8], [89, 24, 6], [116, 38, 9], [120, 31, 7], [113, 24, 6], [128, 36, 5], [138, 36, 7], [101, 14, 4], [107, -7, 5], [151, -34, 4], [145, -38, 4], [52, 30, 6], [-38, -9, 5], [-74, 5, 4]];

const PAINT = {
  mercury: () => { const k = craters(5, 420, .2); return (x, y, z) => ramp(c('grey1 grey2 grey3 grey4 grey5 sand5 grey7'), .36 + fbm(x * 4, y * 4, z * 4) * .55 + k(x, y, z)); },
  moon: () => {
    const k = craters(8, 380, .13), M = [[-20, 35, 20, 15], [18, 28, 12, 11], [30, 8, 14, 11], [52, 16, 8, 8], [-52, 10, 20, 26], [-38, -23, 9, 9], [-15, -20, 13, 8], [48, -4, 13, 9], [34, -15, 7, 7]];
    return (x, y, z, lon, lat) => { let m = 9; for (const q of M) m = Math.min(m, spot(lon, lat, ...q)); m += (fbm(x * 6, y * 6, z * 6) - .5) * .7; return ramp(c('grey2 grey3 grey4 grey5 grey6 grey7'), .42 + fbm(x * 5, y * 5, z * 5) * .45 - .32 * (1 - smooth(.75, 1.15, m)) + k(x, y, z) * .9 + .3 * smooth(.45, .1, spot(lon, lat, -11, -43, 9, 9))); };
  },
  pluto: () => { const k = craters(31, 130, .07); return (x, y, z, lon, lat) => {
    const j = fbm(x * 5, y * 5, z * 5, 5) - .5, u = lon / 25, v = (lat - 8) / 25, heart = Math.hypot(u, v - .55 * Math.sqrt(Math.abs(u))) + j * .35;
    if (heart < 1) return ramp(c('sand7 ice5 sand7 sand6'), .45 + j * 1.5 + (u > 0 ? .3 : 0));
    const dark = smooth(1.2, .8, Math.min(spot(lon, lat, -75, -8, 42, 11), spot(lon, lat, 95, -6, 38, 10)) + j * 1.3);
    return ramp(c('sand0 sand1 sand2 sand4 sand5 sand6 sand7'), .66 + j * .8 + (lat > 58 ? .1 : 0) - dark * .62 + k(x, y, z) * .7);
  }; },
  charon: () => { const k = craters(41, 200, .09); return (x, y, z, lon, lat) => { const n = fbm(x * 4, y * 4, z * 4), v = .3 + n * .55 + k(x, y, z) * .8 - (Math.abs(lat + 4 + n * 9) < 2.5 ? .25 : 0); return lat > 58 + n * 20 ? ramp(c('sand0 sand1 sand2 sand3'), v) : ramp(c('grey2 grey3 grey4 grey5 grey6'), v); }; },
  comet: () => { const k = craters(51, 90, .16); return (x, y, z) => ramp(c('grey0 grey1 gold0 grey2 grey3 grey4'), .12 + fbm(x * 4, y * 4, z * 4) * .75 + k(x, y, z)); },
  callisto: () => { const k = craters(21, 500, .08); return (x, y, z) => ramp(c('gold0 sand0 grey2 grey3 grey5 grey7'), .2 + fbm(x * 4, y * 4, z * 4) * .5 + Math.max(0, k(x, y, z)) * 2); },
  europa: () => (x, y, z) => { const w = fbm(x * 3, y * 3, z * 3); return ramp(c('sand3 sand5 sand6 sand7 ice5 ice5'), .85 - smooth(.93, 1, ridge(fbm(x * 3 + w, y * 3, z * 3 + w, 3))) * .7 - smooth(.55, .75, w) * .3); },
  io: () => { const k = craters(3, 60, .1); return (x, y, z) => { const v = k(x, y, z); return v < -.05 ? rgb('fire', 0) : ramp(c('gold3 gold4 gold5 gold6 gold7 gold5'), fbm(x * 4, y * 4, z * 4) * 1.4 - .2 + v); }; },
  titan: () => (x, y, z, lon, lat) => ramp(c('gold3 gold4 gold5 gold4'), .4 + lat / 260 + (fbm(x * 2, y * 2, z * 5) - .5) * .3),
  venus: () => (x, y, z, lon, lat) => {
    const w = fbm(x * 2, y * 2, z * 4), a = Math.abs(lat) * .045, q = Math.cos(lon * .01745 + a), s = Math.sin(lon * .01745 + a);
    return ramp(c('sand3 gold3 sand4 sand5 gold6 gold7 sand7'), fbm(q * 1.6 + w, s * 1.6 + w, z * 7, 5) * 1.5 - .22);
  },
  earth: () => (x, y, z, lon, lat) => {
    const j = fbm(x * 9, y * 9, z * 9, 3) - .5, j2 = fbm(x * 14 + 5, y * 14, z * 14, 3) - .5, L = lon + j * 7, T = lat + j2 * 6, al = Math.abs(lat) + j * 14;
    if (!isLand(L, T)) {
      if (al > 78) return rgb('ice', 4);
      const near = isLand(L + 3, T) || isLand(L - 3, T) || isLand(L, T + 3) || isLand(L, T - 3);
      return near ? rgb('ice', 0) : mix(rgb('sea', 0), rgb('sea', 2), clamp(.55 + j * 1.6 - al / 200));
    }
    if (lat < -60 || al > 76 || (lon > -60 && lon < -20 && lat > 60 && j2 < .2)) return mix(rgb('ice', 4), rgb('ice', 5), clamp(.5 + j * 3));
    let dry = 0; for (const q of [[8, 23, 32, 9], [45, 23, 14, 9], [62, 33, 14, 8], [95, 41, 20, 6], [133, -25, 15, 8], [-110, 33, 9, 8], [-70, -23, 5, 9], [-68, -44, 5, 7], [19, -24, 7, 6]]) dry = Math.max(dry, smooth(1.35, .7, spot(lon, lat, ...q) + j));
    let g = ramp(c('leaf1 leaf0 leaf1 leaf2 leaf3 leaf2 leaf1 leaf1 leaf0 leaf1 grey4 grey6'), al / 76);
    g = mix(g, mix(rgb('sand', 4), rgb('sand', 6), clamp(.5 + j2 * 2.5)), dry);
    for (const q of [[86, 32, 13, 4], [-71, -20, 3, 22], [-111, 45, 5, 12], [9, 46, 5, 2]]) if (spot(lon, lat, ...q) + j2 * 1.5 < .9) g = mix(rgb('sand', 3), rgb('grey', 7), clamp(.5 + j2 * 4));
    return g;
  },
  mars: () => {
    const k = craters(12, 160, .1), j2 = (x, y, z) => Math.abs(fbm(x * 16, y * 16, z * 16, 2) - .5) * 14;
    return (x, y, z, lon, lat) => {
      const n = fbm(x * 3, y * 3, z * 3, 5), j = (n - .5) * 1.4;
      if (lat > 80 + j * 14 || lat < -82 + j * 12) return rgb('ice', n > .5 ? 5 : 4);
      let dk = 0; for (const q of [[70, 8, 11, 17], [20, -5, 34, 8], [-40, 45, 32, 11], [140, -20, 42, 11], [-85, -26, 13, 8], [-20, -35, 24, 8]]) dk = Math.max(dk, smooth(1.3, .6, spot(lon, lat, ...q) + j));
      let v = .3 + n * .7 - dk * .42 + k(x, y, z) * .4;
      const canyon = Math.abs(lat + 9 + Math.sin(lon * .09) * 3 + j * 5); if (lon > -98 && lon < -38 && canyon + j2(x, y, z) < 2.6) v -= .4;
      for (const [a, b, s] of [[-134, 18, 7], [-113, 1, 3.5], [-104, 11, 3.5], [-120, -9, 3.5]]) { const d = spot(lon, lat, a, b, s, s); if (d < 1) v += d < .2 ? -.3 : .22 * (1 - d) + .05; }
      return ramp(c('gold0 sand0 sand1 gold2 sand3 gold3 sand4 sand5'), v);
    };
  },
  jupiter: () => (x, y, z, lon, lat) => {
    const e = spot(lon, lat, 20, -22, 15, 8.5), a = e < 2.2 ? (2.2 - e) * 1.6 : 0, w = fbm(x * 5 + a, y * 5 - a, z * 11, 4) - .5, w2 = fbm(x * 9 + w * 5, y * 9 - w * 4, z * 26 + w * 3, 4) - .5;
    if (e + w2 * .25 < 1) return ramp(c('fire2 fire3 fire2 sand3 fire2'), e + w2 * .7);
    let col = bands(J, lat + (w * 9 + w2 * 8) * (lat < 5 && lat > -5 ? .4 : 1) + (e < 1.9 ? (1.9 - e) * -6 : 0));
    if (e < 1.35) col = mix(rgb('sand', 7), col, smooth(1, 1.35, e));
    for (let i = 0; i < 6; i++) { const o = spot(lon, lat, i * 27 - 150, -34 - i % 2, 4, 2.3); if (o < 1) col = rgb('sand', 7); }
    return mix(col, w2 > 0 ? rgb('sand', 7) : rgb('sand', 0), clamp(Math.abs(w2) * 1.5 - .06));
  },
  saturn: () => (x, y, z, lon, lat) => { const w = fbm(x * 2, y * 2, z * 16) - .5; return mix(bands(S, lat + w * 5), w > 0 ? rgb('gold', 7) : rgb('sand', 3), Math.abs(w) * .55); },
  uranus: () => (x, y, z, lon, lat) => ramp(c('teal3 teal4 teal4 teal5 ice4'), .3 + lat / 240 + (fbm(x * 1.5, y * 1.5, z * 9) - .5) * .4),
  neptune: () => (x, y, z, lon, lat) => {
    const w = fbm(x * 3, y * 3, z * 11) - .5, e = spot(lon, lat, 10, -20, 13, 6.5) + w * .4;
    if (e < 1) return mix(rgb('night', 4), rgb('ice', 0), smooth(.5, 1, e));
    if ((e < 1.35 && lat < -23) || (ridge(fbm(x * 2, y * 2, z * 26, 3)) > .986 && w > .02 && Math.abs(lat) < 55)) return rgb('ice', 4);
    return ramp(c('night6 ice0 ice0 ice1 ice2'), .5 + w * 1.3 + Math.sin(lat * .11) * .15);
  },
  // Not a picture: how hot each part of a star's surface is.
  star: () => (x, y, z) => { const g = 1 - ridge(fbm(x * 9, y * 9, z * 9, 3)), s = fbm(x * 3 + 9, y * 3, z * 3, 4), v = clamp(.62 + (fbm(x * 16, y * 16, z * 16, 2) - .5) * .7 + g * .25 - smooth(.66, .74, s) * .75 + smooth(.4, .28, s) * .25) * 255; return [v, v, v]; },
};

const cache = {};
/** An equirectangular map, 512 x 256, painted the first time it is asked for. */
export function texture(id) {
  if (cache[id]) return cache[id];
  const f = PAINT[id](), map = new Uint8Array(TW * TH * 3), t = cache[id] = { map };
  if (id === 'earth') { t.cloud = new Uint8Array(TW * TH); t.city = new Uint8Array(TW * TH); }
  const r = rng(77);
  for (let v = 0, i = 0; v < TH; v++) {
    const lat = 90 - (v + .5) / TH * 180, z = Math.sin(lat * Math.PI / 180), s = Math.cos(lat * Math.PI / 180);
    for (let u = 0; u < TW; u++, i++) {
      const lon = (u + .5) / TW * 360 - 180, x = s * Math.cos(lon * Math.PI / 180), y = s * Math.sin(lon * Math.PI / 180), col = f(x, y, z, lon, lat);
      map[i * 3] = col[0]; map[i * 3 + 1] = col[1]; map[i * 3 + 2] = col[2];
      if (t.cloud) {
        const w = fbm(x * 2.5, y * 2.5, z * 4), belt = .06 * Math.cos(lat * .105) + (Math.abs(lat) > 45 ? .04 : 0);
        t.cloud[i] = 255 * smooth(.52, .66, fbm(x * 3 + w * 2.4, y * 3 - w * 2, z * 7 + w, 5) + belt);
        if (isLand(lon, lat)) { let q = .012; for (const [a, b, k] of CITIES) q = Math.max(q, .6 * smooth(1.5, 0, spot(lon, lat, a, b, k * 1.3, k))); if (r() < q) t.city[i] = 120 + r() * 135; }
      }
    }
  }
  return t;
}
