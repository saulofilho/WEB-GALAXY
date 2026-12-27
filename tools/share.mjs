// node tools/share.mjs [out]: the picture shown when the link is shared, 1200 x 630.
import { writeFileSync } from 'node:fs';
import { SCENES } from '../js/scenes.js';
import { frame } from '../js/pal.js';
import { png } from './png.mjs';
import { logo } from './logo.mjs';
const fb = frame(240, 126), S = SCENES.galaxy;
S.draw(fb, { ...S.home, pitch: .29, yaw: -1.9, zoom: .98, at: [0, 0, 0] }, 20, null, 0);
logo(fb, 102);
writeFileSync(process.argv[2] || 'media/share.png', png(fb, 5));
