// Santa, his sleigh and three reindeer: the model of santa.py, measure for measure, as solid shapes.
import { fall } from "./fall.js";
import * as THREE from "three/webgpu";
import { hash, instanceIndex, length, mix, sin, step, time, uniform, uv, vec3 } from "three/tsl";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const RED = 0xe01018, WHITE = 0xeef2ff, GOLD = 0xffa62e, COAT = 0x9a5426, HORN = 0xffd28c, SKIN = 0xf0a97c, DARK = 0x0d0a0c;

class Shape {
  parts = [];
  add(geometry, colour) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    g.deleteAttribute("uv");
    const c = new THREE.Color(colour), n = g.attributes.position.count;
    g.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3));
    this.parts.push(g);
    return g;
  }
  ball([x, y, z], size, colour, tilt = 0) {
    const s = Array.isArray(size) ? size : [size, size, size];
    return this.add(new THREE.SphereGeometry(1, 14, 10).scale(...s).rotateZ(tilt).translate(x, y, z), colour);
  }
  limb(a, b, ra, rb, colour) {
    const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), axis = q.clone().sub(p);
    const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.clone().normalize());
    const mid = p.add(q).multiplyScalar(0.5);
    return this.add(new THREE.CylinderGeometry(rb, ra, axis.length(), 8).applyQuaternion(turn).translate(mid.x, mid.y, mid.z), colour);
  }
  mesh(material) { return new THREE.Mesh(mergeGeometries(this.parts), material); }
}

function reindeer(material, first) {
  const q = new Shape(), group = new THREE.Group(), legs = [];
  q.ball([0, 0.82, 0], [0.44, 0.185, 0.17], COAT, 0.05);
  q.ball([0.3, 0.86, 0], [0.18, 0.21, 0.16], COAT);
  q.limb([0.34, 0.92, 0], [0.6, 1.27, 0], 0.135, 0.09, COAT);
  q.ball([0.7, 1.3, 0], [0.19, 0.105, 0.1], COAT, -0.3);
  q.ball([-0.47, 0.93, 0], [0.09, 0.07, 0.06], WHITE);
  if (!first) q.ball([0.88, 1.24, 0], 0.045, DARK);
  for (const side of [-1, 1]) {
    const z = 0.07 * side, x = 0.6, top = 1.38;
    q.limb([0.56, 1.36, z], [0.44, 1.47, 2.2 * z], 0.035, 0.02, COAT);
    q.limb([x, top, z], [x - 0.13, top + 0.22, 2.4 * z], 0.026, 0.02, HORN);
    q.limb([x - 0.13, top + 0.22, 2.4 * z], [x - 0.05, top + 0.46, 3 * z], 0.024, 0.018, HORN);
    q.limb([x - 0.13, top + 0.22, 2.4 * z], [x - 0.36, top + 0.36, 3 * z], 0.024, 0.018, HORN);
    q.limb([x - 0.06, top + 0.11, 1.8 * z], [x + 0.18, top + 0.3, 2.4 * z], 0.024, 0.018, HORN);
    for (const [hip, late] of [[0.3, 0], [-0.32, 2.5]]) {
      const thigh = new Shape(), shin = new Shape();
      thigh.limb([0, 0, 0], [0, -0.34, 0], 0.075, 0.045, COAT);
      shin.limb([0, 0, 0], [0, -0.36, 0], 0.042, 0.032, COAT);
      const upper = thigh.mesh(material), lower = shin.mesh(material);
      upper.position.set(hip, 0.72, 0.1 * side);
      lower.position.y = -0.34;
      upper.add(lower);
      group.add(upper);
      legs.push({ upper, lower, late: late + 0.45 * side, front: hip > 0 });
    }
  }
  q.add(new THREE.TorusGeometry(0.22, 0.02, 6, 24).rotateY(Math.PI / 2).translate(0.21, 0.83, 0), RED);
  q.ball([0.3, 0.62, 0], 0.05, GOLD);
  group.add(q.mesh(material));
  if (first) {
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 8), new THREE.MeshBasicNodeMaterial());
    nose.material.colorNode = vec3(6, 0.35, 0.25);
    nose.position.set(0.9, 1.235, 0);
    group.add(nose);
  }
  return {
    group,
    gallop(gait) {
      for (const { upper, lower, late, front } of legs) {
        const a = 0.85 * Math.sin(gait + late), fold = 0.55 + 0.75 * Math.max(0, Math.cos(gait + late));
        upper.rotation.z = a;
        lower.rotation.z = front ? -fold : 0.25 - fold;
      }
      group.position.y = 0.05 * Math.sin(gait + 1);
    },
  };
}

function sleigh(material) {
  const q = new Shape();
  const side = [[-1.02, 0.98], [-0.9, 0.6], [-0.78, 0.32], [-0.5, 0.22], [0.35, 0.22], [0.62, 0.34], [0.8, 0.62],
    [0.98, 0.78], [0.84, 0.86], [0.64, 0.76], [0.46, 0.6], [-0.42, 0.62], [-0.66, 0.8]];
  const outline = new THREE.Shape(side.map((p) => new THREE.Vector2(...p)));
  q.add(new THREE.ExtrudeGeometry(outline, { depth: 0.64, bevelEnabled: false }).translate(0, 0, -0.32), RED);
  for (const z of [-0.33, 0.33]) {
    for (const i of [0, 5, 6, 7, 8, 9, 10, 11, 12]) q.limb([...side[i], z], [...side[(i + 1) % side.length], z], 0.026, 0.026, GOLD);
    const rail = [[-1.1, -0.1], [0.78, -0.1], [1.08, 0.02], [1.2, 0.26], [1.06, 0.4]];
    rail.slice(1).forEach((v, i) => q.limb([...rail[i], z], [...v, z], 0.026, 0.026, GOLD));
    for (const x of [-0.55, 0.35]) q.limb([x, 0.24, z], [x, -0.1, z], 0.022, 0.022, GOLD);
  }
  q.ball([-0.56, 0.98, 0], [0.36, 0.42, 0.3], 0x2f8f45, 0.15);
  q.ball([-0.7, 1.4, 0.06], [0.12, 0.1, 0.12], 0x2d55ff);
  q.ball([-0.46, 1.42, -0.04], [0.11, 0.12, 0.11], GOLD);
  const first = q.parts.length;
  q.ball([0.06, 0.92, 0], [0.29, 0.38, 0.27], RED);
  q.add(new THREE.TorusGeometry(0.28, 0.03, 6, 24).rotateX(Math.PI / 2).translate(0.06, 0.82, 0), DARK);
  q.ball([0.14, 1.4, 0], [0.185, 0.18, 0.17], SKIN);
  q.ball([0.22, 1.25, 0], [0.19, 0.2, 0.19], WHITE);
  q.ball([0.33, 1.4, 0], 0.05, 0xe85a48);
  q.ball([0.12, 1.54, 0], [0.215, 0.07, 0.2], WHITE);
  q.limb([0.11, 1.58, 0], [-0.06, 1.84, 0], 0.175, 0.1, RED);
  q.limb([-0.06, 1.84, 0], [-0.26, 1.8, 0], 0.1, 0.05, RED);
  q.ball([-0.31, 1.75, 0], 0.085, WHITE);
  for (const z of [-0.24, 0.24]) {
    q.limb([0.12, 1.1, z], [0.46, 0.98, z * 0.83], 0.09, 0.07, RED);
    q.ball([0.5, 0.98, z * 0.83], 0.08, WHITE);
  }
  // a little bigger than life, sitting deep in the sleigh
  q.parts.slice(first).forEach((g) => g.translate(-0.06, -0.7, 0).scale(1.2, 1.2, 1.2).translate(0.06, 0.53, 0));
  for (const z of [-0.12, 0.12]) q.limb([0.55, 0.88, z], [4.7, 0.95, z], 0.013, 0.013, GOLD);
  return q.mesh(material);
}

export function makeSanta({ low }) {
  const group = new THREE.Group(), team = new THREE.Group();
  const material = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.6 });
  material.emissiveNode = vec3(0.05, 0.035, 0.03); // so that he reads against the night
  const deer = [0, 1, 2].map((i) => reindeer(material, i === 0));
  deer.forEach((d, i) => { d.group.position.x = -0.95 - i * 1.44; team.add(d.group); });
  const ride = sleigh(material);
  ride.position.x = -5.05;
  team.add(ride);
  group.add(team);

  // the gold he leaves behind: every grain knows when it was dropped, so nothing has to be remembered
  const flight = uniform(0);
  const from = new THREE.Vector3(-13, 6, -4), to = new THREE.Vector3(21, 7, -4);
  const at = (k) => new THREE.Vector3().lerpVectors(from, to, k).add(new THREE.Vector3(0, Math.sin(Math.PI * k) * 1.1, 0));
  const i = instanceIndex, dropped = hash(i), life = hash(i.add(3)).mul(0.16).add(0.05);
  const age = flight.sub(dropped).div(life);
  const spot = mix(vec3(...from), vec3(...to), dropped).add(vec3(-5.6, sin(dropped.mul(Math.PI)).mul(1.1).add(0.35), 0));
  const dust = new THREE.SpriteNodeMaterial({ blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  dust.positionNode = spot.add(vec3(hash(i.add(5)), hash(i.add(6)), hash(i.add(7))).sub(0.5).mul(age.max(0).mul(0.9).add(0.35))).sub(vec3(0, age.max(0).mul(age.max(0)).mul(0.8), 0));
  dust.scaleNode = hash(i.add(9)).mul(0.05).add(0.03);
  dust.colorNode = vec3(3, 1.7, 0.6);
  dust.opacityNode = fall(0.5, 0, length(uv().sub(0.5))).mul(fall(1, 0, age)).mul(step(0, age))
    .mul(sin(time.mul(14).add(dropped.mul(900))).mul(0.4).add(0.6));
  const trail = new THREE.Sprite(dust);
  trail.count = low ? 700 : 2400;
  trail.frustumCulled = false;
  group.add(trail);
  group.visible = false;
  return {
    group,
    /** k goes from 0, off the left edge, to 1, gone on the right (a little more lets the dust fall). */
    fly(k, seconds) {
      group.visible = k > 0 && k < 1.2;
      flight.value = k;
      const p = at(Math.min(k, 1)), q = at(Math.min(k, 1) + 0.01);
      team.position.copy(p);
      team.visible = k < 1;
      team.rotation.set(0, 0.2, Math.atan2(q.y - p.y, q.x - p.x) * 0.8, "ZYX");
      deer.forEach((d, n) => d.gallop(seconds * 9 - n * 0.9));
    },
  };
}
