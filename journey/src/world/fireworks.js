// Fireworks made of letters: the hollow ball, drag, fall and crackle of site/app.js, on the GPU.
import * as THREE from "three/webgpu";
import { fall } from "./fall.js";
import {
  cos, exp, float, floor, hash, instanceIndex, mix, sin, smoothstep, step, time, uniform, uniformArray, uv, vec2, vec3,
} from "three/tsl";
import { SPARK_LETTERS, glyph } from "./ascii.js";

const SHELLS = 9, FLIGHT = 0.9, BLAZE = 2.9;
const INKS = [0xffc054, 0xff4a55, 0x8db4ff, 0xffe2a8].map((c) => new THREE.Color(c));

export function makeFireworks({ low, atlas }) {
  const now = uniform(0);
  // for every shell: where it opens and how big, its colour and when it left
  const spots = Array.from({ length: SHELLS }, () => new THREE.Vector4(0, -500, 0, 1));
  const inks = Array.from({ length: SHELLS }, () => new THREE.Vector4(1, 1, 1, -100));
  const spotsNode = uniformArray(spots, "vec4"), inksNode = uniformArray(inks, "vec4");
  const sparks = low ? 130 : 300, tail = 4, climb = 16, each = sparks * tail + climb;

  const i = instanceIndex, shell = i.div(each), n = i.mod(each).toVar();
  const climbing = step(float(sparks * tail), float(n));
  const spark = n.div(tail), lag = float(n.mod(tail)).toVar();
  const id = shell.mul(977).add(spark).toVar();
  const spot = spotsNode.element(shell), ink = inksNode.element(shell);
  const age = now.sub(ink.w).toVar();

  const up = hash(id).mul(2).sub(1), a = hash(id.add(5000)).mul(Math.PI * 2);
  const flat = up.mul(up).oneMinus().sqrt();
  const direction = vec3(cos(a).mul(flat), up, sin(a).mul(flat)).mul(hash(id.add(9000)).mul(0.2).add(0.86));
  const lit = age.sub(FLIGHT).sub(lag.mul(0.055));
  const s = lit.max(0);
  const life = hash(id.add(1300)).mul(0.35).add(0.65).mul(BLAZE);
  const open = spot.xyz.add(direction.mul(spot.w).mul(exp(s.mul(-3.2)).oneMinus())).sub(vec3(0, s.mul(s).mul(spot.w).mul(0.09), 0));

  const k = float(n).sub(sparks * tail);
  const rise = age.sub(k.mul(0.022)).div(FLIGHT);
  const eased = rise.clamp(0, 1).oneMinus().pow(2).oneMinus();
  const path = vec3(spot.x.add(sin(rise.mul(9).add(k)).mul(0.08)), mix(-1, spot.y, eased), spot.z);

  const m = new THREE.SpriteNodeMaterial({ blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  m.positionNode = mix(open, path, climbing);
  const fade = lit.div(life).oneMinus().clamp(0, 1);
  const twinkle = mix(1, sin(lit.mul(22).add(a.mul(9))).mul(0.4).add(0.6), smoothstep(0.7, 1, lit));
  const alphaOpen = step(0, lit).mul(fade.pow(0.8)).mul(twinkle).mul(exp(lag.mul(-0.85)));
  const alphaClimb = step(0, rise).mul(step(rise, 1)).mul(k.div(climb).oneMinus()).mul(0.8);
  const alpha = mix(alphaOpen, alphaClimb, climbing);
  // an invisible sprite is a point, so it costs nothing to draw
  m.scaleNode = vec2(0.64, 1).mul(spot.w.mul(0.052).add(0.06)).mul(mix(mix(1, 0.75, step(0.5, lag)), 0.8, climbing)).mul(step(0.01, alpha));
  const letter = floor(hash(id.add(700)).mul(SPARK_LETTERS)).add(4);
  const at = vec2(uv().x, uv().y.oneMinus());
  const white = step(hash(id.add(2100)), 0.16);
  m.colorNode = mix(ink.xyz, vec3(1, 1, 1), white).mul(exp(s.mul(-2.6)).mul(5).add(1.7));
  m.opacityNode = glyph(atlas.small, letter, float(1), at).mul(alpha);
  const sprite = new THREE.Sprite(m);
  sprite.count = SHELLS * each;
  sprite.frustumCulled = false;

  let next = 0;
  return {
    sprite, now, FLIGHT,
    /** Sends one up. `at` is where it opens; with `flight` false it opens at once. */
    launch(at, size, { flight = true, colour } = {}) {
      const c = colour ? new THREE.Color(colour) : INKS[Math.floor(Math.random() * INKS.length)];
      spots[next].set(at.x, at.y, at.z, size);
      inks[next].set(c.r, c.g, c.b, now.value - (flight ? 0 : FLIGHT));
      next = (next + 1) % SHELLS;
    },
  };
}
