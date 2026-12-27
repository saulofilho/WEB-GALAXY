import { frame, RGBA, bayer8 } from './pal.js';
import { SCENES } from './scenes.js';
import { PLANETS, texture } from './worlds.js';
import { STARS } from './stars.js';
import { clamp, smooth } from './noise.js';
import { band, PLANET_NOTE } from './music.js';
import { position } from './orbits.js';

const $ = s => document.querySelector(s), canvas = $('canvas'), ctx = canvas.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)');
let A, B, img, px, S = 4;
function size() {
  const w = innerWidth, h = innerHeight; S = Math.max(2, Math.round(Math.min(w, h) / 215));
  const W = Math.ceil(w / S), H = Math.ceil(h / S); A = frame(W, H); B = frame(W, H);
  canvas.width = W; canvas.height = H; canvas.style.width = W * S + 'px'; canvas.style.height = H * S + 'px'; img = ctx.createImageData(W, H); px = new Uint32Array(img.data.buffer);
}
addEventListener('resize', size); size();

// ---- sound: nothing exists until the first press
let audio = null, tune = null, sound = false;
async function toggleSound() {
  sound = !sound; $('[data-do=sound]').setAttribute('aria-pressed', sound);
  if (!audio) { audio = new (window.AudioContext || window.webkitAudioContext)(); tune = band(audio, Date.now()); tune.place(now); setInterval(() => { if (sound && audio.state === 'running') tune.pump(audio.currentTime + 2.5); }, 400); }
  if (sound) await audio.resume();
  const g = tune.out.gain, t = audio.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(sound ? .8 : 0, t, sound ? .7 : .25);
  if (!sound) setTimeout(() => { if (!sound) audio.suspend(); }, 1500);
}
document.addEventListener('visibilitychange', () => { if (audio) document.hidden || !sound ? audio.suspend() : audio.resume(); });
// In the solar system every planet rings each time it finishes an eighth of its orbit.
const eighth = {}, rang = {}; let lastRing = 0;
function ringPlanets() {
  for (const p of PLANETS) {
    const [x, y] = position(p.id, ms), k = Math.floor((Math.atan2(y, x) + Math.PI) / Math.PI * 4) % 8, was = eighth[p.id]; eighth[p.id] = k;
    if (was === undefined || was === k || !sound || audio.state !== 'running') continue;
    const n = audio.currentTime; if (n - lastRing < .2 || n - (rang[p.id] || -9) < 1.4) continue;
    lastRing = rang[p.id] = n; tune.bell(PLANET_NOTE[p.id], n, 1.1, clamp(x / Math.hypot(x, y), -1, 1) * .7);
  }
}

// ---- where we are
let now, view, prev = null, t = 0, ms = Date.now(), rate = 0, names = true, touched = false, age = 0;
const start = s => ({ ...s.home, at: [0, 0, 0] });
function go(id, { push = true, cut = false } = {}) {
  const s = SCENES[id]; if (!s || s === now) return;
  const deeper = s.parent === now?.id || (s.star && now?.id === 'stars') || (now?.id === 'galaxy' && s.id !== 'galaxy');
  const side = now?.planet && s.planet || now?.star && s.star;
  prev = now && !cut ? { s: now, v: { ...view, at: [...view.at] }, p: 0, dir: side ? 0 : deeper ? 1 : -1, to: s.planet && now.where ? now.where(s.id, ms) : s.star && now.id === 'stars' ? s.star.pos : now.focus(t) } : null;
  now = s; tune?.place(s); view = start(s); age = 0; touched = false; if (calm.matches && s.arrive) Object.assign(view, { yaw: s.arrive.yaw, pitch: s.arrive.pitch, zoom: s.arrive.zoom });
  if (push && location.hash.slice(1) !== id) history.pushState(null, '', '#' + id);
  panel();
}
const fromHash = () => SCENES[location.hash.slice(1)] ? location.hash.slice(1) : 'galaxy';
addEventListener('popstate', () => go(fromHash(), { push: false }));

// ---- words
const nav = $('#nav'), facts = $('#facts');
const TOP = [['galaxy', 'Galaxy'], ['stars', 'Stars'], ['system', 'Solar system']];
nav.innerHTML = TOP.map(([id, n]) => `<a href="#${id}" data-go="${id}">${id === 'system' ? '<span class="wide">Solar system</span><span class="short">System</span>' : n}</a>`).join('');
const worlds = $('#worlds');
worlds.innerHTML = PLANETS.map(p => `<a href="#${p.id}" data-go="${p.id}">${p.name}</a>`).join('');
let factKey = '';
function showFacts() {
  const f = typeof now.facts === 'function' ? now.facts(ms) : now.facts || [], k = JSON.stringify(f); if (k === factKey) return; factKey = k;
  facts.replaceChildren(...f.map(([a, b]) => { const d = document.createElement('div'), x = document.createElement('dt'), y = document.createElement('dd'); x.textContent = a; y.textContent = b; d.append(x, y); return d; }));
}
function panel() {
  $('h1').textContent = now.name; $('#note').textContent = now.note; showFacts();
  document.title = `${now.name} · WEB-GALAXY`;
  const top = now.planet || now.id === 'sun' ? 'system' : now.star ? 'stars' : now.id;
  nav.querySelectorAll('a').forEach(a => a.dataset.go === top ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  worlds.hidden = top !== 'system';
  worlds.querySelectorAll('a').forEach(a => a.dataset.go === now.id ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  $('#clock').hidden = !now.clock; $('#turn').hidden = !(now.planet || now.star);
}
const LIST = { planet: PLANETS.map(p => p.id), star: STARS.map(s => s.id) };
function step(d) { const l = now.planet ? LIST.planet : now.star ? LIST.star : null; if (l) go(l[(l.indexOf(now.id) + d + l.length) % l.length]); }
const RATES = [['Real time', 0], ['1 day/s', 1], ['1 month/s', 30.4], ['1 year/s', 365.25]];
$('#rates').innerHTML = RATES.map(([n], i) => `<button data-rate="${i}">${n}</button>`).join('');
const setRate = i => { rate = i; document.querySelectorAll('[data-rate]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.rate === i)); };
setRate(1);

document.addEventListener('click', e => {
  const q = e.target.closest('[data-go],[data-rate],[data-do]'); if (!q) return; e.preventDefault();
  if (q.dataset.go) go(q.dataset.go); else if (q.dataset.rate) setRate(+q.dataset.rate);
  else ({ prev: () => step(-1), next: () => step(1), back: () => go(now.parent), today: () => { ms = Date.now(); setRate(0); }, names: toggleNames, sound: toggleSound, save })[q.dataset.do]();
});
function toggleNames() { names = !names; $('[data-do=names]').setAttribute('aria-pressed', names); }
function save() {
  const c = document.createElement('canvas'), k = 4; c.width = canvas.width * k; c.height = canvas.height * k; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(canvas, 0, 0, c.width, c.height);
  c.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `web-galaxy-${now.id}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); });
}

// ---- names on the map: real buttons, moved over the picture
const pool = [], box = $('#labels'); let want = [];
const ui = { label: (p, text, to, rank) => want.push({ x: p[0] * S, y: p[1] * S, text, to, rank }) };
function placeLabels() {
  want.sort((a, b) => b.rank - a.rank); const used = []; let n = 0;
  const edge = $('#panel').getBoundingClientRect(), top = $('header').getBoundingClientRect().bottom, blocked = [edge, ...[...document.querySelectorAll('#tools > div:not([hidden])')].map(e => e.getBoundingClientRect())];
  if (names && !prev) for (const l of want) {
    const w = l.text.length * 8 + 12, x = l.x - w / 2, y = l.y + 4; if (x < 0 || x + w > innerWidth || y < top || y + 24 > innerHeight) continue;
    if (used.some(u => x < u[0] + u[2] && u[0] < x + w && y < u[1] + 22 && u[1] < y + 22) || blocked.some(e => x < e.right && x + w > e.left && y < e.bottom && y + 22 > e.top)) continue;
    used.push([x, y, w]);
    // Each name keeps its own element while it is on screen, so a press never lands on a different one.
    let b = pool.find(q => q.text === l.text) || pool.find(q => !q.live && !q.next); if (!b) { b = { el: document.createElement('button') }; box.append(b.el); pool.push(b); }
    if (b.text !== l.text) { b.text = l.text; b.el.textContent = l.text; if (l.to) b.el.dataset.go = l.to; else delete b.el.dataset.go; b.el.disabled = !l.to; }
    b.next = true; b.el.hidden = false; b.el.style.transform = `translate(${Math.round(l.x)}px,${Math.round(y)}px) translateX(-50%)`;
  }
  for (const b of pool) { b.live = b.next; b.next = false; if (!b.live) b.el.hidden = true; }
}

// ---- hands
const fingers = new Map(); let pinch = 0, over = 0;
function zoom(f) {
  if (prev) return; touched = true; const z = view.zoom * f; view.zoom = clamp(z, now.min, now.max);
  // Pushing on past the end of a scene falls through into the next one.
  if (z !== view.zoom) { over += Math.log(f); if (over > .5 && now.into) { over = 0; go(now.into); } else if (over < -.5 && now.parent) { over = 0; go(now.parent); } } else over = 0;
}
function turn(dx, dy) { touched = true; const r = now.roll || 0, c = Math.cos(r), s = Math.sin(r), x = dx * c - dy * s, y = dy * c + dx * s, k = .006 / Math.max(1, Math.sqrt(view.zoom)); view.yaw -= x * k; view.pitch = clamp(view.pitch + y * k, now.id === 'galaxy' ? .1 : -1.5, 1.52); }
canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; });
canvas.addEventListener('pointermove', e => {
  const f = fingers.get(e.pointerId); if (!f) return; const dx = e.clientX - f[0], dy = e.clientY - f[1]; f[0] = e.clientX; f[1] = e.clientY;
  if (fingers.size === 1) turn(dx, dy); else { const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(d / pinch); pinch = d; }
});
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => { fingers.delete(e.pointerId); pinch = 0; });
canvas.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-clamp(e.deltaY * (e.deltaMode ? 20 : 1), -120, 120) * .0022)); }, { passive: false });
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = { ArrowLeft: () => now.planet || now.star ? step(-1) : turn(-40, 0), ArrowRight: () => now.planet || now.star ? step(1) : turn(40, 0), ArrowUp: () => turn(0, -30), ArrowDown: () => turn(0, 30), '+': () => zoom(1.2), '=': () => zoom(1.2), '-': () => zoom(1 / 1.2), Escape: () => now.parent && go(now.parent), 1: () => go('galaxy'), 2: () => go('stars'), 3: () => go('system'), n: toggleNames, m: toggleSound, s: save }[e.key];
  if (k) { e.preventDefault(); k(); }
});

// ---- time
const MIN = Date.UTC(1800, 0, 2), MAX = Date.UTC(2049, 11, 30), FALL = 1.5, day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
let last = 0, shown = '';
function tick(n) {
  requestAnimationFrame(tick); const dt = Math.min(.05, (n - last) / 1000 || 0); if (n - last < 30) return; last = n;
  t += dt * (calm.matches ? .25 : 1); age += dt; view.age = age; // moons start from the same place on every visit
  if (now.clock) { ms = clamp(ms + dt * 1000 * (RATES[rate][1] ? RATES[rate][1] * 86400 : 1), MIN, MAX); const d = day.format(ms); if (d !== shown) $('#date').textContent = shown = d; ringPlanets(); }
  if (!touched && !calm.matches) {
    const a = now.arrive; if (a && age < a.secs) { const e = smooth(0, 1, age / a.secs); for (const k of ['yaw', 'pitch', 'zoom']) view[k] = now.home[k] + (a[k] - now.home[k]) * e; }
    else if (now.drift) view.yaw += dt * now.drift;
  }
  want = [];
  if (prev) {
    prev.p += dt / (prev.dir && !calm.matches ? FALL : .6); const p = Math.min(1, prev.p), e = p * p * (3 - 2 * p), m = calm.matches ? 0 : prev.dir;
    const a = { ...prev.v, zoom: prev.v.zoom * Math.exp(m * e * 2.6), at: m > 0 ? prev.to.map((q, i) => prev.v.at[i] + (q - prev.v.at[i]) * Math.min(1, e * 1.6)) : prev.v.at }, b = { ...view, zoom: view.zoom * Math.exp(-m * (1 - e) * 1.8) };
    prev.s.draw(A, a, t, null, ms); now.draw(B, b, t, null, ms);
    const cut = smooth(.35, .9, p), { W } = A; for (let i = 0; i < px.length; i++) px[i] = RGBA[bayer8(i % W, i / W | 0) < cut ? B.idx[i] : A.idx[i]];
    if (p >= 1) prev = null;
  } else { now.draw(A, view, t, ui, ms); for (let i = 0; i < px.length; i++) px[i] = RGBA[A.idx[i]]; }
  ctx.putImageData(img, 0, 0); placeLabels();
}
go(fromHash(), { push: false, cut: true });
requestAnimationFrame(tick);
// Paint the planets' maps while nobody is waiting for them.
const todo = [...LIST.planet, 'star', 'moon', 'io', 'europa', 'callisto', 'titan'], idle = window.requestIdleCallback || (f => setTimeout(f, 200));
(function next() { const id = todo.shift(); if (id) idle(() => { texture(id); next(); }); })();
