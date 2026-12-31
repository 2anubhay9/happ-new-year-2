// Night, stars, snow, the frozen shore, the far hills and the lake that mirrors all of it.
import { fall } from "./fall.js";
import * as THREE from "three/webgpu";
import {
  Fn, cameraPosition, dot, float, hash, instanceIndex, length, mix, mx_noise_float, normalWorld,
  normalize, positionLocal, positionWorld, pow, reflector, sin, smoothstep, step, time, uniform, uv, vec2, vec3,
} from "three/tsl";

export const HORIZON = new THREE.Color(0x2a2440);
export const u = { warm: uniform(0) }; // light of all the lanterns together

const skyColour = Fn(([dir]) => {
  const h = dir.y.clamp(0, 1);
  const base = mix(vec3(0.034, 0.028, 0.062), vec3(0.006, 0.011, 0.034), smoothstep(0, 0.28, h));
  const deep = mix(base, vec3(0.002, 0.003, 0.012), smoothstep(0.25, 0.9, h));
  const cloud = mx_noise_float(dir.mul(vec3(3, 7, 3))).mul(0.5).add(mx_noise_float(dir.mul(vec3(8, 17, 8))).mul(0.25)).add(0.4);
  const band = fall(0.55, 0, dir.dot(normalize(vec3(0.55, 0.6, 0.5))).abs()); // the milky way
  const ember = pow(float(1).sub(h), 7).mul(u.warm);
  return deep.add(vec3(0.014, 0.017, 0.036).mul(cloud.mul(band).max(0))).add(vec3(0.22, 0.075, 0.02).mul(ember));
});

/** Height of the snow: soft dunes, and a shore that slides under the water. */
export const groundAt = (x, z) =>
  0.09 * Math.sin(x * 0.5 + 1) * Math.cos(z * 0.43) + 0.05 * Math.sin(x * 1.3 - z * 0.9)
  - 1.5 * THREE.MathUtils.smoothstep(-z, 7.4, 12.5) - 0.02;

export function makeSky({ low }) {
  const group = new THREE.Group();

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(420, 32, 24),
    new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, fog: false, depthWrite: false }));
  dome.material.colorNode = skyColour(normalize(positionLocal));
  dome.renderOrder = -10;
  group.add(dome);

  const i = instanceIndex;
  const starMaterial = new THREE.SpriteNodeMaterial({ blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const turn = hash(i).mul(Math.PI * 2), up = pow(hash(i.add(11)), 1.4);
  starMaterial.positionNode = vec3(sin(turn).mul(up.oneMinus().sqrt()), up.mul(0.95).add(0.03), sin(turn.add(Math.PI / 2)).mul(up.oneMinus().sqrt())).mul(380);
  const size = pow(hash(i.add(23)), 9);
  starMaterial.scaleNode = size.mul(3).add(0.95);
  const wink = sin(time.mul(hash(i.add(31)).mul(2.2).add(0.4)).add(turn.mul(9))).mul(0.35).add(0.65);
  starMaterial.colorNode = mix(vec3(0.75, 0.85, 1.2), vec3(1.3, 0.95, 0.7), hash(i.add(41)));
  starMaterial.opacityNode = fall(0.5, 0.05, length(uv().sub(0.5))).mul(wink).mul(size.mul(1.2).add(0.4));
  const stars = new THREE.Sprite(starMaterial);
  stars.count = low ? 900 : 2200;
  stars.frustumCulled = false;
  group.add(stars);

  const flakeMaterial = new THREE.SpriteNodeMaterial({ depthWrite: false, fog: false });
  const box = vec3(26, 15, 26);
  const start = vec3(hash(i.add(1)), hash(i.add(2)), hash(i.add(3))).mul(box);
  const sink = hash(i.add(4)).mul(0.55).add(0.35);
  const drift = vec3(sin(time.mul(0.6).add(hash(i.add(5)).mul(40))).mul(0.5), time.mul(sink).negate(), sin(time.mul(0.45).add(hash(i.add(6)).mul(40))).mul(0.5));
  // the box of snow goes where the camera goes; the big number keeps the remainder positive
  flakeMaterial.positionNode = start.add(drift).sub(cameraPosition).add(box.mul(400)).mod(box).sub(box.mul(0.5)).add(cameraPosition);
  flakeMaterial.scaleNode = hash(i.add(8)).mul(0.035).add(0.018);
  flakeMaterial.colorNode = vec3(0.62, 0.7, 0.9);
  flakeMaterial.opacityNode = fall(0.5, 0.1, length(uv().sub(0.5))).mul(0.8);
  const snow = new THREE.Sprite(flakeMaterial);
  snow.count = low ? 700 : 2200;
  snow.frustumCulled = false;
  group.add(snow);

  const land = new THREE.PlaneGeometry(90, 56, low ? 90 : 180, low ? 56 : 112).rotateX(-Math.PI / 2).translate(0, 0, 14);
  const p = land.attributes.position;
  for (let k = 0; k < p.count; k++) p.setY(k, groundAt(p.getX(k), p.getZ(k)));
  land.computeVertexNormals();
  const snowMaterial = new THREE.MeshStandardNodeMaterial({ roughness: 0.9 });
  const grain = mx_noise_float(positionWorld.mul(vec3(9, 1, 9))).mul(0.06).add(mx_noise_float(positionWorld.mul(1.1)).mul(0.08));
  snowMaterial.colorNode = vec3(0.3, 0.35, 0.47).add(grain);
  const grainCell = positionWorld.xz.mul(38).floor();
  const glint = step(0.996, hash(grainCell.x.add(4000).add(grainCell.y.add(4000).mul(8111))));
  snowMaterial.emissiveNode = vec3(0.6, 0.7, 1).mul(glint).mul(fall(12, 3, cameraPosition.distance(positionWorld)))
    .mul(sin(time.mul(1.7).add(grainCell.x)).mul(0.5).add(0.5)).mul(0.6);
  const ground = new THREE.Mesh(land, snowMaterial);
  ground.receiveShadow = true;
  group.add(ground);

  // the lake
  const mirror = reflector({ resolutionScale: low ? 0.35 : 0.6, bounces: false });
  mirror.target.rotateX(-Math.PI / 2);
  mirror.target.position.y = -0.42;
  group.add(mirror.target);
  const flat = positionWorld.xz;
  const far = cameraPosition.distance(positionWorld);
  const ripple = vec2(
    mx_noise_float(vec3(flat.mul(vec2(0.5, 1.5)), time.mul(0.35))),
    mx_noise_float(vec3(flat.mul(vec2(0.4, 1.9)).add(40), time.mul(0.4))));
  const chop = mx_noise_float(vec3(flat.mul(vec2(2.2, 6)), time.mul(0.8)));
  mirror.uvNode = mirror.uvNode.add(ripple.add(chop.mul(0.35)).mul(vec2(0.007, 0.03)).mul(smoothstep(0, 14, far).mul(0.8).add(0.25)));
  const water = new THREE.MeshBasicNodeMaterial({ fog: false });
  const eye = normalize(cameraPosition.sub(positionWorld));
  const fresnel = pow(float(1).sub(dot(normalWorld, eye).clamp(0, 1)), 3).mul(0.75).add(0.25);
  water.colorNode = mix(vec3(0.0025, 0.004, 0.011), mirror.rgb, fresnel.mul(0.9));
  const lake = new THREE.Mesh(new THREE.PlaneGeometry(800, 420).rotateX(-Math.PI / 2), water);
  lake.position.set(0, -0.42, -216);
  group.add(lake);

  // hills on the other side, darker the nearer they are
  [[-190, 24, 0x0b0d1f, 3], [-150, 13, 0x070816, 8]].forEach(([z, tall, colour, seed]) => {
    const shape = new THREE.Shape().moveTo(-420, -2);
    for (let x = -420; x <= 420; x += 3) {
      const ridge = Math.sin(x * 0.011 + seed) * 0.5 + Math.sin(x * 0.029 + seed * 2.1) * 0.28 + Math.sin(x * 0.083 + seed) * 0.09;
      const pines = Math.abs(((x * 0.37 + seed) % 2) - 1) * 0.09;
      shape.lineTo(x, Math.max(0.5, tall * (0.55 + ridge * 0.5 + pines)));
    }
    shape.lineTo(420, -2);
    const hill = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicNodeMaterial({ fog: false }));
    const mist = fall(9, 0, positionLocal.y).mul(0.55);
    const c = new THREE.Color(colour);
    hill.material.colorNode = vec3(c.r, c.g, c.b).add(vec3(0.02, 0.018, 0.034).mul(mist)).add(vec3(0.1, 0.034, 0.01).mul(mist).mul(u.warm));
    hill.position.z = z;
    group.add(hill);
  });
  return { group, snow };
}
