# WEB-GALAXY

The galaxy, the stars around us, the solar system and its planets, in pixel art you can fly through.
It runs in the browser: https://saulofilho.github.io/WEB-GALAXY/

![The Milky Way](media/galaxy.png)

| | |
| --- | --- |
| ![Saturn](media/saturn.png) | ![Earth](media/earth.png) |
| ![Jupiter](media/jupiter.png) | ![Betelgeuse](media/betelgeuse.png) |

## Places

| Place | What is there |
| --- | --- |
| Galaxy | about 16,000 points of light on the arms of the Milky Way. Tilt it flat and it hangs over still water |
| Stars | 24 real stars in their real directions. Choose one to visit it, next to the Sun at the same scale |
| Solar system | the eight planets, Pluto and Halley's Comet where they are today, the asteroid belt, the first ice beyond Neptune. Run time up to a year a second |
| Planets | pick one from the row at the top. Each one lit by the Sun, with rings, main moons and the shadows they throw. The Earth's night side has cities |

## Hands

Drag to turn, scroll or pinch to move. Keep scrolling past the end of a place to fall into the next one.
Arrow keys turn, or change planet and star. `1` `2` `3` choose a place, `Esc` goes back, `N` hides the names, `M` turns the sound on, `S` saves the picture.
Every place has its own address, such as `#saturn` or `#betelgeuse`.

## Sound

Off until you press Sound. Slow chords and bells, made live, with different chords for each place: big stars are low, small ones high.
In the solar system every planet rings its own note each time it finishes an eighth of its orbit, so time you speed up is time you hear.

## What is real and what is not

- **Real:** the directions of the stars; the positions of the planets, from JPL's mean elements (good from 1800 to 2050, a little rough after that); the time light takes to reach us today. `npm test` checks them against the 2020 great conjunction, two transits, a Mars opposition, an equinox, the New Horizons visit to Pluto, and Halley's passes in 1986 and 2061. Halley's dates before 1986 are off by some months or more, because Jupiter keeps changing its path.
- **Rounded:** star sizes, temperatures and distances. Deneb's distance is uncertain.
- **Squeezed:** distances between stars and between planets. Planets and moons are drawn far too big and too close.
- **Drawn:** the planets' surfaces are noise and hand-placed shapes, not photographs. The Earth's coasts are a rough hand-made outline. The galaxy follows the known arms, but no point in it is a real star. The water under it is there because it looks good.

## How it works

No libraries, no images and no graphics card: every pixel is computed in JavaScript, at about 215 lines tall.
Scenes paint in full colour, then everything is forced onto one fixed palette of 61 colours with a 4 x 4 dither.

- `js/pal.js`: the palette, the dither, the water.
- `js/draw.js`: a lit ball with rings and shadows, a star, the background sky.
- `js/worlds.js`, `js/land.js`: the surfaces. `js/orbits.js`, `js/stars.js`: the data.
- `js/music.js`: the music. `js/scenes.js`: the places. `js/main.js`: moving between them.

## Install it

WEB-GALAXY is an app: install it from the browser menu ("Install", or "Add to Home Screen" on a phone) and it opens in its own window, also without internet. `sw.js` lists the files it keeps; it is generated, and needs a rebuild when a file is added, renamed or removed.

## Run

    python3 -m http.server 9613
    npm test
    node tools/shot.mjs saturn.png saturn 20 4
    node tools/make-film.mjs   # the film, into build/film/ (needs ffmpeg and Chrome)
    node tools/share.mjs    # the picture shown when the link is shared

After the galaxy and planet scenes of UNTAPPED, an [Atari Jaguar demo by Ky0l](https://www.youtube.com/watch?v=_q4qA6S41GM).
Its code is not published; everything here is written from scratch. The font is PRECINCT, under the OFL (`fonts/OFL.txt`).
