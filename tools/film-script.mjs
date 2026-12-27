// The film, second by second. Used by the picture (make-film.mjs) and the sound (film-sound.html).
import { clamp, smooth } from '../js/noise.js';
export const LENGTH = 34, FALL = 1.5;
const day = 86400000, go = (a, b, t, secs) => a + (b - a) * smooth(0, 1, clamp(t / secs));
// at: when it starts. dir: how we fall into it. cam: seconds since it started -> view.
export const SHOTS = [
  { at: 0, id: 'galaxy', cam: t => ({ yaw: -1.95 + t * .045, pitch: go(.2, .98, t - .8, 6.2), zoom: .92 + t * .008 }) },
  { at: 7, id: 'stars', dir: 1, cam: t => ({ yaw: .1 + t * .13, pitch: .5 - t * .03, zoom: 1.05 }) },
  { at: 11, id: 'betelgeuse', dir: 1, cam: t => ({ yaw: t * .06, pitch: .1, zoom: .88 }) },
  { at: 14.5, id: 'system', dir: -1, cam: t => ({ yaw: -1.5 + t * .07, pitch: .62 - t * .02, zoom: go(1.5, 2.5, t, 6) }) },
  { at: 21, id: 'jupiter', dir: 1, cam: t => ({ yaw: go(1.3, .7, t, 3.5), pitch: .12, zoom: 1.02, age: 3 + t }) },
  { at: 24, id: 'earth', dir: 0, cam: t => ({ yaw: go(2.75, 1.5, t, 4), pitch: .16, zoom: 1.02, age: 1 + t * 1.4 }) },
  { at: 27, id: 'saturn', dir: 0, cam: t => ({ yaw: go(2.4, .75, t, 4.5), pitch: go(.05, .3, t, 4.5), zoom: go(1.3, .66, t, 4.2), age: t }) },
];
/** The date in the solar system: 1 March 2061, 45 days a second. Halley passes the Sun half way through. */
export const date = t => Date.UTC(2061, 2, 1) + (t - 14.5) * 45 * day;
export const CAPTIONS = [
  [1, 4.6, 'The Milky Way'], [8.4, 10.9, '24 real stars'], [12.4, 14.4, 'Betelgeuse'],
  [16.1, 20.8, 'July 2061', "Halley's Comet comes back"], [22.2, 23.9, 'Jupiter'], [25.2, 26.9, 'Earth'], [28.4, 30.3, 'Saturn'],
];
export const LABELS = [[4.7, 7, 'You are here'], [12.4, 14.4, 'The Sun, to scale']];
export const TITLE = 30.7, LINK = 'saulofilho.github.io/WEB-GALAXY';
