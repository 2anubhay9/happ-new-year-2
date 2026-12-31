// The girl in the heart: a small cartoon figure with corkscrew curls, a scarf and a lantern.
// She is lit by her own shader, not by the lamps of the scene: they are all far away on the shore.
import * as THREE from "three/webgpu";
import { fall } from "./fall.js";
import {
  attribute, color, float, length, max, mix, mx_noise_float, normalView, normalWorld, positionGeometry, positionLocal,
  positionViewDirection, positionWorld, pow, sin, smoothstep, step, time, uniform, vec3,
} from "three/tsl";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { makeLantern } from "./lanterns.js";

const V = (...a) => new THREE.Vector3(...a);

/** One curl: from its root on the head, outwards and down, wound like a corkscrew. */
class Curl extends THREE.Curve {
  constructor(root, long, turns, wide, phase) {
    super();
    Object.assign(this, { root, long, turns, wide, phase });
    this.out = V(root.x * 1.15, root.y * 0.3, root.z * 0.8 - 0.12).normalize();
  }
  spine(t) {
    const p = this.root.clone().multiplyScalar(1.04).addScaledVector(this.out, 0.68 * (1 - (1 - t) ** 2));
    p.y -= this.long * t ** 1.5;
    const from = Math.hypot(p.x, p.y * 0.9, p.z); // around the head, never through it
    if (from < 1.13) p.multiplyScalar(1.13 / from);
    if (p.z > 0.1 && p.y < 0.5) { // and never over the face
      const free = 0.8 * THREE.MathUtils.smoothstep(0.5 - p.y, 0, 0.4), side = Math.sign(p.x || this.root.x || 1);
      if (Math.abs(p.x) < free) p.x = side * free;
    }
    return p;
  }
  getPoint(t, to = V()) {
    const p = this.spine(t), along = this.spine(Math.min(t + 0.02, 1.02)).sub(p).normalize();
    const a = V().crossVectors(along, V(0.3, 0.1, 0.95)).normalize(), b = V().crossVectors(along, a);
    const angle = t * this.turns * Math.PI * 2 + this.phase, r = this.wide * Math.min(1, t * 5) * (1 - 0.35 * t);
    return to.copy(p).addScaledVector(a, Math.cos(angle) * r).addScaledVector(b, Math.sin(angle) * r);
  }
}

export function makeGirl({ low, look }) {
  const group = new THREE.Group(), head = new THREE.Group();
  const appear = uniform(0), base = uniform(0), size = uniform(1);

  // she comes together from below, with an ember edge
  const height = positionWorld.y.sub(base).div(size); // about -3.2 to 1.9
  const crumbs = mx_noise_float(positionWorld.div(size).mul(5)).mul(0.35);
  const edge = appear.mul(6).sub(3.6).sub(height.add(crumbs)).toVar();
  const there = step(0, edge);

  const key = vec3(-0.45, 0.55, 0.7).normalize();
  /** Soft cartoon light: the sky from the upper left, the lanterns from below, a rim from behind. */
  function matter(base_, { shine = 0, rim = 0.5 } = {}) {
    const m = new THREE.MeshBasicNodeMaterial({ fog: false, side: THREE.DoubleSide, alphaTest: 0.5 });
    const light = normalWorld.dot(key).mul(0.5).add(0.5).pow(1.5);
    const below = normalWorld.dot(vec3(0, -0.6, 0.8).normalize()).max(0).pow(1.4).mul(fall(0.4, -2.4, height));
    const back = pow(float(1).sub(normalView.dot(positionViewDirection).abs()), 3).mul(rim);
    const gloss = normalWorld.dot(vec3(-0.35, 0.75, 0.62).normalize()).max(0).pow(24).mul(shine);
    m.colorNode = base_.mul(vec3(0.74, 0.66, 0.72).mul(light).add(vec3(0.13, 0.11, 0.17)).add(vec3(0.75, 0.36, 0.12).mul(below)))
      .add(vec3(1, 0.5, 0.28).mul(back.mul(0.55))).add(vec3(1, 0.86, 0.7).mul(gloss))
      .add(vec3(3, 1.4, 0.4).mul(fall(0.28, 0, edge)));
    m.opacityNode = there;
    return m;
  }
  const add = (to, geometry, material, at = [0, 0, 0], scale = [1, 1, 1], turn = [0, 0, 0]) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(...at);
    m.scale.set(...scale);
    m.rotation.set(...turn);
    to.add(m);
    return m;
  };
  const ball = new THREE.SphereGeometry(1, 28, 20);
  const limb = (a, b, r) => {
    const p = V(...a), q = V(...b), axis = q.clone().sub(p);
    return new THREE.CapsuleGeometry(r, axis.length(), 8, 16)
      .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), axis.normalize())).translate(...p.add(q).multiplyScalar(0.5).toArray());
  };

  /* ---------------------------------------------------------------- face */
  const skull = new THREE.SphereGeometry(1, 48, 36), s = skull.attributes.position;
  for (let i = 0; i < s.count; i++) {
    const y = s.getY(i), chin = 1 - 0.24 * Math.max(0, -y) ** 1.6;
    s.setXYZ(i, s.getX(i) * 0.95 * chin, y * (y < 0 ? 0.9 : 1.04), s.getZ(i) * 0.92 * (1 - 0.1 * Math.max(0, -y) ** 2));
  }
  skull.computeVertexNormals();
  const p = positionGeometry, tone = color(look.skin);
  const blush = [-1, 1].map((x) => fall(0.27, 0.02, length(p.sub(vec3(x * 0.53, -0.38, 0.68))))).reduce((a, b) => a.add(b));
  const skin = matter(mix(tone, tone.mul(vec3(1.1, 0.55, 0.5)), blush.mul(0.6)), { shine: 0.1 });
  add(head, skull, skin);
  add(head, ball, skin, [0, -0.27, 0.885], [0.055, 0.044, 0.05]);

  const dark = matter(color(0x1b0d0a), { rim: 0 }), iris = matter(mix(color(0x23100a), color(look.eyes), fall(0.4, -0.9, p.y)), { rim: 0 });
  const white = matter(vec3(1.5, 1.45, 1.4), { rim: 0 }), lips = matter(color(0xb8323c), { shine: 0.2, rim: 0 });
  const eyes = [-1, 1].map((x) => {
    const eye = new THREE.Group();
    eye.position.set(x * 0.35, -0.1, 0.85);
    eye.rotation.y = x * 0.36;
    add(eye, ball, iris, [0, 0, 0], [0.13, 0.175, 0.05]);
    add(eye, ball, white, [-0.042, 0.065, 0.049], [0.041, 0.05, 0.014]);
    add(eye, ball, white, [0.042, -0.065, 0.049], [0.019, 0.024, 0.01]);
    head.add(eye);
    const lid = add(head, new THREE.TorusGeometry(0.152, 0.019, 8, 24, Math.PI * 0.86), dark, [x * 0.355, -0.075, 0.862], [1, 1.12, 1], [0, x * 0.36, Math.PI * 0.07]);
    add(lid, new THREE.CapsuleGeometry(0.013, 0.07, 4, 8), dark, [x * 0.168, 0.075, 0], [1, 1, 1], [0, 0, -x * 0.9]); // a lash
    add(head, new THREE.TorusGeometry(0.2, 0.017, 8, 20, Math.PI * 0.42), matter(color(look.hair).mul(0.8), { rim: 0 }), [x * 0.37, 0.09, 0.83], [1, 1, 1], [-0.1, x * 0.38, Math.PI * 0.29]);
    return eye;
  });
  add(head, new THREE.TorusGeometry(0.15, 0.02, 8, 24, Math.PI * 0.72), lips, [0, -0.42, 0.815], [1, 0.85, 1], [0.2, 0, Math.PI * 1.14]);

  /* ---------------------------------------------------------------- curls */
  const curls = [], many = low ? 120 : 210, twist = (i, k) => Math.abs(Math.sin(i * 127.1 + k * 311.7) * 43758.5) % 1;
  for (let i = 0; i < many; i++) {
    const y = 1 - ((i + 0.5) / many) * 1.45, a = i * 2.39996, r = Math.sqrt(1 - Math.min(1, y * y));
    const root = V(Math.cos(a) * r, y, Math.sin(a) * r);
    if (root.z > 0.28 && root.y < 0.52) continue; // the face
    const long = root.z > 0.25 ? 0.45 + 0.5 * twist(i, 1) + Math.abs(root.x) * 0.8 : 1.05 + 0.75 * twist(i, 2) + 0.35 * Math.max(0, root.y);
    const curl = new Curl(root, long, 3 + long * 2.1, 0.085 + 0.05 * twist(i, 3), twist(i, 4) * 6.28);
    const g = new THREE.TubeGeometry(curl, low ? 44 : 76, 0.043 + 0.014 * twist(i, 5), low ? 5 : 7);
    const uv = g.attributes.uv, n = uv.count, data = new Float32Array(n * 2);
    for (let k = 0; k < n; k++) data.set([uv.getX(k), twist(i, 6)], k * 2);
    g.setAttribute("strand", new THREE.BufferAttribute(data, 2)); // how far along the curl, and which one
    curls.push(g);
  }
  const strand = attribute("strand", "vec2"), hairTone = color(look.hair);
  const hair = matter(mix(hairTone.mul(0.6), hairTone.mul(1.7), strand.x.mul(0.55).add(strand.y.mul(0.45))), { shine: 0.42, rim: 1.1 });
  const loose = strand.x.mul(strand.x), beat = time.mul(1.5).add(strand.y.mul(5));
  hair.positionNode = positionLocal.add(vec3(sin(beat).mul(0.055), sin(beat.mul(2)).mul(0.035), sin(beat.mul(0.8).add(2)).mul(0.04)).mul(loose));
  add(head, mergeGeometries(curls), hair);
  // the scalp under them, set back so that it frames the forehead
  add(head, ball, matter(hairTone.mul(0.95), { rim: 0 }), [0, 0.12, -0.13], [1.0, 1.02, 0.98]);
  const pin = new THREE.Shape(Array.from({ length: 10 }, (_, i) => {
    const a = (i * Math.PI) / 5 + Math.PI / 2, d = i % 2 ? 0.075 : 0.18;
    return new THREE.Vector2(Math.cos(a) * d, Math.sin(a) * d);
  }));
  add(head, new THREE.ExtrudeGeometry(pin, { depth: 0.03, bevelSize: 0.02, bevelThickness: 0.02 }), matter(vec3(2.2, 1.25, 0.35), { rim: 0 }), [0.72, 0.72, 0.86], [1, 1, 1], [-0.45, 0.6, -0.2]);
  head.rotation.order = "YXZ";
  group.add(head);

  /* ---------------------------------------------------------------- coat, scarf, mittens, lantern */
  const coat = matter(color(look.coat), { rim: 0.7 });
  const wool = (n) => matter(color(0xf3e3cb).mul(max(sin(n).mul(0.16).add(0.88), 0)), { rim: 0.6 });
  add(group, new THREE.CylinderGeometry(0.3, 0.36, 0.6, 20), skin, [0, -1.1, -0.05]);
  const torso = new THREE.LatheGeometry([[0.34, -1.12], [0.72, -1.27], [0.98, -1.55], [1.02, -1.95], [1.12, -2.4], [1.36, -2.9]].map((q) => new THREE.Vector2(...q)), 40);
  add(group, torso, coat, [0, 0, -0.08], [1, 1, 0.66]);
  add(group, new THREE.TorusGeometry(1.36, 0.14, 14, 64), wool(p.x.atan(p.y).mul(60)), [0, -2.9, -0.08], [1, 0.66, 1], [Math.PI / 2, 0, 0]); // the hem
  const knit = wool(p.x.atan(p.y).mul(34).add(p.z.mul(26)));
  add(group, new THREE.TorusGeometry(0.5, 0.2, 16, 48), knit, [0, -1.2, 0], [1.02, 0.9, 1], [Math.PI / 2 - 0.12, 0, 0]);
  add(group, new THREE.TorusGeometry(0.44, 0.17, 16, 48), knit, [0, -1.0, 0.02], [1.02, 0.95, 1], [Math.PI / 2 + 0.14, 0, 0]);
  const mitten = wool(p.y.mul(30));
  for (const x of [-1, 1]) {
    add(group, limb([x * 0.92, -1.62, -0.05], [x * 1.12, -2.42, 0.28], 0.25), coat);
    add(group, limb([x * 1.12, -2.42, 0.28], [x * 0.6, -2.2, 0.86], 0.22), coat);
    add(group, ball, mitten, [x * 0.43, -2.12, 0.98], [0.2, 0.25, 0.19], [0, 0, x * 0.35]);
    add(group, ball, mitten, [x * 0.3, -1.98, 1.1], [0.075, 0.14, 0.08], [0, 0, x * 0.6]);
  }
  const lantern = makeLantern();
  lantern.group.position.set(0, -2.5, 1.0);
  group.add(lantern.group);

  group.visible = false;
  return {
    group, appear,
    place(x, y, z, scale) {
      group.position.set(x, y, z);
      group.scale.setScalar(scale);
      base.value = y;
      size.value = scale;
    },
    /** Breathing, blinking, and a look towards the pointer. */
    live(t, look_) {
      const k = appear.value;
      lantern.lit.value = k;
      lantern.group.scale.setScalar(0.001 + 0.72 * THREE.MathUtils.smoothstep(k, 0.25, 0.6));
      lantern.group.position.y = -2.5 + Math.sin(t * 1.3) * 0.025;
      head.rotation.set(-look_.y * 0.1 + Math.sin(t * 0.9) * 0.02, look_.x * 0.26 + Math.sin(t * 0.43) * 0.09, Math.sin(t * 0.7) * 0.05 + 0.05);
      const shut = Math.min(1, Math.abs((t % 4.3) - 0.12) / 0.1); // 0 in the middle of a blink
      for (const eye of eyes) eye.scale.y = 0.08 + 0.92 * shut;
    },
  };
}
