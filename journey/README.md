# Our New Year journey

Five steps, one night: an ASCII gift, a tree that pours out of it, candlelit photos, a wish on a lantern, and a sky that writes 2027. The world starts as letters and turns into light.

## Make it yours

1. **Photos:** put three pictures in `public/photos` as `1.jpg`, `2.jpg` and `3.jpg`. Upright ones fit best. Until then a drawing with the file name stands in.
2. **Words:** the captions, the letter, her name and your signature are in `src/story.js`.

## Run and publish

    npm install
    npm run dev        see changes live
    npm run build      makes the finished site in dist/

Upload `dist` to any static host (for example netlify.com/drop). Open it over https: browsers allow WebGPU only there and on localhost.

`npm run build && npm test` walks the whole story in Chrome. Options after `--`: `--phone`, `--webgl`, `--calm`, `--shots=<folder>`.

## How it is made

- **three.js on WebGPU** (`src/world`): the letter picture (`ascii.js`), paper lanterns (`lanterns.js`), a compute shader that moves up to 52,000 letters (`letters.js`), fireworks, the mirror lake, and the girl with the curls (`girl.js`; her colours are in `story.js`). Without WebGPU it falls back to WebGL 2.
- **GSAP** moves the camera and the world, **anime.js** the words and the candles.
- The music is "Auld Lang Syne" (public domain), played by a music box made in the browser (`src/sound.js`).

## Credits

The gift, the fireworks and Santa are rebuilt from the New Year Surprise by Gunal Hincal (@gunalhincal), itself built on "The Christmas Code" by Luca Radez (@luca_radez). Their terms apply here too: for sharing with people you love, not for selling. Fonts: JetBrains Mono, Newsreader and Reenie Beanie, under the SIL Open Font License.
