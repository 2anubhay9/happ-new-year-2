// Walks the whole story in a real browser, like she would, and fails on any error.
//   npm run build && npm test                 options: --phone --webgl --calm --shots=<folder>
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { preview } from "vite";

const has = (f) => process.argv.includes(f);
const shots = process.argv.find((a) => a.startsWith("--shots="))?.slice(8);
if (shots) mkdirSync(shots, { recursive: true });
const tag = [has("--phone") ? "phone" : "wide", has("--webgl") && "webgl", has("--calm") && "calm"].filter(Boolean).join("-");

const server = await preview({ preview: { port: 0 }, logLevel: "error" });
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist", "--use-angle=d3d11", "--autoplay-policy=no-user-gesture-required"] });
try {
  const context = await browser.newContext({
    ...(has("--phone") ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 810 } }),
    reducedMotion: has("--calm") ? "reduce" : "no-preference",
  });
  const page = await context.newPage(), problems = [];
  // one real picture, two that are still missing
  await page.route("**/photos/1.jpg", (r) => r.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800"><rect width="600" height="800" fill="#468"/><circle cx="300" cy="330" r="170" fill="#fc9"/></svg>' }));
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => {
    // a photo that is not there yet is expected: its drawing takes over
    if (["error", "warning"].includes(m.type()) && !/404/.test(m.text())) problems.push(m.text().slice(0, 600));
  });
  const shot = async (name) => shots && page.screenshot({ path: `${shots}/${tag}-${name}.jpg`, type: "jpeg", quality: 82 });
  const on = (id) => page.waitForSelector(`#s-${id}.on`, { timeout: 45000 });
  const fits = async () => assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, "the page is wider than the screen");

  await page.goto(`${server.resolvedUrls.local[0]}${has("--webgl") ? "?webgl" : ""}`);
  await page.waitForSelector("body[data-backend]", { timeout: 60000 });
  const backend = await page.getAttribute("body", "data-backend");
  console.log(tag, "backend:", backend);
  assert.notEqual(backend, "none");
  await page.waitForTimeout(2200);
  await shot("1-ask");
  await page.click("#gift"); // no name yet: it must stay closed
  assert.equal(await page.isVisible("#s-gift.on"), true);
  await page.fill("#who", "Ada");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(1600);
  assert.match(await page.textContent("#t-gift"), /Ada/);
  await shot("1-gift");
  await fits();
  await page.click("#gift");
  if (shots && !has("--calm")) for (const [i, ms] of [900, 1500, 1700, 1900, 2100].entries()) { await page.waitForTimeout(ms); await shot(`2-open-${i}`); }
  await on("tree");
  await page.waitForTimeout(1500);
  await shot("2-tree-a");
  await page.waitForTimeout(6500);
  await shot("2-tree-b");
  await fits();
  await page.click("#s-tree .go");
  await on("memories");
  await page.waitForTimeout(2500);
  await shot("3-letters");
  for (const candle of await page.$$(".candle")) { await candle.click(); await page.waitForTimeout(900); }
  await shot("3-half");
  await page.waitForTimeout(3200);
  assert.equal(await page.locator(".memory.lit").count(), await page.locator(".memory").count());
  await shot("3-photos");
  await fits();
  await page.click("#s-memories .go");
  await on("wish");
  await page.fill("#wish", "More mornings like the first one");
  await page.waitForTimeout(2600);
  await shot("4-wish");
  await fits();
  await page.click("#wish-form .go");
  if (shots && !has("--calm")) for (const [i, ms] of [1900, 2200, 2400, 2400].entries()) { await page.waitForTimeout(ms); await shot(`4-release-${i}`); }
  await on("finale");
  await page.waitForTimeout(5200);
  await shot("5-finale");
  const { width, height } = page.viewportSize();
  await page.mouse.click(width * 0.25, height * 0.45);
  await page.waitForTimeout(1500);
  await shot("5-tap");
  await fits();
  await page.click("#read");
  await page.waitForTimeout(3500);
  await shot("5-letter");
  await page.keyboard.press("Escape");
  assert.equal(await page.isVisible("#letter"), false);
  const fps = await page.evaluate(() => new Promise((done) => {
    let n = 0; const t = performance.now();
    (function f() { n++; performance.now() - t < 3000 ? requestAnimationFrame(f) : done(Math.round(n / 3)); })();
  }));
  await page.click("#sound");
  assert.equal(await page.textContent("#sound"), "sound off");
  await page.click("#steps button:nth-child(3)");
  await on("memories");
  await page.click("#steps button:nth-child(5)");
  await on("finale");
  await page.click("#replay");
  await on("gift");
  await page.waitForTimeout(2500);
  assert.equal(await page.locator(".memory.lit").count(), 0);
  await shot("6-replay");
  console.log("frames per second in the finale:", fps);
  assert.deepEqual(problems, []);
  console.log("PASS");
} finally {
  await browser.close();
  await server.close();
}
process.exit(process.exitCode ?? 0);
