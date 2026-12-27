// The sky against known dates, and every scene drawn once without a browser.
import assert from 'node:assert/strict';
import { position } from '../js/orbits.js';
import { SCENES } from '../js/scenes.js';
import { frame } from '../js/pal.js';
import { chords } from '../js/music.js';
const seen = (id, ms) => { const a = position(id, ms), e = position('earth', ms); return a.map((v, i) => v - e[i]); };
const apart = (a, b) => Math.acos(a.reduce((s, v, i) => s + v * b[i], 0) / Math.hypot(...a) / Math.hypot(...b)) * 180 / Math.PI;
const sun = ms => position('earth', ms).map(v => -v);
const at = (...d) => Date.UTC(...d);
assert(apart(seen('jupiter', at(2020, 11, 21, 18)), seen('saturn', at(2020, 11, 21, 18))) < .3, 'great conjunction, 21 December 2020');
assert(apart(seen('venus', at(2012, 5, 6, 1, 30)), sun(at(2012, 5, 6, 1, 30))) < .3, 'transit of Venus, 6 June 2012');
assert(apart(seen('mercury', at(2019, 10, 11, 15, 20)), sun(at(2019, 10, 11, 15, 20))) < .3, 'transit of Mercury, 11 November 2019');
assert(apart(seen('mars', at(2018, 6, 27, 5)), sun(at(2018, 6, 27, 5))) > 172, 'Mars opposite the Sun, 27 July 2018');
const eq = sun(at(2026, 2, 20, 14, 46)); assert(Math.abs(Math.atan2(eq[1], eq[0]) * 180 / Math.PI) < .5, 'March equinox 2026');
const far = (id, ms) => Math.hypot(...position(id, ms)), DAY = 86400000;
assert(Math.abs(far('pluto', at(2015, 6, 14)) - 32.9) < .15, 'Pluto when New Horizons flew by');
for (const d of [at(1986, 1, 9), at(2061, 6, 28)]) { let best = 9, day = 0; for (let i = -60; i <= 60; i++) { const r = far('halley', d + i * DAY); if (r < best) { best = r; day = i; } } assert(Math.abs(day) <= 4 && Math.abs(best - .586) < .01, `Halley near the Sun: ${day} days off, ${best} AU`); }
for (let y = 1900; y < 2099; y++) assert(far('halley', at(y, 3, 1)) < 35.2, 'Halley lost in ' + y);
const fb = frame(320, 200);
for (const s of Object.values(SCENES)) { const n = performance.now(); s.draw(fb, { ...s.home, ...s.arrive, at: [0, 0, 0] }, 3, { label() {} }, at(2026, 11, 27)); const first = performance.now() - n, m = performance.now(); s.draw(fb, { ...s.home, ...s.arrive, at: [0, 0, 0] }, 3.1, null, at(2026, 11, 27)); assert(new Set(fb.idx).size > 6, s.id + ' is almost empty'); console.log(s.id.padEnd(18), 'first', first.toFixed(0), 'ms, then', (performance.now() - m).toFixed(1), 'ms'); }
for (const s of Object.values(SCENES)) for (const c of chords(s)) assert(c.length === 4 && c.every((n, i) => n >= 28 && n <= 84 && (!i || n > c[i - 1])), s.id + ' has a bad chord: ' + c);
console.log('ok');
