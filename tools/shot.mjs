// node tools/shot.mjs out.png scene [t=20] [scale=3] [W=320] [H=200] [key=value ...]: a still, without a browser. Keys: yaw, pitch, zoom.
import { writeFileSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';
import { SCENES } from '../js/scenes.js';
import { frame, PAL } from '../js/pal.js';
const [out, id = 'galaxy', t = 20, k = 3, W = 320, H = 200, ...set] = process.argv.slice(2), S = SCENES[id], fb = frame(+W, +H);
const v = { ...S.home, ...S.arrive, at: [0, 0, 0], ...Object.fromEntries(set.map(s => s.split('=')).map(([a, b]) => [a, +b])) };
S.draw(fb, v, +t, null, Date.now());
const w = W * k, h = H * k, raw = Buffer.alloc((w + 1) * h);
for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw[y * (w + 1) + 1 + x] = fb.idx[(y / k | 0) * W + (x / k | 0)];
const chunk = (n, d) => { const b = Buffer.concat([Buffer.from(n), d]), l = Buffer.alloc(4), c = Buffer.alloc(4); l.writeUInt32BE(d.length); c.writeUInt32BE(crc32(b)); return Buffer.concat([l, b, c]); };
const head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 3;
writeFileSync(out, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('PLTE', Buffer.from(PAL.flat())), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
