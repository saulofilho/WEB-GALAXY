// Where the planets are. Mean elements and yearly drift from JPL's "Approximate Positions of the Planets", valid 1800-2050.
// a (AU), e, inclination, mean longitude, perihelion, node (degrees), then degrees of longitude per century.
export const ELEMENTS = {
  mercury: [.38709927, .20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593, 149472.67411175],
  venus: [.72333566, .00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255, 58517.81538729],
  earth: [1.00000261, .01671123, 0, 100.46457166, 102.93768193, 0, 35999.37244981],
  mars: [1.52371034, .0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891, 19140.30268499],
  jupiter: [5.202887, .04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909, 3034.74612775],
  saturn: [9.53667594, .05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448, 1222.49362201],
  uranus: [19.18916464, .04725744, .77263783, 313.23810451, 170.9542763, 74.01692503, 428.48202785],
  neptune: [30.06992276, .00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574, 218.45945325],
  pluto: [39.48211675, .2488273, 17.14001206, 238.92903833, 224.06891629, 110.30393684, 145.20780515],
  // Halley's Comet goes round backwards. Set by its passes of the Sun on 9 February 1986 and 28 July 2061.
  halley: [17.834, .96714, 162.26, 236.02, 169.75, 58.42, 477.07],
};
const D = Math.PI / 180;
export const century = ms => (ms / 86400000 + 2440587.5 - 2451545) / 36525;
function place([a, e, inc, , peri, node], E) {
  const w = (peri - node) * D, n = node * D, i = inc * D, x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const cw = Math.cos(w), sw = Math.sin(w), cn = Math.cos(n), sn = Math.sin(n), ci = Math.cos(i);
  return [(cw * cn - sw * sn * ci) * x + (-sw * cn - cw * sn * ci) * y, (cw * sn + sw * cn * ci) * x + (-sw * sn + cw * cn * ci) * y, sw * Math.sin(i) * x + cw * Math.sin(i) * y];
}
/** Heliocentric position in AU, ecliptic plane = xy. */
export function position(id, ms) {
  const k = ELEMENTS[id], M = (((k[3] + k[6] * century(ms) - k[4]) % 360 + 540) % 360 - 180) * D; let E = k[1] > .8 ? Math.PI * Math.sign(M || 1) : M;
  for (let i = 0; i < (k[1] > .8 ? 40 : 6); i++) E -= (E - k[1] * Math.sin(E) - M) / (1 - k[1] * Math.cos(E));
  return place(k, E);
}
export const path = (id, n = 180) => Array.from({ length: n }, (_, i) => place(ELEMENTS[id], i / n * 2 * Math.PI));
/** The map squeezes distance (square root), so Mercury and Neptune fit in one picture. */
export const squeeze = p => { const r = Math.hypot(...p), k = 1 / Math.sqrt(r || 1); return [p[0] * k, p[1] * k, p[2] * k]; };
