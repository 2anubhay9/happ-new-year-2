// Sky lanterns. Paper lit from inside by one small flame: the light is worked out for every point of
// the paper from its distance to that flame. Hundreds fly free, and 440 of them can write the year.
import * as THREE from "three/webgpu";
import { fall } from "./fall.js";
import {
  abs, atan, cos, exp, faceDirection, float, hash, instanceIndex, instancedBufferAttribute, length, mix, mx_noise_float,
  normalView, positionGeometry, positionViewDirection, pow, sin, smoothstep, step, texture, time, uniform, varying, vec2, vec3,
} from "three/tsl";

const TALL = 1.25;
export const u = { amount: uniform(0), surge: uniform(0), form: uniform(0), spot: uniform(new THREE.Vector3(0, 17, -62)), size: uniform(1), spread: uniform(0.95), lane: uniform(0.28) };

/** A paper balloon: narrow open mouth, wide shoulders, a crown of folded paper. */
function balloon(around, tall) {
  const outline = [[0.3, 0], [0.335, 0.12], [0.4, 0.4], [0.455, 0.7], [0.47, 0.88], [0.44, 1.04], [0.33, 1.16], [0.16, 1.225], [0.001, TALL]];
  const curve = new THREE.SplineCurve(outline.map((p) => new THREE.Vector2(...p)));
  const g = new THREE.LatheGeometry(curve.getPoints(tall), around);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { // four sheets glued together: not quite round
    const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.035 * Math.cos(4 * a);
    p.setX(i, p.getX(i) * k);
    p.setZ(i, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g;
}

function paper({ seed, power, fine, words }) {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, fog: false });
  const p = positionGeometry, a = atan(p.z, p.x);
  const flame = length(p.sub(vec3(0, 0.12, 0)).mul(vec3(1, 0.8, 1)));
  const heat = exp(flame.mul(-2.1)).mul(1.75);
  const seams = pow(abs(sin(a.mul(2).add(Math.PI / 4))), 90).mul(0.42);
  const ribs = pow(abs(sin(p.y.mul(15))), 40).mul(0.1);
  let folds = mx_noise_float(vec3(a.mul(2.6), p.y.mul(4.5), seed.mul(30))).mul(0.17);
  if (fine) folds = folds.add(mx_noise_float(vec3(p.x.mul(60), p.y.mul(14), p.z.mul(60))).mul(0.1)).add(mx_noise_float(p.mul(16)).mul(0.07));
  const edge = pow(float(1).sub(abs(normalView.dot(positionViewDirection))), 2.2); // light crosses more paper there
  const light = heat.add(0.1).mul(float(1).sub(seams).sub(ribs).add(folds)).mul(edge.mul(-0.42).add(1)).mul(power);
  const warm = mix(vec3(0.62, 0.085, 0.012), vec3(1.25, 0.42, 0.075), smoothstep(0.05, 0.55, light));
  let colour = mix(warm, vec3(1.9, 1.25, 0.56), smoothstep(0.5, 1.35, light)).mul(light.mul(1.15).add(0.12));
  if (words) {
    const front = vec2(atan(p.x, p.z).div(1.9).add(0.5), p.y.sub(0.24).div(0.8));
    const inside = smoothstep(0, 0.02, front.x).mul(fall(1, 0.98, front.x)).mul(smoothstep(0, 0.02, front.y)).mul(fall(1, 0.98, front.y));
    colour = colour.mul(float(1).sub(texture(words, front.clamp(0, 1)).r.mul(inside).mul(0.93)));
  }
  colour = colour.add(vec3(0.018, 0.015, 0.022)); // unlit paper under the moon
  m.colorNode = mix(colour.mul(1.7), colour, faceDirection.mul(0.5).add(0.5)); // brighter inside
  return m;
}

const flicker = (phase) => sin(time.mul(7.3).add(phase.mul(40))).mul(0.05).add(sin(time.mul(12.7).add(phase.mul(90))).mul(0.04)).add(0.95);

/** Where the lights of the year go: an even grid over the ink of the numbers, from -0.5 to 0.5 wide. */
function writeYear(text, count) {
  const c = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  c.canvas.width = 640;
  c.canvas.height = 240;
  c.font = '700 262px "Newsreader Variable", serif';
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(text, 320, 130, 620);
  const data = c.getImageData(0, 0, 640, 240).data, ink = (x, y) => data[(Math.floor(y) * 640 + Math.floor(x)) * 4 + 3] > 128;
  let spots = [];
  for (let gap = 26; spots.length < count && gap > 4; gap -= 0.25) {
    spots = [];
    for (let y = gap / 2, row = 0; y < 240; y += gap * 0.9, row++)
      for (let x = (row % 2 ? 0.75 : 0.25) * gap; x < 640; x += gap) if (ink(x, y)) spots.push([(x - 320) / 640, (120 - y) / 640]);
  }
  while (spots.length > count) spots.splice(Math.floor(Math.random() * spots.length), 1);
  return spots;
}

export function makeSwarm({ low, year }) {
  const count = low ? 520 : 1500, letters = low ? 300 : 440;
  const spots = writeYear(year, letters);
  const data = new Float32Array(count * 4);
  spots.forEach((s, i) => data.set([s[0], s[1], (Math.random() - 0.5) * 0.02, 1], i * 4));
  const place = instancedBufferAttribute(new THREE.InstancedBufferAttribute(data, 4));

  const i = instanceIndex, phase = hash(i.add(77));
  const near = pow(hash(i.add(3)), 1.7); // more of them far away than close by
  const depth = mix(150, 20, near);
  // a few are awake at first; the rest leave the lake as `amount` grows
  const born = hash(i.add(9));
  const awake = smoothstep(0, 0.06, u.amount.mul(1.06).sub(born));
  const y = hash(i.add(1)).mul(78).add(time.mul(hash(i.add(2)).mul(0.5).add(0.45))).mod(78);
  const rising = y.sub(float(1).sub(smoothstep(0, 1, u.surge.mul(1.5).sub(born.mul(0.5)).clamp(0, 1))).mul(70).mul(smoothstep(0.12, 0.2, born)));
  const sway = vec3(sin(time.mul(0.31).add(phase.mul(50))), 0, cos(time.mul(0.27).add(phase.mul(70)))).mul(0.9);
  // the near ones step aside when the heart opens behind them
  const side = hash(i.add(5)).mul(2).sub(1);
  const aside = side.sign().mul(depth).mul(u.lane).mul(step(depth, 54)).mul(u.form);
  const free = vec3(side.mul(depth.mul(u.spread).add(9)).add(aside), rising.sub(2), depth.negate().sub(12)).add(sway);
  const written = vec3(place.x, place.y, place.z).mul(u.size).add(u.spot)
    .add(vec3(sin(time.mul(0.9).add(phase.mul(30))), cos(time.mul(0.8).add(phase.mul(44))), 0).mul(u.size.mul(0.0026)));
  const joined = smoothstep(0, 1, u.form.mul(1.6).sub(phase.mul(0.6)).clamp(0, 1)).mul(place.w).toVar();
  const arc = vec3(sin(phase.mul(30)).mul(6), sin(joined.mul(Math.PI)).mul(5), 0).mul(joined.mul(joined.oneMinus()).mul(4));
  const where = mix(free, written, joined).add(arc);
  const awakeOrWriting = awake.max(joined);
  const above = smoothstep(-1.5, 0.5, where.y);
  const scale = mix(hash(i.add(6)).mul(0.5).add(0.85), u.size.mul(0.0175), joined).mul(awakeOrWriting).mul(above);

  const lean = sin(time.mul(0.7).add(phase.mul(60))).mul(0.07);
  const p = positionGeometry;
  const tilted = vec3(p.x.add(p.y.mul(lean)), p.y.sub(p.x.mul(lean)), p.z).mul(scale);
  const mesh = new THREE.Mesh(balloon(low ? 12 : 20, low ? 7 : 12),
    paper({ seed: varying(phase), power: varying(flicker(phase).mul(mix(0.72, 1.05, joined))) }));
  mesh.material.positionNode = tilted.add(where);
  mesh.count = count;
  mesh.frustumCulled = false;
  return mesh;
}

/** The words of the wish, in ink, for the paper of one lantern. */
function makeInk() {
  const canvas = document.createElement("canvas"), c = canvas.getContext("2d");
  canvas.width = canvas.height = 512;
  const map = new THREE.CanvasTexture(canvas);
  return {
    map,
    write(text) {
      c.fillStyle = "#000";
      c.fillRect(0, 0, 512, 512);
      c.fillStyle = "#fff";
      c.textAlign = "center";
      c.textBaseline = "middle";
      let size = 118, lines;
      do { // the biggest hand that still fits
        size -= 4;
        c.font = `${size}px "Reenie Beanie", cursive`;
        lines = [];
        let line = "";
        for (const word of text.split(/\s+/)) {
          const next = line ? `${line} ${word}` : word;
          if (c.measureText(next).width > 470 && line) { lines.push(line); line = word; } else line = next;
        }
        lines.push(line);
      } while (size > 34 && (lines.length * size * 0.8 > 450 || lines.some((l) => c.measureText(l).width > 490)));
      lines.forEach((l, i) => c.fillText(l, 256, 256 + (i - (lines.length - 1) / 2) * size * 0.8, 500));
      map.needsUpdate = true;
    },
  };
}

/** One lantern on its own, near enough to read. `lit` goes from cold paper to a full flame. */
export function makeLantern({ words = false } = {}) {
  const group = new THREE.Group(), lit = uniform(0), seed = float(Math.random());
  const ink = words ? makeInk() : null;
  const body = new THREE.Mesh(balloon(48, 40), paper({ seed, power: lit.mul(flicker(seed)), fine: true, words: ink?.map }));
  const cane = new THREE.MeshStandardNodeMaterial({ color: 0x6b4420, roughness: 0.9 });
  cane.emissiveNode = vec3(0.9, 0.35, 0.06).mul(lit).mul(0.6);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.303, 0.011, 6, 48).rotateX(Math.PI / 2), cane);
  group.add(body, ring);
  for (const turn of [0, Math.PI / 2]) {
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.6, 4).rotateZ(Math.PI / 2).rotateY(turn), cane);
    group.add(wire);
  }
  const fire = new THREE.MeshBasicNodeMaterial({ blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false });
  const h = positionGeometry.y.div(0.26).clamp(0, 1);
  const lick = sin(time.mul(11).add(h.mul(5))).add(sin(time.mul(17.3).add(h.mul(8)))).mul(0.012).mul(h);
  fire.positionNode = positionGeometry.mul(vec3(1, lit.mul(0.8).add(0.2), 1)).add(vec3(lick, 0, lick.mul(0.6))).mul(smoothstep(0, 0.1, lit));
  fire.colorNode = mix(vec3(7, 4.6, 2), vec3(4, 1.2, 0.15), h).mul(lit);
  const teardrop = new THREE.LatheGeometry([[0, 0], [0.034, 0.02], [0.05, 0.06], [0.043, 0.11], [0.022, 0.18], [0.001, 0.26]].map((q) => new THREE.Vector2(...q)), 14);
  group.add(new THREE.Mesh(teardrop, fire));
  return { group, lit, write: ink?.write };
}
