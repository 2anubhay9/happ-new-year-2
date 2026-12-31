// The picture, drawn again with letters. `wave` is a circle that grows from a point on the screen:
// outside it the world is ASCII, inside it is real.
import { fall } from "./fall.js";
import * as THREE from "three/webgpu";
import {
  Fn, atan, clamp, dot, float, floor, fract, hash, length, max, mix, pass, screenCoordinate,
  screenSize, smoothstep, step, texture, time, uniform, vec2, vec3, vec4,
} from "three/tsl";
import { bloom } from "three/addons/tsl/display/BloomNode.js";

const COLS = 16, ROWS = 2, CW = 40, CH = 64;
const POOL = " .'`:-~=+*^ilvxcosHAPYNEWR2027%&$#@";
export const SPARK_LETTERS = 12;

/** Row 0: letters from thin to dense, by the ink they really use. Row 1: four strokes, then HAPPYNEWYEAR. */
export async function makeAtlas() {
  const font = `700 ${CH * 0.82}px "JetBrains Mono NL"`;
  await document.fonts.load(font).catch(() => {});
  const canvas = document.createElement("canvas");
  canvas.width = COLS * CW;
  canvas.height = ROWS * CH;
  const c = canvas.getContext("2d", { willReadFrequently: true });
  c.font = `${font}, monospace`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillStyle = "#fff";
  const ink = (letter) => {
    c.clearRect(0, 0, CW, CH);
    c.fillText(letter, CW / 2, CH * 0.54);
    const d = c.getImageData(0, 0, CW, CH).data;
    let sum = 0;
    for (let i = 3; i < d.length; i += 4) sum += d[i];
    return sum;
  };
  const sorted = [...new Set(POOL)].map((l) => [l, ink(l)]).sort((a, b) => a[1] - b[1]);
  const most = sorted.at(-1)[1];
  const ramp = Array.from({ length: COLS }, (_, i) => {
    const want = (i / (COLS - 1)) * most;
    return sorted.reduce((best, s) => (Math.abs(s[1] - want) < Math.abs(best[1] - want) ? s : best))[0];
  });
  c.fillStyle = "#000";
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.fillStyle = "#fff";
  [ramp, [..."|/-\\HAPPYNEWYEAR"]].forEach((row, y) =>
    row.forEach((l, x) => c.fillText(l, (x + 0.5) * CW, (y + 0.54) * CH)));
  const crisp = new THREE.CanvasTexture(canvas);
  crisp.generateMipmaps = false;
  crisp.minFilter = THREE.LinearFilter;
  const small = new THREE.CanvasTexture(canvas); // for sprites, which can be tiny
  small.minFilter = THREE.LinearMipmapLinearFilter;
  return { crisp, small };
}

/** Ink of one letter. `at` runs from the top left of the letter. */
export const glyph = (map, index, row, at) =>
  texture(map, vec2(index.add(at.x.clamp(0.02, 0.98)).div(COLS), float(1).sub(row.add(at.y.clamp(0.02, 0.98)).div(ROWS)))).r;

export function makePipeline(renderer, scene, camera, atlas) {
  const u = {
    cell: uniform(new THREE.Vector2(9, 14)),
    wave: uniform(0),
    centre: uniform(new THREE.Vector2(0.5, 0.4)),
    glow: uniform(0.55),
    dark: uniform(0), // fades the whole picture
  };
  const scenePass = pass(scene, camera);
  const beauty = scenePass.getTextureNode("output");

  const picture = Fn(() => {
    const px = screenCoordinate.xy.div(u.cell);
    const cell = floor(px).toVar();
    const look = (x, y) => beauty.sample(cell.add(vec2(x, y)).mul(u.cell).div(screenSize)).rgb;
    const tone = (c) => { // film-like curve, so that night scenes still use the whole ramp
      const l = dot(c, vec3(0.3, 0.55, 0.15)).add(max(c.r, max(c.g, c.b))).mul(0.5); // red counts too
      return l.div(l.add(0.22)).mul(1.12);
    };
    const a = look(0.25, 0.25).toVar(), b = look(0.75, 0.25).toVar();
    const c = look(0.25, 0.75).toVar(), d = look(0.75, 0.75).toVar();
    const colour = a.add(b).add(c).add(d).mul(0.25).toVar();
    const seed = cell.x.add(cell.y.mul(311)).toVar();
    const l = tone(colour).toVar();

    // on an edge, a stroke that follows it
    const left = tone(look(-0.5, 0.5)), right = tone(look(1.5, 0.5));
    const up = tone(look(0.5, -0.5)), down = tone(look(0.5, 1.5));
    const g = vec2(right.sub(left), down.sub(up)).toVar();
    const edge = step(0.42, length(g));
    const angle = floor(atan(g.y, g.x).div(Math.PI).mul(4).add(8.5)).mod(4);

    const wink = hash(seed.add(floor(time.mul(2.5).add(hash(seed).mul(9))).mul(97))).sub(0.5).mul(0.09);
    const level = floor(clamp(l.add(wink), 0, 0.999).mul(COLS));
    const ink = glyph(atlas.crisp, mix(level, angle, edge), edge, fract(px));
    const pure = colour.div(max(max(colour.r, colour.g), max(colour.b, 0.004)));
    const letters = pure.mul(ink).mul(mix(0.12, 1.75, clamp(l, 0, 1))).add(colour.mul(0.32).min(0.2));

    // which side of the wave this letter is on
    const ratio = screenSize.x.div(screenSize.y);
    const away = cell.add(0.5).mul(u.cell).div(screenSize).sub(u.centre).mul(vec2(ratio, 1)).length();
    const front = away.add(hash(seed.add(7)).mul(0.22)).sub(u.wave).toVar();
    const isAscii = step(0, front);
    const spark = fall(0.13, 0, front.abs()).mul(smoothstep(0, 0.08, u.wave));
    const real = beauty.sample(screenCoordinate.xy.div(screenSize)).rgb;
    return vec4(mix(real, letters, isAscii).add(vec3(1, 0.62, 0.25).mul(spark).mul(ink.mul(1.6).add(0.05))), 1);
  })();

  const pipeline = new THREE.RenderPipeline(renderer);
  const halo = bloom(beauty, 0.5, 0.62, 0.75);
  const vignette = fall(1.05, 0.25, screenCoordinate.xy.div(screenSize).sub(0.5).length()).mul(0.5).add(0.5);
  pipeline.outputNode = vec4(picture.rgb.add(halo.rgb.mul(u.glow)).mul(vignette).mul(float(1).sub(u.dark)), 1);
  return { pipeline, u };
}
