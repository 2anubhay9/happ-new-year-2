// A flock of letters that lives on the GPU. A compute shader moves every one of them, each frame:
// pulled to a shape, carried by a wind that swirls, pushed away by the pointer.
// The shapes: the mouth of the gift, a spiral around the tree, fireflies on the lake, a heart.
import * as THREE from "three/webgpu";
import { fall } from "./fall.js";
import {
  Fn, cos, deltaTime, float, floor, hash, instanceIndex, instancedArray, length, mix, mx_noise_vec3, sin,
  smoothstep, time, uniform, uv, vec2, vec3,
} from "three/tsl";
import { SPARK_LETTERS, glyph } from "./ascii.js";

export function makeLetters({ low, webgpu, atlas }) {
  const count = !webgpu ? 5000 : low ? 14000 : 52000;
  const u = {
    spiral: uniform(0), lake: uniform(0), heart: uniform(0), // how much of each shape, 0 to 1
    heartAt: uniform(new THREE.Vector3(0, 17, -63)), heartSize: uniform(1),
    hand: uniform(new THREE.Vector3(0, -99, 0)), reach: uniform(2),
    alpha: uniform(0),
  };
  const place = instancedArray(count, "vec3"), speed = instancedArray(count, "vec3");
  const i = instanceIndex, a = hash(i), b = hash(i.add(100003)), c = hash(i.add(200003));

  const gift = vec3(a.sub(0.5), b.mul(0.5).add(0.7), c.sub(0.5));
  const climb = a.add(time.mul(0.045)).mod(1);
  const turn = climb.mul(Math.PI * 11).add(b.mul(0.8));
  const wide = climb.oneMinus().mul(2.5).add(0.45).add(c.mul(0.35));
  const spiral = vec3(cos(turn).mul(wide), climb.mul(7).add(0.2), sin(turn).mul(wide));
  const lake = vec3(a.sub(0.5).mul(44), b.pow(2.6).mul(9).add(0.05), c.mul(-42).sub(17));
  const t = a.mul(Math.PI * 2);
  const thick = b.pow(0.6).mul(0.16).add(0.86);
  const beat = sin(time.mul(2.1)).max(0).pow(6).mul(0.035).add(1);
  const heart = vec3(
    sin(t).mul(sin(t)).mul(sin(t)).mul(16), // not pow(): that is NaN below zero
    cos(t).mul(13).sub(cos(t.mul(2)).mul(5)).sub(cos(t.mul(3)).mul(2)).sub(cos(t.mul(4))).add(2.5),
    c.sub(0.5).mul(3)).mul(vec3(thick, thick, 1)).mul(beat).mul(u.heartSize).add(u.heartAt);

  const reset = Fn(() => {
    place.element(i).assign(gift);
    speed.element(i).assign(vec3(0));
  })().compute(count);

  const step_ = Fn(() => {
    const p = place.element(i), v = speed.element(i);
    const dt = deltaTime.min(0.033);
    // letters leave one shape for the next in their own time
    const go = (k) => smoothstep(0, 1, k.mul(1.7).sub(c.mul(0.7)).clamp(0, 1));
    const goal = mix(mix(mix(gift, spiral, go(u.spiral)), lake, go(u.lake)), heart, go(u.heart)).toVar();
    const pull = goal.sub(p).toVar();
    const far = length(pull);
    const wind = mx_noise_vec3(p.mul(0.32).add(vec3(0, time.mul(0.12), 0))).mul(2.4);
    const away = p.sub(u.hand).toVar();
    const push = away.div(length(away).add(0.01)).mul(fall(1, 0, length(away).div(u.reach))).mul(46);
    const strength = mix(5.5, 2.4, smoothstep(2, 30, far));
    v.addAssign(pull.mul(strength).add(wind).add(push).mul(dt));
    v.mulAssign(float(1).sub(dt.mul(3.4)));
    p.addAssign(v.mul(dt));
  })().compute(count);

  const m = new THREE.SpriteNodeMaterial({ blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  m.positionNode = place.toAttribute();
  const big = mix(1, u.heartSize.mul(2.6).max(1.2), u.heart);
  m.scaleNode = vec2(0.64, 1).mul(c.mul(c).mul(0.06).add(0.035)).mul(big);
  const quick = smoothstep(0.5, 9, length(speed.toAttribute()));
  const gold = mix(vec3(1.5, 0.62, 0.16), vec3(1.4, 1.05, 0.6), b);
  const rose = mix(vec3(1.7, 0.16, 0.2), vec3(1.6, 0.5, 0.4), b);
  m.colorNode = mix(gold, rose, u.heart).mul(quick.mul(1.4).add(0.8));
  const wink = sin(time.mul(b.mul(3).add(1)).add(a.mul(60))).mul(0.4).add(0.6);
  m.opacityNode = glyph(atlas.small, floor(hash(i.add(300007)).mul(SPARK_LETTERS)).add(4), float(1), vec2(uv().x, uv().y.oneMinus())).mul(wink).mul(u.alpha);
  const sprite = new THREE.Sprite(m);
  sprite.count = count;
  sprite.frustumCulled = false;
  return { sprite, u, reset, step: step_, count };
}
