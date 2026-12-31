// The tree pours out of the open gift: every needle starts at its mouth and spirals to its place.
import * as THREE from "three/webgpu";
import {
  attribute, cos, float, hash, instanceIndex, mix, normalLocal, positionGeometry, positionLocal, sin, smoothstep,
  step, time, uniform, uv, vec3,
} from "three/tsl";
import { makePresent } from "./gift.js";

export const TOP = 6.5;
const FOOT = 0.75, REACH = 2.35;

function random(seed) { // mulberry32: the same tree every time
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeTree({ low }) {
  const group = new THREE.Group(), spin = new THREE.Group(), r = random(24); // only the tree itself turns
  group.add(spin);
  const grow = uniform(0), lights = uniform(0), garland = uniform(0), star = uniform(0);

  /** Moves a whole instance along the spiral. `home` is its place and `born` when it sets off, 0 to 1. */
  const pour = (home, born) => {
    const k = smoothstep(0, 1, grow.mul(1.35).sub(born).div(0.35).clamp(0, 1)).toVar();
    const rest = k.oneMinus();
    const a = rest.mul(7).add(born.mul(20));
    const swirl = vec3(cos(a), 0, sin(a)).mul(sin(k.mul(Math.PI)).mul(home.y.mul(-0.22).add(2)));
    const place = mix(vec3(0, 0.9, 0), home, vec3(k.mul(k), k, k.mul(k))).add(swirl);
    return place.add(positionLocal.sub(home).mul(k.mul(0.75).add(0.25)).mul(step(0.001, k)));
  };
  const instances = (geometry, material, list, shadow) => {
    const mesh = new THREE.InstancedMesh(geometry, material, list.length);
    const home = new Float32Array(list.length * 3), born = new Float32Array(list.length);
    list.forEach((e, i) => {
      mesh.setMatrixAt(i, e.matrix);
      if (e.colour) mesh.setColorAt(i, e.colour);
      home.set(e.home.toArray(), i * 3);
      born[i] = e.born;
    });
    geometry.setAttribute("home", new THREE.InstancedBufferAttribute(home, 3));
    geometry.setAttribute("born", new THREE.InstancedBufferAttribute(born, 1));
    material.positionNode = pour(attribute("home", "vec3"), attribute("born", "float"));
    mesh.frustumCulled = false;
    mesh.castShadow = !!shadow;
    spin.add(mesh);
    return mesh;
  };

  // branches on a golden angle, needles all along them
  const needles = [], tips = [], dummy = new THREE.Object3D(), out = new THREE.Vector3(), aim = new THREE.Vector3();
  const branches = low ? 230 : 400, each = low ? 42 : 84;
  for (let b = 0; b < branches; b++) {
    const h = (b + 0.5) / branches, y0 = FOOT + (TOP - FOOT - 0.35) * h ** 1.25;
    const up = (y0 - FOOT) / (TOP - FOOT);
    const tier = 0.8 + 0.2 * Math.cos(up * 7.5 * Math.PI * 2); // shelves, like a real spruce
    const L = (REACH * (1 - up) ** 0.86 * tier + 0.12) * (0.88 + 0.24 * r()), a = b * 2.39996 + r() * 0.3;
    const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    const at = (t) => new THREE.Vector3(dir.x * L * t, y0 + 0.16 * t * L - 0.3 * t * t * L, dir.z * L * t);
    const many = Math.ceil(each * (0.25 + 0.95 * (L / REACH)));
    for (let n = 0; n < many; n++) {
      const t = 0.12 + 0.9 * r() ** 0.7, home = at(t), fan = (r() - 0.5) * 2.3;
      out.set(Math.cos(a + fan), (r() - 0.35) * 0.95 - 0.12, Math.sin(a + fan)).normalize();
      home.y += (r() - 0.5) * 0.07;
      dummy.position.copy(home);
      dummy.quaternion.setFromUnitVectors(aim.set(0, 1, 0), out);
      const s = 0.75 + 0.6 * r();
      dummy.scale.set(s, s * (1.1 - 0.35 * t), s);
      dummy.updateMatrix();
      const colour = new THREE.Color().setHSL(0.385 - 0.045 * t + 0.02 * r(), 0.72, 0.075 + 0.13 * t * t + 0.05 * r());
      if (out.y > 0.12 && t > 0.6 && r() < 0.28) colour.set(0xbccbea); // a little snow stayed
      needles.push({ matrix: dummy.matrix.clone(), home, colour, born: up * 0.82 + 0.18 * t * r() });
    }
    tips.push({ p: at(1), up });
  }
  const leaf = new THREE.ConeGeometry(0.022, 0.34, 3, 1, true).translate(0, 0.15, 0);
  instances(leaf, new THREE.MeshStandardNodeMaterial({ roughness: 0.75, side: THREE.DoubleSide }), needles, true);

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.2, 5.4, 10).translate(0, 2.7, 0), new THREE.MeshStandardNodeMaterial({ color: 0x3a2113, roughness: 1 }));
  trunk.material.positionNode = positionLocal.mul(vec3(1, smoothstep(0, 0.8, grow), 1)).mul(step(0.01, grow));
  spin.add(trunk);

  // glass balls hang from the ends of the branches
  const paint = [0xff1f35, 0xffaa33, 0xff1f35, 0xffaa33, 0xe8eeff].map((c) => new THREE.Color(c));
  const balls = tips.filter((t, i) => i % 4 === 1 && t.up < 0.9).map(({ p, up }, i) => {
    const home = p.clone().multiply(aim.set(0.97, 1, 0.97)), s = 0.085 + 0.05 * r();
    home.y -= 0.12;
    dummy.position.copy(home);
    dummy.quaternion.identity();
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    return { matrix: dummy.matrix.clone(), home, colour: paint[i % paint.length], born: 0.25 + up * 0.7 };
  });
  const glass = new THREE.MeshStandardNodeMaterial({ roughness: 0.16, metalness: 0.35 });
  const shine = normalLocal.dot(vec3(-0.4, 0.7, 0.58).normalize()).clamp(0, 1).pow(26);
  glass.emissiveNode = vec3(1.6, 1.3, 1).mul(shine).add(vec3(0.05, 0.02, 0.01).mul(lights));
  instances(new THREE.SphereGeometry(1, 18, 12), glass, balls);

  // fairy lights, each with its own rhythm
  const bulbs = [];
  for (let i = 0; i < (low ? 170 : 340); i++) {
    const { p, up } = tips[Math.floor(r() * tips.length)], t = 0.72 + 0.32 * r();
    const home = new THREE.Vector3(p.x * t, p.y + 0.05, p.z * t);
    dummy.position.copy(home);
    dummy.scale.setScalar(0.024 + 0.014 * r());
    dummy.updateMatrix();
    bulbs.push({ matrix: dummy.matrix.clone(), home, born: 0.2 + up * 0.7 });
  }
  const bulb = new THREE.MeshBasicNodeMaterial();
  const phase = hash(instanceIndex).mul(6.28);
  const blink = sin(time.mul(hash(instanceIndex.add(5)).mul(1.8).add(0.8)).add(phase)).mul(0.45).add(0.6);
  bulb.colorNode = mix(vec3(5, 2.7, 0.9), vec3(4, 3.4, 2.6), hash(instanceIndex.add(9))).mul(blink).mul(lights).add(vec3(0.05, 0.03, 0.01));
  instances(new THREE.SphereGeometry(1, 8, 6), bulb, bulbs);

  // the garland climbs around it
  class Spiral extends THREE.Curve {
    getPoint(k, to = new THREE.Vector3()) {
      const up = k ** 0.92 * 0.93, a = k * Math.PI * 2 * 6.2;
      const R = (REACH * (1 - up) ** 0.86 + 0.1) * (0.9 - 0.06 * Math.cos(a * 5));
      return to.set(Math.cos(a) * R, FOOT + 0.05 + (TOP - FOOT - 0.4) * up - 0.09 * Math.abs(Math.sin(a * 2.5)), Math.sin(a) * R);
    }
  }
  const tinsel = new THREE.MeshStandardNodeMaterial({ color: 0xffc15a, roughness: 0.3, metalness: 0.6 });
  const beads = sin(uv().x.mul(1500)).mul(0.5).add(0.5);
  tinsel.emissiveNode = vec3(1.1, 0.55, 0.14).mul(beads.mul(0.8).add(0.12)).mul(lights.mul(0.75).add(0.25));
  tinsel.opacityNode = step(uv().x, garland);
  tinsel.alphaTest = 0.5;
  spin.add(new THREE.Mesh(new THREE.TubeGeometry(new Spiral(), low ? 420 : 900, 0.032, 6), tinsel));

  const tip = new THREE.Shape(Array.from({ length: 10 }, (_, i) => {
    const a = (i * Math.PI) / 5 + Math.PI / 2, d = i % 2 ? 0.17 : 0.42;
    return new THREE.Vector2(Math.cos(a) * d, Math.sin(a) * d);
  }));
  const gold = new THREE.MeshStandardNodeMaterial({ color: 0xffb640, roughness: 0.3, metalness: 0.5 });
  gold.emissiveNode = vec3(1.5, 0.72, 0.16).mul(star);
  const crown = new THREE.Mesh(new THREE.ExtrudeGeometry(tip, { depth: 0.07, bevelSize: 0.05, bevelThickness: 0.07, bevelSegments: 2 }).translate(0, 0, -0.035), gold);
  crown.position.y = TOP + 0.12;
  crown.scale.setScalar(0);
  group.add(crown);
  const glow = new THREE.PointLight(0xffb565, 0, 26, 1.5);
  glow.position.set(0, TOP + 0.3, 1.2);
  const hearth = new THREE.PointLight(0xff9a48, 0, 12, 1.6); // the light the bulbs would give the snow
  hearth.position.set(0, 1.5, 3.4);
  group.add(glow, hearth);

  const boxes = [
    [[-1.75, 1.35], [0.8, 0.62, 0.8], 0xc9142b, 0.4], [[1.55, 1.6], [0.95, 0.5, 0.7], 0xe9edfb, -0.3],
    [[2.35, 0.55], [0.6, 0.8, 0.6], 0xb01024, 0.7], [[-2.5, 0.35], [0.7, 0.45, 0.7], 0xdd8a24, -0.5],
    [[-0.75, 2.15], [0.62, 0.42, 0.62], 0x233a86, 0.2],
  ].map(([[x, z], size, colour, turn]) => {
    const { group: g } = makePresent(size, colour, colour === 0xdd8a24 ? new THREE.MeshStandardNodeMaterial({ color: 0xc0142a, roughness: 0.4 }) : undefined);
    g.position.set(x, -0.04, z);
    g.rotation.y = turn;
    g.scale.setScalar(0);
    group.add(g);
    return g;
  });
  return { group, spin, grow, lights, garland, star, crown, glow, hearth, boxes };
}
