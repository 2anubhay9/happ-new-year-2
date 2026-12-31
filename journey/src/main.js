import "@fontsource-variable/newsreader/standard.css";
import "@fontsource/reenie-beanie/latin.css";
import "./style.css";
import gsap from "gsap";
import { animate, scrambleText, splitText, stagger } from "animejs";
import { story, tidy } from "./story.js";
import { makePhoto } from "./photo.js";
import { FINALE, GIFT, MEMORIES, TREE, WISH, createWorld } from "./world/index.js";
import * as sound from "./sound.js";

const $ = (id) => document.getElementById(id);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const scenes = ["gift", "tree", "memories", "wish", "finale"].map((n) => $(`s-${n}`));
const labels = ["The gift", "The tree", "Memories", "The wish", "Happy New Year"];
const world_ = $("world");
let world, step = -1, busy = false, name = story.name;

/* ------------------------------------------------------------ words that arrive */
/** A title lands letter by letter; everything after it follows. */
function reveal(scene) {
  const rest = [...scene.querySelectorAll(":scope .words > :not(h1, h2), :scope .top > p, :scope > .go, .memory")].filter((e) => !e.hidden);
  if (calm) return;
  const title = scene.querySelector("h1, h2");
  const split = splitText(title, { words: true, chars: { class: "char" } });
  animate(split.chars, {
    opacity: [0, 1], y: ["0.55em", 0], rotate: [() => Math.random() * 24 - 12, 0],
    duration: 900, delay: stagger(24), ease: "outExpo",
    onComplete: () => split.revert(),
  });
  animate(rest, { opacity: [0, 1], translateY: [18, 0], duration: 900, delay: stagger(130, { start: 420 }), ease: "outQuart" });
}

/** A typed line, found among random letters. */
function type(element, text) {
  element.hidden = false;
  if (calm) return void (element.textContent = text);
  element.textContent = text;
  animate(element, { textContent: scrambleText({ text, chars: "HAPYNEWR*+=#", override: "" }) });
}

function show(next) {
  const old = scenes[step], scene = scenes[next];
  step = next;
  for (const s of scenes) { s.inert = s !== scene; s.classList.toggle("on", s === scene); }
  if (old && old !== scene) gsap.to(old, { autoAlpha: 0, duration: calm ? 0 : 0.35, overwrite: true });
  gsap.to(scene, { autoAlpha: 1, duration: calm ? 0 : 0.5, overwrite: true });
  reveal(scene);
  [...$("steps").children].forEach((b, i) => {
    b.textContent = i === next ? "@" : i < next ? "*" : ".";
    b.toggleAttribute("aria-current", i === next);
  });
}
/** Takes the words away while the world does something big. */
function hush() {
  scenes[step].inert = true;
  scenes[step].classList.remove("on");
  gsap.to(scenes[step], { autoAlpha: 0, duration: 0.5, overwrite: true });
}

/** Runs one move at a time: a second tap during a move does nothing. */
async function move(action) {
  if (busy) return;
  busy = true;
  try { await action(); } finally { busy = false; }
}

const travel = (next) => move(async () => {
  if (next === step) return;
  if (next === GIFT) { snuff(); $("wish").value = ""; world.write(""); }
  hush();
  await Promise.race([world.go(next), new Promise((r) => setTimeout(r, next === FINALE ? 2600 : 1500))]);
  if (next === GIFT) invite();
  show(next);
});

/* ------------------------------------------------------------ 1. the gift */
function greet(text) {
  name = tidy(text, 40);
  if (!/[\p{L}\p{N}\p{S}]/u.test(name)) { name = ""; return false; }
  document.title = `Happy New Year, ${name}`;
  $("t-finale").textContent = `Happy New Year, ${name}`;
  $("t-gift").textContent = `${name}, a little New Year's magic for you`;
  $("ask").hidden = true;
  return true;
}
const invite = () => name && type($("hint"), matchMedia("(pointer: coarse)").matches ? "tap the gift" : "click the gift");
function askAgain() {
  $("who").focus();
  type($("hint"), "write your name first, then the gift opens");
  if (!calm) animate(".line", { x: [0, -9, 8, -5, 3, 0], duration: 420, ease: "outQuad" });
}
$("ask").addEventListener("submit", (e) => {
  e.preventDefault();
  if (!greet($("who").value)) return askAgain();
  $("who").blur(); // closes the keyboard of a phone
  sound.start();
  reveal(scenes[GIFT]);
  invite();
  $("gift").focus({ preventScroll: true, focusVisible: false });
});
$("gift").addEventListener("click", () => {
  if (!name) return askAgain();
  move(async () => {
    sound.start();
    hush();
    setTimeout(() => sound.firework({ size: 0.35 }), 400);
    await world.open();
    $("steps").inert = false;
    show(TREE);
  });
});

/* ------------------------------------------------------------ 3. photos and candles */
const memories = story.photos.map((photo) => {
  const li = document.createElement("li");
  li.className = "memory";
  li.innerHTML = `<figure><canvas width="480" height="560" role="img"></canvas><figcaption></figcaption></figure>
    <button class="candle" type="button" aria-pressed="false"><span class="flame"></span></button>`;
  const [canvas, caption, candle, flame] = ["canvas", "figcaption", ".candle", ".flame"].map((q) => li.querySelector(q));
  canvas.setAttribute("aria-label", photo.caption);
  caption.textContent = photo.caption;
  candle.setAttribute("aria-label", `Light the candle: ${photo.caption}`);
  $("photos").append(li);
  const m = { li, candle, flame, k: 0, picture: null };
  candle.addEventListener("click", () => light(m));
  canvas.addEventListener("click", () => light(m));
  return m;
});
function light(m) {
  if (!m.picture || m.li.classList.contains("lit")) return;
  m.li.classList.add("lit");
  m.candle.setAttribute("aria-pressed", "true");
  sound.chime(12 + 2 * memories.indexOf(m));
  if (calm) { gsap.set(m.flame, { scale: 1 }); return m.picture.draw(1); }
  animate(m.flame, { scale: [0, 1], duration: 900, ease: "outElastic(1, .5)" });
  m.sway = animate(m.flame, { rotate: [-4, 4], skewX: [3, -4], duration: 760, alternate: true, loop: true, ease: "inOutSine" });
  gsap.to(m, { k: 1, duration: 2.8, ease: "sine.inOut", onUpdate: () => m.picture.draw(m.k) });
  const next = memories.find((o) => !o.li.classList.contains("lit"));
  const strip = $("photos");
  if (next && strip.scrollWidth > strip.clientWidth + 4) {
    setTimeout(() => step === MEMORIES && next.li.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" }), 3400);
  }
}
/** Puts the candles out again, for a replay. */
function snuff() {
  for (const m of memories) {
    gsap.killTweensOf(m);
    m.sway?.revert();
    m.k = 0;
    m.li.classList.remove("lit");
    m.candle.setAttribute("aria-pressed", "false");
    m.flame.removeAttribute("style");
    m.picture?.draw(0);
  }
  $("photos").scrollLeft = 0;
}

/* ------------------------------------------------------------ 4. the wish, 5. the sky */
$("wish").addEventListener("input", (e) => world.write(tidy(e.target.value, 80)));
$("wish").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); $("wish-form").requestSubmit(); }
});
$("wish-form").addEventListener("submit", (e) => {
  e.preventDefault();
  $("wish").blur();
  move(async () => {
    hush();
    sound.start();
    sound.chime(7);
    await world.release();
    show(FINALE);
  });
});

const letter = $("letter");
function writeLetter() {
  const p = (text, className = "") => Object.assign(document.createElement("p"), { textContent: text, className, dir: "auto" });
  $("letter-text").replaceChildren(p(name, "pen"), ...story.letter.map((t) => p(t)), ...(story.from ? [p(story.from, "pen")] : []));
}
$("read").addEventListener("click", () => {
  writeLetter();
  letter.showModal();
  if (calm) return;
  animate(letter, { opacity: [0, 1], translateY: [60, 0], rotate: [-2.5, 0], duration: 900, ease: "outExpo" });
  animate(splitText("#letter-text p", { words: true }).words, { opacity: [0, 1], duration: 500, delay: stagger(55, { start: 350 }), ease: "linear" });
});
$("fold").addEventListener("click", () => letter.close());
letter.addEventListener("click", (e) => { if (e.target === letter) letter.close(); });
$("replay").addEventListener("click", () => travel(GIFT));

/* ------------------------------------------------------------ the whole page */
document.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => travel(+b.dataset.go)));
labels.forEach((label, i) => {
  const b = Object.assign(document.createElement("button"), { type: "button", textContent: "." });
  b.setAttribute("aria-label", label);
  b.addEventListener("click", () => travel(i));
  $("steps").append(b);
});
$("sound").addEventListener("click", (e) => {
  const on = e.currentTarget.getAttribute("aria-pressed") !== "true";
  e.currentTarget.setAttribute("aria-pressed", on);
  e.currentTarget.textContent = on ? "sound on" : "sound off";
  sound.setMuted(!on);
});
addEventListener("pointermove", (e) => world?.point(e.clientX, e.clientY));
addEventListener("pointerdown", (e) => {
  if (!world || busy || letter.open || e.target.closest("button, a, input, textarea, label, figure, dialog")) return;
  world.point(e.clientX, e.clientY);
  world.tap(e.clientX, e.clientY);
  if (step === FINALE) sound.chime(5 + Math.floor(Math.random() * 8));
});

const still = async () => {};
try {
  world = await createWorld(world_, { year: story.year, girl: story.girl, calm, onFirework: sound.firework });
} catch (e) { // no WebGPU and no WebGL: the story is told without the scenery
  console.warn("The 3D world could not start.", e);
  world = { backend: "none", go: still, open: still, release: still, write() {}, point() {}, tap() {} };
}
document.body.dataset.backend = world.backend;
$("loading").remove();
if (name) greet(name);
invite();
show(GIFT);
await Promise.all(memories.map(async (m, i) => {
  m.picture = await makePhoto(m.li.querySelector("canvas"), story.photos[i]);
  m.picture.draw(m.k);
}));
