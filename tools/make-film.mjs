// node tools/make-film.mjs [still seconds ...]: the film, 1920 x 1080 at 60 frames, into build/film/. Needs ffmpeg and Chrome.
// With numbers, it only writes stills of those seconds.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, normalize, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SCENES } from '../js/scenes.js';
import { frame, PAL, P } from '../js/pal.js';
import { fall, dissolve } from '../js/fall.js';
import { SHOTS, FALL, LENGTH, CAPTIONS, LABELS, TITLE, LINK, date } from './film-script.mjs';
import { png } from './png.mjs';
import { logo } from './logo.mjs';
const root = fileURLToPath(new URL('..', import.meta.url)), out = join(root, 'build/film'), stills = process.argv.slice(2).map(Number);
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', W = 384, H = 216, FPS = 60;
mkdirSync(out, { recursive: true });

async function sound() {
  const got = {}, TYPES = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.woff': 'font/woff' };
  let done, fail; const all = new Promise((a, b) => { done = a; fail = b; });
  const server = createServer((q, a) => {
    if (q.method === 'POST') { const l = []; q.on('data', d => l.push(d)); q.on('end', () => { a.end(); got[q.url] = Buffer.concat(l); if (q.url === '/error') fail(new Error(got[q.url])); if (got['/sound'] && got['/words']) done(); }); return; }
    const f = join(root, normalize(new URL(q.url, 'http://x').pathname)); if (!f.startsWith(root) || !existsSync(f) || !TYPES[extname(f)]) { a.writeHead(404).end(); return; }
    a.writeHead(200, { 'content-type': TYPES[extname(f)] }).end(readFileSync(f));
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const chrome = spawn(CHROME, ['--headless=new', '--no-first-run', '--use-mock-keychain', `--user-data-dir=${mkdtempSync(join(tmpdir(), 'web-galaxy-'))}`, `http://127.0.0.1:${server.address().port}/tools/film-sound.html`], { stdio: 'ignore' });
  const late = setTimeout(() => fail(new Error('Chrome did not answer in 60 seconds')), 60000);
  try { await all; } finally { clearTimeout(late); chrome.kill(); server.close(); server.closeAllConnections(); }
  writeFileSync(join(out, 'sound.f32'), got['/sound']); writeFileSync(join(out, 'words.json'), got['/words']);
}
if (!stills.length || !existsSync(join(out, 'words.json'))) await sound();
const words = JSON.parse(readFileSync(join(out, 'words.json'))), A = frame(W, H), B = frame(W, H), F = frame(W, H);

function write(w, x, y, col, part = 1) {
  const { rows, wide } = words[w], to = wide * part; x = Math.round(x); y = Math.round(y);
  const dots = f => rows.forEach((r, j) => [...r].forEach((v, i) => { if (v === '1' && i < to) f(x + i, y + j); }));
  const set = (a, b, c) => { if (a >= 0 && a < W && b >= 0 && b < H) F.idx[b * W + a] = c; };
  dots((a, b) => { for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) set(a + i, b + j, 0); }); dots((a, b) => set(a, b, col));
}
function draw(t) {
  const n = SHOTS.findLastIndex(s => t >= s.at), s = SHOTS[n], u = t - s.at, view = (s, u) => ({ at: [0, 0, 0], ...s.cam(u) }), ms = date(t), found = {}, ui = { label: (p, w) => { found[w] = p; } };
  if (n && u < FALL) {
    const o = SHOTS[n - 1], S = SCENES[o.id], N = SCENES[s.id], to = S.where ? S.where(s.id, ms) : N.star && o.id === 'stars' ? N.star.pos : S.focus(t), [a, b] = fall(u / FALL, s.dir, view(o, t - o.at), view(s, u), to);
    S.draw(A, a, t, null, ms); N.draw(B, b, t, null, ms); dissolve(u / FALL, A, B, (i, c) => { F.idx[i] = c; });
  } else { SCENES[s.id].draw(A, view(s, u), t, ui, ms); F.idx.set(A.idx); }
  for (const [a, b, w] of LABELS) if (t >= a && t < b && found[w]) write(w, Math.min(W - words[w].wide - 6, w === 'You are here' ? found[w][0] - words[w].wide / 2 : found[w][0] - 4), Math.min(H - 26, found[w][1] + 1), P.gold[6], (t - a) / .35);
  for (const [a, b, big, small] of CAPTIONS) if (t >= a && t < b) { const y = H - (small ? 62 : 44); write(big, 16, y, P.ice[5], (t - a) / .45); if (small && t > a + .4) write(small, 17, y + 32, P.gold[6], (t - a - .4) / .6); }
  if (t >= TITLE) { logo(F, 170, 2, (t - TITLE) / .06 | 0); if (t > TITLE + .9) write(LINK, (W - words[LINK].wide) / 2, 189, P.ice[3], (t - TITLE - .9) / .7); }
}
if (stills.length) for (const t of stills) { draw(t); writeFileSync(join(out, `still-${t}.png`), png(F, 2)); }
else {
  const rgb = Buffer.alloc(W * H * 3), file = join(out, 'web-galaxy-film.mp4');
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${W}x${H}`, '-r', FPS, '-i', '-', '-f', 'f32le', '-ar', '48000', '-ac', '2', '-i', join(out, 'sound.f32'),
    '-vf', 'scale=1920:1080:flags=neighbor:out_color_matrix=bt709,format=yuv420p', '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000', '-c:v', 'libx264', '-preset', 'fast', '-crf', '16', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', '-t', LENGTH, file], { stdio: ['pipe', 'inherit', 'inherit'] });
  const end = new Promise((a, b) => ff.on('close', c => c ? b(new Error('ffmpeg ' + c)) : a()));
  for (let f = 0; f < LENGTH * FPS; f++) { draw(f / FPS); PAL.length && F.idx.forEach((c, i) => { const p = PAL[c]; rgb[i * 3] = p[0]; rgb[i * 3 + 1] = p[1]; rgb[i * 3 + 2] = p[2]; }); if (!ff.stdin.write(Buffer.from(rgb))) await new Promise(r => ff.stdin.once('drain', r)); }
  ff.stdin.end(); await end; console.log(file);
}
