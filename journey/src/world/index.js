// One world for the whole story. The page never touches a shader: it calls open(), go(), release()…
import * as THREE from "three/webgpu";
import gsap from "gsap";
import { makeAtlas, makePipeline } from "./ascii.js";
import { groundAt, makeSky, u as sky } from "./sky.js";
import { makeGift } from "./gift.js";
import { TOP, makeTree } from "./tree.js";
import { makeSanta } from "./santa.js";
import { makeLantern, makeSwarm, u as swarm } from "./lanterns.js";
import { makeFireworks } from "./fireworks.js";
import { makeLetters } from "./letters.js";
import { makeGirl } from "./girl.js";

export const GIFT = 0, TREE = 1, MEMORIES = 2, WISH = 3, FINALE = 4;
const FOV = 42;
const V = (...a) => new THREE.Vector3(...a);
const pick = (a, b) => a + Math.random() * (b - a);

export async function createWorld(canvas, { year, girl: look, calm, onFirework = () => {} }) {
  const phone = matchMedia("(pointer: coarse)").matches;
  const forceWebGL = new URLSearchParams(location.search).has("webgl");
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: !phone, forceWebGL });
  await renderer.init();
  const webgpu = !!renderer.backend.isWebGPUBackend;
  const low = phone || !webgpu;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = !low;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x0b0c1f, 24, 90);
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 900);
  await document.fonts.load('700 100px "Newsreader Variable"').catch(() => {}); // the numbers of the year
  const atlas = await makeAtlas();

  const moon = new THREE.DirectionalLight(0xa9bfff, 1.7);
  moon.position.set(-7, 12, 8);
  moon.castShadow = !low;
  moon.shadow.mapSize.set(2048, 2048);
  Object.assign(moon.shadow.camera, { left: -7, right: 7, top: 8, bottom: -5, near: 1, far: 34 });
  moon.shadow.bias = -0.002;
  moon.shadow.normalBias = 0.03;
  scene.add(moon, new THREE.HemisphereLight(0x6478b8, 0x2a3050, 0.8));

  const { group: skyGroup, snow } = makeSky({ low });
  const gift = makeGift(), tree = makeTree({ low }), santa = makeSanta({ low });
  gift.group.position.y = tree.group.position.y = groundAt(0, 0);
  const fill = new THREE.PointLight(0xffc890, 0, 14, 1.4); // so that the gift is red, not a shadow
  fill.position.set(1.3, 2.4, 3.7);
  scene.add(fill);
  const lanterns = makeSwarm({ low, year });
  const fireworks = makeFireworks({ low, atlas });
  const letters = makeLetters({ low, webgpu, atlas });
  const girl = makeGirl({ low, look });
  const hero = makeLantern({ words: true });
  const HERO = V(0, 1.05, -13.2);
  hero.group.position.copy(HERO);
  hero.group.visible = false;
  const heroLight = new THREE.PointLight(0xff9a45, 0, 14, 1.6);
  scene.add(skyGroup, gift.group, tree.group, santa.group, lanterns, fireworks.sprite, letters.sprite, hero.group, girl.group);
  // Lights live in the scene, never in a group that hides: one light more or less rebuilds every shader.
  scene.add(gift.lamp, tree.glow, tree.hearth, heroLight);
  const pool = Array.from({ length: phone ? 6 : 10 }, () => {
    const l = makeLantern();
    l.group.visible = false;
    scene.add(l.group);
    return l;
  });

  const { pipeline, u } = makePipeline(renderer, scene, camera, atlas);
  renderer.compute(letters.reset);
  if (calm) snow.visible = letters.sprite.visible = false;

  /* ---------------------------------------------------------------- the camera */
  let wide = true, step = GIFT;
  const cam = { x: 0, y: 1.5, z: 6, lx: 0, ly: 0.8, lz: 0, sx: 0, sy: 0 };
  /** Where the camera stands for every step. sx and sy slide the picture, to leave room for the words. */
  const stations = {
    [GIFT]: () => wide ? { x: 0, y: 1.55, z: 5.2, lx: 0, ly: 0.72, lz: 0, sx: 0.2, sy: 0 } : { x: 0, y: 1.7, z: 6.6, lx: 0, ly: 0.75, lz: 0, sx: 0, sy: -0.17 },
    [TREE]: () => wide ? { x: 0, y: 2.5, z: 13, lx: 0, ly: 3.6, lz: 0, sx: 0.19, sy: 0 } : { x: 0, y: 2.9, z: 16.5, lx: 0, ly: 3.7, lz: 0, sx: 0, sy: -0.15 },
    [MEMORIES]: () => ({ x: 0, y: 3.2, z: -7, lx: 0, ly: 7, lz: -60, sx: 0, sy: 0 }),
    [WISH]: () => wide ? { x: 0, y: 1.55, z: -9, lx: 0, ly: 1.7, lz: -13.2, sx: 0.18, sy: 0 } : { x: 0, y: 1.6, z: -8.1, lx: 0, ly: 1.7, lz: -13.2, sx: 0, sy: -0.17 },
    [FINALE]: () => ({ x: 0, y: 3.4, z: -13, lx: 0, ly: 11, lz: -62, sx: 0, sy: 0 }),
  };
  /** Everything else that changes from step to step. */
  const shimmer = low ? 0.3 : 0.12; // many more letters on a computer, so each one is fainter
  const looks = {
    [GIFT]: { wave: 0, grow: 0, lights: 0, garland: 0, star: 0, amount: 0.02, surge: 0, form: 0, alpha: 0, spiral: 0, lake: 0, heart: 0, girl: 0, warm: 0, lit: 0 },
    [TREE]: { wave: 3, grow: 1, lights: 1, garland: 1, star: 1, amount: 0.05, surge: 0, form: 0, alpha: shimmer, spiral: 1, lake: 0, heart: 0, girl: 0, warm: 0.1, lit: 0 },
    [MEMORIES]: { wave: 3, grow: 1, lights: 1, garland: 1, star: 1, amount: 0.11, surge: 0, form: 0, alpha: 0.8, spiral: 1, lake: 1, heart: 0, girl: 0, warm: 0.2, lit: 0.42 },
    [WISH]: { wave: 3, grow: 1, lights: 1, garland: 1, star: 1, amount: 0.11, surge: 0, form: 0, alpha: 0.8, spiral: 1, lake: 1, heart: 0, girl: 0, warm: 0.25, lit: 0.42 },
    [FINALE]: { wave: 3, grow: 1, lights: 1, garland: 1, star: 1, amount: 1, surge: 1, form: 1, alpha: 0.75, spiral: 1, lake: 1, heart: 1, girl: 1, warm: 1, lit: 1 },
  };
  const knobs = {
    wave: u.wave, grow: tree.grow, lights: tree.lights, garland: tree.garland, star: tree.star, amount: swarm.amount,
    surge: swarm.surge, form: swarm.form, alpha: letters.u.alpha, spiral: letters.u.spiral, lake: letters.u.lake,
    heart: letters.u.heart, girl: girl.appear, warm: sky.warm, lit: hero.lit,
  };

  let story = gsap.timeline();
  const near = (s) => s === GIFT || s === TREE;
  /** The parts that are not one number: which models are there at all. */
  function dress(s) {
    tree.group.visible = near(s);
    gift.group.visible = s === GIFT;
    hero.group.visible = s === WISH;
    girl.group.visible = s === FINALE;
    santa.fly(0, 0);
    moon.shadow.autoUpdate = near(s);
  }
  function restGift() {
    gift.group.scale.setScalar(1);
    gift.group.rotation.set(0, 0, 0);
    gift.lid.position.set(0, 0.82, 0);
    gift.lid.rotation.set(0, 0, 0);
    gift.lid.scale.setScalar(1);
    gift.inside.value = 0.4;
  }
  function settle(s) { // the tree, finished or not there yet
    const there = s === GIFT ? 0 : 1;
    tree.crown.scale.setScalar(there);
    tree.boxes.forEach((b) => b.scale.setScalar(there));
    tree.glow.intensity = there * 34;
    tree.hearth.intensity = there * 13;
    gift.lamp.intensity = 0;
    fill.intensity = s === GIFT ? 26 : 0;
    if (s === GIFT) restGift();
    hero.group.position.copy(HERO);
    hero.group.scale.setScalar(1);
    hero.group.rotation.set(0, 0, 0);
    heroLight.intensity = s === WISH ? 3 : 0;
  }

  /** Walks to a step. Resolves when the camera is nearly there. */
  function go(s, seconds = 2.6) {
    const back = s < step || Math.abs(s - step) > 1;
    step = s;
    story.kill();
    story = gsap.timeline();
    nextShell = Infinity;
    const look = looks[s];
    if (calm || back) { // a blink, then the new place
      const blink = calm ? 0.35 : 0.6;
      story.to(u.dark, { value: 1, duration: blink, ease: "power2.in" }).add(() => {
        dress(s);
        settle(s);
        for (const k in knobs) knobs[k].value = look[k];
        Object.assign(cam, stations[s]());
      }).to(u.dark, { value: 0, duration: blink * 1.6, ease: "power2.out" });
      // fromTo, not from: that one would read where the camera is now, before the jump
      const { z } = stations[s]();
      if (!calm) story.fromTo(cam, { z: z + (s === GIFT ? 2 : 4) }, { z, duration: 2.4, ease: "power3.out", immediateRender: false }, "<");
    } else {
      hero.group.visible = s === WISH;
      if (s === WISH) {
        heroLight.intensity = 3;
        story.fromTo(hero.group.position, { y: HERO.y - 1.9 }, { y: HERO.y, duration: seconds * 1.1, ease: "power3.out" }, 0.5);
      }
      story.to(cam, { ...stations[s](), duration: seconds, ease: "power3.inOut" }, 0);
      for (const k in knobs) story.to(knobs[k], { value: look[k], duration: seconds, ease: "power2.inOut" }, 0);
      story.add(() => dress(s), seconds);
    }
    if (s === FINALE) story.add(() => { nextShell = clock + 0.6; });
    return story.then();
  }

  /** The gift opens, the tree pours out of it, the star lights up and turns letters into light. */
  function open() {
    if (calm) return go(TREE);
    step = TREE;
    story.kill();
    dress(TREE);
    gift.group.visible = true;
    const to = stations[TREE](), t = (story = gsap.timeline());
    const starAt = V();
    t.to(gift.group.scale, { x: 1.08, y: 0.86, z: 1.08, duration: 0.32, ease: "power2.in" })
      .to(gift.group.scale, { x: 1, y: 1, z: 1, duration: 0.7, ease: "elastic.out(1.1,0.4)" })
      .to(gift.lid.position, { y: 6.5, x: 1.6, duration: 1.5, ease: "power2.out" }, 0.34)
      .to(gift.lid.rotation, { z: -2.6, y: 1.8, duration: 1.5, ease: "power1.out" }, 0.34)
      .to(gift.lid.scale, { x: 0, y: 0, z: 0, duration: 0.5 }, 1.25)
      .to(gift.inside, { value: 2.4, duration: 0.35 }, 0.3)
      .to(gift.lamp, { intensity: 24, duration: 0.3, yoyo: true, repeat: 1, repeatDelay: 1 }, 0.3)
      .to(fill, { intensity: 0, duration: 2 }, 1)
      .add(() => fireworks.launch(V(0, 1.3, 0), 1.5, { flight: false, colour: 0xffc864 }), 0.4)
      .to(letters.u.alpha, { value: shimmer, duration: 0.4 }, 0.35)
      .to(letters.u.alpha, { value: shimmer * 1.8, duration: 2 }, 1.8)
      .to(letters.u.spiral, { value: 1, duration: 3.2, ease: "power1.inOut" }, 0.45)
      .to(cam, { x: -3.4, y: 0.9, z: 8.6, ly: 1.9, sx: to.sx * 0.5, sy: to.sy, duration: 2.6, ease: "power2.inOut" }, 0.5)
      .to(cam, { ...to, duration: 4.6, ease: "power2.inOut" }, 3)
      .to(tree.grow, { value: 1, duration: 5.4, ease: "sine.inOut" }, 0.8)
      .to(gift.group.scale, { x: 0, y: 0, z: 0, duration: 0.9, ease: "back.in(1.4)" }, 2.1)
      .to(tree.garland, { value: 1, duration: 2.6, ease: "power1.inOut" }, 3.5)
      .to(tree.boxes.map((b) => b.scale), { x: 1, y: 1, z: 1, duration: 0.8, stagger: 0.13, ease: "back.out(2)" }, 4.4)
      .to(tree.lights, { value: 1, duration: 1.4 }, 5.4)
      .to(tree.crown.scale, { x: 1, y: 1, z: 1, duration: 1, ease: "back.out(2.6)" }, 6.2)
      .fromTo(tree.crown.rotation, { y: -4 }, { y: 0, duration: 1.4, ease: "power3.out" }, 6.2)
      .fromTo(tree.star, { value: 0 }, { value: 2.6, duration: 0.5, ease: "power2.in" }, 6.3)
      .to(tree.star, { value: 1, duration: 1.8 }, 6.85)
      .to(tree.glow, { intensity: 34, duration: 0.9 }, 6.4)
      .to(tree.hearth, { intensity: 13, duration: 1.6 }, 5.4)
      .add(() => {
        starAt.set(0, TOP + 0.1, 0).project(camera);
        u.centre.value.set(starAt.x / 2 + 0.5, 0.5 - starAt.y / 2);
      }, 6.75)
      .to(u.wave, { value: 2.6, duration: 5, ease: "power1.in" }, 6.8)
      .to(letters.u.alpha, { value: shimmer, duration: 2 }, 7)
      .to(swarm.amount, { value: 0.05, duration: 3 }, 7)
      .to(sky.warm, { value: 0.1, duration: 3 }, 7)
      .to({ k: 0 }, { k: 1.2, duration: 9, ease: "none", onUpdate() { santa.fly(this.targets()[0].k, clock); } }, 5.6)
      .add(() => { u.wave.value = 3; santa.fly(0, 0); });
    return new Promise((done) => t.add(done, 7.6));
  }

  /** The wish is lit, let go, and every lantern on the lake follows it. */
  function release() {
    if (calm) return go(FINALE);
    step = FINALE;
    story.kill();
    hero.group.visible = true;
    const look = looks[FINALE], t = (story = gsap.timeline());
    t.to(hero.lit, { value: 1.05, duration: 1.7, ease: "power2.out" }, 0)
      .to(heroLight, { intensity: 26, duration: 1.7 }, 0)
      .to(hero.group.position, { y: "+=0.16", duration: 1.5, ease: "sine.inOut" }, 0.5)
      .to(hero.group.position, { y: 21, duration: 8.5, ease: "power2.in" }, 2)
      .to(hero.group.position, { z: -40, x: 2.4, duration: 8.5, ease: "power2.in" }, 2)
      .to(hero.group.rotation, { y: 1.4, z: 0.05, duration: 8.5, ease: "sine.inOut" }, 2)
      .to(cam, { sx: 0, sy: 0, ly: 4.6, y: 2.2, duration: 3.4, ease: "power2.inOut" }, 2.6)
      .to(cam, { ...stations[FINALE](), duration: 5.6, ease: "power2.inOut" }, 4.6)
      .to(swarm.amount, { value: 1, duration: 6, ease: "power1.inOut" }, 2.6)
      .to(swarm.surge, { value: 1, duration: 7.5, ease: "power1.out" }, 2.6)
      .to(sky.warm, { value: 1, duration: 6 }, 3)
      .to(swarm.form, { value: 1, duration: 5, ease: "power1.inOut" }, 6.6)
      .to(letters.u.alpha, { value: look.alpha, duration: 2 }, 7.4)
      .to(letters.u.heart, { value: 1, duration: 4, ease: "power1.inOut" }, 8)
      .add(() => { girl.group.visible = true; }, 9)
      .to(girl.appear, { value: 1, duration: 3.4, ease: "sine.inOut" }, 9)
      .add(() => dress(FINALE), 10.6)
      .add(() => { nextShell = clock; }, 10.2);
    return new Promise((done) => t.add(done, 9.8));
  }

  /* ---------------------------------------------------------------- fireworks and taps */
  let nextShell = Infinity, clock = 0, poolAt = 0;
  function salute() {
    const s = halfWidth();
    const at = V(pick(-1, 1) * s * 0.95, pick(17, 29), pick(-84, -70)), size = pick(5.5, 10.5) * (wide ? 1 : 0.7);
    fireworks.launch(at, size);
    onFirework({ after: fireworks.FLIGHT, size: size / 10, pan: at.x / s });
  }
  const halfWidth = () => 49 * Math.tan((FOV * Math.PI) / 360) * camera.aspect;

  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(), sway = { x: 0, y: 0 };
  function aim(x, y) {
    mouse.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2);
    ray.setFromCamera(mouse, camera);
    return ray.ray;
  }
  function point(x, y) {
    const { origin, direction } = aim(x, y);
    const z = near(step) ? 1.2 : step === FINALE ? letters.u.heartAt.value.z : -20;
    letters.u.reach.value = near(step) ? 1.5 : step === FINALE ? 6 : 4;
    letters.u.hand.value.copy(origin).addScaledVector(direction, Math.max(0, (z - origin.z) / direction.z));
    if (!phone) gsap.to(sway, { x: mouse.x, y: mouse.y, duration: 1.4, overwrite: true });
  }
  function tap(x, y) {
    if (calm) return;
    const { origin, direction } = aim(x, y);
    if (step !== FINALE) {
      const at = origin.clone().addScaledVector(direction, 5.2);
      return void fireworks.launch(at, 0.42, { flight: false });
    }
    const l = pool[poolAt++ % pool.length], at = origin.clone().addScaledVector(direction, pick(8, 11));
    at.y = Math.max(at.y - 0.5, 0.2);
    gsap.killTweensOf([l.group.position, l.group.rotation, l.group.scale, l.lit]);
    l.group.visible = true;
    l.group.position.copy(at);
    l.group.scale.setScalar(0.01);
    gsap.timeline({ onComplete: () => { l.group.visible = false; } })
      .to(l.group.scale, { x: 0.8, y: 0.8, z: 0.8, duration: 0.9, ease: "back.out(1.7)" }, 0)
      .fromTo(l.lit, { value: 0 }, { value: 1, duration: 1.1 }, 0.15)
      .to(l.group.position, { y: at.y + 34, z: at.z - 30, duration: 17, ease: "power1.in" }, 0.5)
      .to(l.group.position, { x: `+=${pick(-3, 3)}`, duration: 17, ease: "sine.inOut" }, 0.5)
      .fromTo(l.group.rotation, { z: -0.06 }, { z: 0.06, duration: 2.4, repeat: 7, yoyo: true, ease: "sine.inOut" }, 0);
  }

  /* ---------------------------------------------------------------- size, and a frame */
  let ratio = Math.min(devicePixelRatio || 1, phone ? 1.75 : 1.5);
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    wide = w / h > 0.95;
    camera.fov = FOV;
    const cell = Math.max(7, Math.min(10.5, w / 128));
    u.cell.value.set(cell * ratio, cell * 1.55 * ratio);
    const half = halfWidth();
    swarm.spread.value = Math.min(0.95, (half / 49) * 1.6);
    // the heart, the girl inside it, and the year across its lower half
    const heart = Math.min(0.86, (half * 0.94) / 16), middle = wide ? 16 : 17;
    letters.u.heartSize.value = heart;
    letters.u.heartAt.value.set(0, middle, -63.5);
    girl.place(0, middle + 3.7 * heart, -62.5, heart * 3.15);
    swarm.size.value = heart * 20.5;
    swarm.spot.value.set(0, middle - 11.2 * heart, -58.5);
    swarm.lane.value = (heart * 16.5) / 49;
    if (!story.isActive()) Object.assign(cam, stations[step]());
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  let last = 0, slow = 0, frames = 0;
  const target = V();
  function frame(ms) {
    if (ms - last < 12) return; // 60 to 80 frames a second are plenty: a 165 Hz screen would only heat the room
    const dt = Math.min((ms - last) / 1000, 0.1);
    last = ms;
    clock += dt;
    fireworks.now.value = clock;
    if (clock > nextShell && !calm) {
      salute();
      if (Math.random() < 0.35) salute();
      nextShell = clock + pick(1.6, 3.6);
    }
    if (gift.group.visible && step === GIFT && !calm) {
      gift.group.rotation.y = 0.62 + 0.42 * Math.sin(clock * 0.45);
      gift.group.position.y = groundAt(0, 0) + 0.04 + 0.035 * Math.sin(clock * 1.1);
    }
    if (tree.group.visible) tree.spin.rotation.y = calm ? 0 : clock * 0.09;
    if (hero.group.visible && step === WISH) hero.group.rotation.set(0, Math.sin(clock * 0.5) * 0.12, Math.sin(clock * 0.8) * 0.025);

    if (girl.group.visible) girl.live(calm ? 1 : clock, sway);
    heroLight.position.copy(hero.group.position).y += 0.4;

    const depth = step === FINALE ? 1.6 : 0.45;
    camera.position.set(cam.x + sway.x * depth + (calm ? 0 : Math.sin(clock * 0.21) * 0.12), cam.y + sway.y * depth * 0.4 + (calm ? 0 : Math.sin(clock * 0.33) * 0.05), cam.z);
    camera.lookAt(target.set(cam.lx, cam.ly, cam.lz));
    const w = canvas.clientWidth, h = canvas.clientHeight;
    camera.setViewOffset(w, h, -cam.sx * w, -cam.sy * h, w, h);
    if (letters.sprite.visible) renderer.compute(letters.step);
    pipeline.render();

    // a slow phone gets fewer pixels, not fewer lanterns
    if (dt < 0.1) { slow += dt; frames++; }
    if (frames === 50) {
      if (slow / frames > 0.025 && ratio > 0.8) { ratio = Math.max(0.8, ratio * 0.82); resize(); }
      slow = frames = 0;
    }
  }
  // One frame with everything in view builds all the shaders now, while the page still says it is wrapping.
  const actors = [gift.group, tree.group, santa.group, hero.group, girl.group, ...pool.map((l) => l.group)];
  hero.write("");
  const seats = actors.map((g) => g.position.clone());
  actors.forEach((g) => { g.visible = true; g.position.set(0, 0.5, 0); });
  frame(performance.now());
  actors.forEach((g, i) => { g.position.copy(seats[i]); g.visible = false; });

  settle(GIFT);
  dress(GIFT);
  for (const k in knobs) knobs[k].value = looks[GIFT][k];
  renderer.setAnimationLoop(frame);
  return { backend: webgpu ? "WebGPU" : "WebGL 2", go, open, release, point, tap, write: hero.write, get step() { return step; }, letters: letters.count };
}
