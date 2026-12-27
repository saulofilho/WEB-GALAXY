// node tools/shot.mjs out.png scene [t=20] [scale=3] [W=320] [H=200] [key=value ...]: a still, without a browser. Keys: yaw, pitch, zoom.
import { writeFileSync } from 'node:fs';
import { SCENES } from '../js/scenes.js';
import { frame } from '../js/pal.js';
import { png } from './png.mjs';
const [out, id = 'galaxy', t = 20, k = 3, W = 320, H = 200, ...set] = process.argv.slice(2), S = SCENES[id], fb = frame(+W, +H);
S.draw(fb, { ...S.home, ...S.arrive, at: [0, 0, 0], ...Object.fromEntries(set.map(s => s.split('=')).map(([a, b]) => [a, +b])) }, +t, null, Date.now());
writeFileSync(out, png(fb, +k));
