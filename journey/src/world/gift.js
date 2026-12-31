// The gift of the first page: same boxes, ribbon and bow as in site/app.js, now with real light.
import * as THREE from "three/webgpu";
import { uniform, vec3 } from "three/tsl";

const RIBBON = new THREE.MeshStandardNodeMaterial({ color: 0xffb74a, roughness: 0.32, metalness: 0.45 });

/** Any wrapped present. The lid is its own group, so it can fly off. */
export function makePresent([w, h, d], paper, ribbon = RIBBON) {
  const group = new THREE.Group(), lid = new THREE.Group();
  const wrap = new THREE.MeshStandardNodeMaterial({ color: paper, roughness: 0.42 });
  const add = (to, size, y, material, x = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
    m.position.set(x, y, 0);
    m.castShadow = true;
    to.add(m);
    return m;
  };
  const band = w * 0.2, out = 1.012;
  add(group, [w, h, d], h / 2, wrap);
  add(group, [w * out, h * 0.998, band], h / 2, ribbon);
  add(group, [band, h * 0.998, d * out], h / 2, ribbon);
  const lh = h * 0.28, over = 1.14;
  add(lid, [w * over, lh, d * over], lh / 2, wrap);
  add(lid, [w * over * out, lh * 1.05, band], lh / 2, ribbon);
  add(lid, [band, lh * 1.05, d * over * out], lh / 2, ribbon);
  for (const side of [-1, 1]) {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(w * 0.17, w * 0.062, 10, 28), ribbon);
    loop.scale.set(1.35, 0.85, 1.25);
    loop.position.set(side * w * 0.21, lh + w * 0.15, 0);
    loop.rotation.set(0, 0.25 * side, 0.42 * side);
    loop.castShadow = true;
    lid.add(loop);
  }
  const knot = new THREE.Mesh(new THREE.SphereGeometry(w * 0.095, 14, 10), ribbon);
  knot.position.y = lh + w * 0.07;
  lid.add(knot);
  lid.position.y = h;
  group.add(lid);
  return { group, lid };
}

export function makeGift() {
  const { group, lid } = makePresent([1.12, 0.82, 1.12], 0xe0142a);
  const inside = uniform(0.4);
  const light = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 1.06).rotateX(-Math.PI / 2), new THREE.MeshBasicNodeMaterial());
  light.material.colorNode = vec3(6, 3.4, 1.3).mul(inside);
  light.position.y = 0.826;
  group.add(light);
  const lamp = new THREE.PointLight(0xffb35c, 0, 12, 1.6); // inside, for when it opens
  lamp.position.y = 1.15;
  group.add(lamp);
  return { group, lid, inside, lamp };
}
