// node tools/share.mjs [out]: the picture shown when the link is shared, 1200 x 630.
import { writeFileSync } from 'node:fs';
import { SCENES } from '../js/scenes.js';
import { frame, P } from '../js/pal.js';
import { png } from './png.mjs';
const F = {
  W: '11...11 11...11 11...11 11...11 11.1.11 11.1.11 1111111 111.111 11...11', E: '1111111 1111111 11..... 11..... 111111. 11..... 11..... 1111111 1111111',
  B: '111111. 1111111 11...11 11...11 111111. 11...11 11...11 1111111 111111.', G: '.11111. 1111111 11...11 11..... 11.1111 11.1111 11...11 1111111 .11111.',
  A: '.11111. 1111111 11...11 11...11 1111111 1111111 11...11 11...11 11...11', L: '11..... 11..... 11..... 11..... 11..... 11..... 11..... 1111111 1111111',
  X: '11...11 11...11 .11.11. .11111. ..111.. .11111. .11.11. 11...11 11...11', Y: '11...11 11...11 11...11 .11.11. .11111. ..111.. ..111.. ..111.. ..111..',
  '-': '....... ....... ....... ....... .11111. .11111. ....... ....... .......',
};
const fb = frame(240, 126), S = SCENES.galaxy, word = 'WEB-GALAXY', k = 2;
S.draw(fb, { ...S.home, pitch: .29, yaw: -1.9, zoom: .98, at: [0, 0, 0] }, 20, null, 0);
const x0 = (fb.W - (word.length * 8 - 1) * k) / 2 | 0, y0 = 102;
const each = f => [...word].forEach((c, n) => F[c].split(' ').forEach((r, j) => [...r].forEach((v, i) => v === '1' && f(x0 + (n * 8 + i) * k, y0 + j * k, j))));
const box = (x, y, w, c) => { for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) if (y + j < fb.H) fb.idx[(y + j) * fb.W + x + i] = c; };
each((x, y) => box(x - 2, y - 2, k + 4, 0));
each((x, y, j) => box(x, y, k, j < 3 ? P.ice[5] : j < 6 ? P.gold[6] : P.gold[5]));
writeFileSync(process.argv[2] || 'media/share.png', png(fb, 5));
