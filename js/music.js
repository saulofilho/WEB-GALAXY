// The music: slow chords and a few bells, made live with Web Audio. Each place has its own chords.
import { rng, clamp } from './noise.js';
const LOOPS = { // MIDI notes, lowest first
  galaxy: [[38, 57, 64, 66], [43, 57, 62, 66], [35, 54, 62, 69], [40, 55, 62, 66]],
  stars: [[50, 57, 64, 69], [47, 57, 62, 66], [43, 59, 66, 69], [45, 57, 62, 64]],
  system: [[38, 53, 57, 64], [34, 53, 57, 62], [41, 55, 60, 64], [36, 55, 62, 64]],
};
const MOODS = { warm: [[0, 19, 23, 28], [5, 17, 24, 28]], cold: [[0, 19, 22, 27], [-4, 19, 24, 27]], giant: [[0, 12, 19, 26], [-2, 10, 17, 24]] };
const WORLDS = { mercury: [45, 'cold'], venus: [44, 'warm'], earth: [43, 'warm'], mars: [41, 'cold'], jupiter: [36, 'giant'], saturn: [38, 'giant'], uranus: [39, 'cold'], neptune: [34, 'cold'], pluto: [40, 'cold'], halley: [47, 'cold'] };
/** The chords of a place. Big stars are low, small ones high; hot ones are cold in mood. */
export function chords(s) {
  if (LOOPS[s.id]) return LOOPS[s.id];
  const [root, mood] = WORLDS[s.id] || [Math.round(clamp(49 - 4.5 * Math.log10(s.star.size), 34, 53)), s.star.temp > 7500 ? 'cold' : 'warm'];
  return MOODS[mood].map(c => c.map(n => n + root));
}
export const PLANET_NOTE = { mercury: 86, venus: 81, earth: 79, mars: 77, jupiter: 69, saturn: 65, uranus: 62, neptune: 57, pluto: 50 };
const hz = n => 440 * 2 ** ((n - 69) / 12), BAR = 13;

export function band(ctx, seed = 7) {
  const r = rng(seed), out = ctx.createGain(), dry = ctx.createGain(), wet = ctx.createConvolver(), send = ctx.createGain(), squash = ctx.createDynamicsCompressor();
  const N = ctx.sampleRate * 5, room = ctx.createBuffer(2, N, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = room.getChannelData(c); let lp = 0; for (let i = 0; i < N; i++) { const t = i / N; lp += ((r() * 2 - 1) - lp) * (.5 - .42 * t); d[i] = lp * (1 - t) ** 3.2 * Math.min(1, i / 900); } }
  wet.buffer = room; dry.gain.value = .55; send.gain.value = .9; out.gain.value = 0;
  squash.threshold.value = -16; squash.ratio.value = 4; squash.attack.value = .02; squash.release.value = .4;
  dry.connect(squash); send.connect(wet); wet.connect(squash); squash.connect(out); out.connect(ctx.destination);
  let list = null, bar = 0, next = 0, chime = 0, pads = [], now = [];

  function pad(notes, t) {
    const bus = ctx.createGain(), low = ctx.createBiquadFilter(), len = BAR + 6; bus.connect(dry); bus.connect(send);
    low.type = 'lowpass'; low.Q.value = .4; low.connect(bus);
    low.frequency.setValueAtTime(320, t); low.frequency.linearRampToValueAtTime(900 + r() * 700, t + BAR * .55); low.frequency.linearRampToValueAtTime(300, t + len);
    notes.forEach((n, i) => {
      const g = ctx.createGain(), p = ctx.createStereoPanner(), top = i ? .05 : .085, a = 4 + r() * 2; p.pan.value = i ? (i % 2 ? -.5 : .5) : 0;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(top, t + a); g.gain.setValueAtTime(top, t + BAR - 1); g.gain.linearRampToValueAtTime(0, t + len); g.connect(p); p.connect(low);
      for (const [cents, type] of i ? [[-6, 'sawtooth'], [6 + r() * 3, 'triangle']] : [[0, 'triangle'], [4, 'sine']]) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = hz(n); o.detune.value = cents; o.connect(g); o.start(t); o.stop(t + len); }
    });
    pads.push({ bus, end: t + len }); pads = pads.filter(p => p.end > t - 1);
  }
  /** A small bell. */
  function bell(note, t = ctx.currentTime, loud = 1, pan = 0) {
    const f = hz(note), car = ctx.createOscillator(), mod = ctx.createOscillator(), depth = ctx.createGain(), g = ctx.createGain(), p = ctx.createStereoPanner(), len = 3.5;
    car.frequency.value = f; mod.frequency.value = f * 3.5; depth.gain.setValueAtTime(f * 1.1, t); depth.gain.exponentialRampToValueAtTime(f * .02, t + .9);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.075 * loud, t + .006); g.gain.exponentialRampToValueAtTime(.0002, t + len); p.pan.value = pan;
    mod.connect(depth); depth.connect(car.frequency); car.connect(g); g.connect(p); p.connect(dry); p.connect(send);
    car.start(t); mod.start(t); car.stop(t + len); mod.stop(t + len);
  }
  return {
    out, bell,
    place(s) {
      const t = ctx.currentTime; for (const p of pads) p.bus.gain.setTargetAtTime(0, t, 1.1);
      list = chords(s); bar = 0; next = t + .05; chime = t + 3 + r() * 2;
    },
    /** Writes the music down as far as `until`. */
    pump(until) {
      if (!list) return;
      if (next < ctx.currentTime) next = ctx.currentTime + .05;
      while (next < until) { now = list[bar++ % list.length]; pad(now, next); next += BAR; }
      if (chime < ctx.currentTime) chime = ctx.currentTime + 1;
      while (chime < until) { bell(now[1 + r() * (now.length - 1) | 0] + (r() < .35 ? 24 : 12), chime, .35 + r() * .5, r() * 1.4 - .7); chime += r() < .25 ? .42 : 2.5 + r() * 5; }
    },
  };
}
