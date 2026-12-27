// name, right ascension (h), declination (deg), distance (light years), temperature (K), radius (Suns), class, note
export const STARS = [
  ['The Sun', 0, 0, 0, 5772, 1, 'G2', 'The one you live next to. Every other dot on this map is one of these.'],
  ['Proxima Centauri', 14.495, -62.68, 4.25, 2990, .154, 'M5.5', 'The nearest star after the Sun, and too faint to see without a telescope.'],
  ['Alpha Centauri', 14.66, -60.83, 4.37, 5790, 1.22, 'G2', 'Two Sun-like stars going round each other. This is the bigger one.'],
  ["Barnard's Star", 17.963, 4.69, 5.96, 3200, .19, 'M4', 'It crosses our sky faster than any other star.'],
  ['Sirius', 6.752, -16.72, 8.6, 9940, 1.71, 'A1', 'The brightest star in the night sky, mostly because it is close.'],
  ['Epsilon Eridani', 3.549, -9.46, 10.5, 5080, .74, 'K2', 'A young star, still wrapped in dust.'],
  ['Procyon', 7.655, 5.22, 11.5, 6530, 2.05, 'F5', 'Close to running out of hydrogen in its core.'],
  ['Tau Ceti', 1.734, -15.94, 11.9, 5340, .79, 'G8', 'Alone and calm, a little smaller than the Sun.'],
  ['Altair', 19.846, 8.87, 16.7, 7700, 1.8, 'A7', 'It spins once in about nine hours, so it is wider than it is tall.'],
  ['Vega', 18.616, 38.78, 25, 9600, 2.5, 'A0', 'It was the pole star 14,000 years ago, and will be again.'],
  ['Fomalhaut', 22.961, -29.62, 25.1, 8590, 1.84, 'A3', 'It has a wide ring of dust around it.'],
  ['Pollux', 7.755, 28.03, 33.8, 4590, 9, 'K0', 'The nearest giant star.'],
  ['Arcturus', 14.261, 19.18, 36.7, 4290, 25, 'K1.5', 'An old star, already swollen. The Sun will look like this one day.'],
  ['Capella', 5.278, 46, 42.9, 4970, 12, 'G8', 'Two yellow giants, seen as one light.'],
  ['Aldebaran', 4.599, 16.51, 65, 3900, 45, 'K5', 'The orange eye of the Bull.'],
  ['Regulus', 10.14, 11.97, 79, 11700, 4, 'B8', 'It spins so fast that it bulges at the middle.'],
  ['Achernar', 1.629, -57.24, 139, 15000, 8, 'B6', 'One of the flattest stars known.'],
  ['Spica', 13.42, -11.16, 250, 25300, 7.5, 'B1', 'Two hot blue stars that go round each other in four days.'],
  ['Canopus', 6.399, -52.7, 310, 7400, 72, 'A9', 'The second brightest star in the night sky. Spacecraft steer by it.'],
  ['Polaris', 2.53, 89.26, 440, 6000, 46, 'F7', 'It stands almost exactly over the North Pole.'],
  ['Antares', 16.49, -26.43, 550, 3660, 680, 'M1.5', 'The heart of the Scorpion. In place of the Sun it would swallow Mars.'],
  ['Betelgeuse', 5.919, 7.41, 550, 3600, 760, 'M1', 'It will explode as a supernova, some time in the next 100,000 years or so.'],
  ['Rigel', 5.242, -8.2, 860, 12100, 78, 'B8', "Orion's foot, more than 100,000 times brighter than the Sun."],
  ['Deneb', 20.69, 45.28, 2600, 8500, 200, 'A2', 'The farthest star here. Nobody is sure of its distance; this is one estimate.'],
].map(([name, ra, dec, ly, temp, size, cls, note]) => {
  const a = ra * Math.PI / 12, d = dec * Math.PI / 180, r = squeezeLy(ly);
  return { id: name.toLowerCase().replace(/^the /, '').replace(/'/g, '').replace(/ /g, '-'), name, ly, temp, size, cls, note, pos: [r * Math.cos(d) * Math.cos(a), r * Math.cos(d) * Math.sin(a), r * Math.sin(d)] };
});
export function squeezeLy(ly) { return ly ** .36 / 17; }
