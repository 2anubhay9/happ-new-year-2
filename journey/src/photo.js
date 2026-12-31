// A photo that starts as ASCII and turns real, letter by letter, from the candle upwards.
const W = 480, H = 560, CW = 8, CH = 14, RAMP = " .:-=+*oxHN%#@";

/** Stands in for a picture that is not there yet, and says which file it is waiting for. */
function mock(kind, src) {
  const c = Object.assign(document.createElement("canvas"), { width: W, height: H }).getContext("2d");
  const sky = c.createLinearGradient(0, 0, 0, H);
  [[0, "#131a45"], [0.62, "#53346b"], [0.8, "#d9774a"], [1, "#2a1a38"]].forEach((s) => sky.addColorStop(...s));
  c.fillStyle = sky;
  c.fillRect(0, 0, W, H);
  c.fillStyle = "#ffe9c4";
  for (let i = 0; i < 70; i++) c.fillRect((i * 197) % W, (i * 89) % 330, 2 + (i % 3), 2 + (i % 3));
  const glow = (x, y, r, colour) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, colour);
    g.addColorStop(1, "transparent");
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
  };
  if (kind === "heart") {
    glow(240, 230, 230, "#ff5a4a99");
    c.fillStyle = "#ff4b55";
    c.beginPath();
    c.moveTo(240, 350);
    c.bezierCurveTo(70, 235, 110, 110, 190, 120);
    c.bezierCurveTo(225, 124, 238, 155, 240, 172);
    c.bezierCurveTo(242, 155, 255, 124, 290, 120);
    c.bezierCurveTo(370, 110, 410, 235, 240, 350);
    c.fill();
  } else if (kind === "lantern") {
    [[170, 250, 1], [310, 170, 0.78]].forEach(([x, y, s]) => {
      glow(x, y, 190 * s, "#ffb45299");
      const g = c.createLinearGradient(0, y - 80 * s, 0, y + 80 * s);
      g.addColorStop(0, "#d9571c");
      g.addColorStop(1, "#fff0b8");
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(x - 38 * s, y + 80 * s);
      c.quadraticCurveTo(x - 85 * s, y - 40 * s, x - 48 * s, y - 78 * s);
      c.quadraticCurveTo(x, y - 104 * s, x + 48 * s, y - 78 * s);
      c.quadraticCurveTo(x + 85 * s, y - 40 * s, x + 38 * s, y + 80 * s);
      c.fill();
    });
  } else {
    glow(260, 210, 260, "#ffe7a677");
    c.fillStyle = "#fff0c4";
    c.beginPath();
    c.arc(260, 210, 98, 0.9, 5.0);
    c.arc(312, 180, 92, 4.35, 1.55, true);
    c.fill();
  }
  c.fillStyle = "#120d22";
  c.beginPath();
  c.moveTo(0, 455);
  for (let x = 0; x <= W; x += 12) c.lineTo(x, 452 + 16 * Math.sin(x * 0.019) - (x % 48 < 24 ? x % 24 : 24 - (x % 24)) * 0.9);
  c.lineTo(W, H);
  c.lineTo(0, H);
  c.fill();
  c.fillStyle = "#ffd9a0";
  c.font = '22px "JetBrains Mono NL", monospace';
  c.textAlign = "center";
  c.fillText(`your photo: ${src}`, W / 2, 522);
  return c.canvas;
}

const load = (src) => new Promise((done) => {
  const image = new Image();
  image.onload = () => done(image);
  image.onerror = () => done(null);
  image.src = src;
});

export async function makePhoto(canvas, { src, drawing }) {
  canvas.width = W;
  canvas.height = H;
  const real = await load(src), picture = real ?? mock(drawing, src);
  const full = Object.assign(document.createElement("canvas"), { width: W, height: H }).getContext("2d", { willReadFrequently: true });
  const k = Math.max(W / picture.width, H / picture.height); // fills the frame, a little nearer the top: faces are there
  const w = picture.width * k, h = picture.height * k;
  full.imageSmoothingQuality = "high";
  full.drawImage(picture, (W - w) / 2, (H - h) * 0.35, w, h);

  const cols = W / CW, rows = H / CH;
  const small = Object.assign(document.createElement("canvas"), { width: cols, height: rows }).getContext("2d", { willReadFrequently: true });
  small.imageSmoothingQuality = "high";
  small.drawImage(full.canvas, 0, 0, cols, rows);
  const px = small.getImageData(0, 0, cols, rows).data;
  const letters = Object.assign(document.createElement("canvas"), { width: W, height: H }).getContext("2d");
  letters.fillStyle = "#06070f";
  letters.fillRect(0, 0, W, H);
  letters.font = '700 13px "JetBrains Mono NL", monospace';
  letters.textAlign = "center";
  letters.textBaseline = "middle";
  const late = new Float32Array(cols * rows);
  let light = 1, dark = 255; // stretch the tones, so a dim photo still draws well
  const luma = (i) => px[i * 4] * 0.3 + px[i * 4 + 1] * 0.55 + px[i * 4 + 2] * 0.15;
  for (let i = 0; i < late.length; i++) { light = Math.max(light, luma(i)); dark = Math.min(dark, luma(i)); }
  for (let i = 0; i < late.length; i++) {
    const x = i % cols, y = Math.floor(i / cols), l = ((luma(i) - dark) / Math.max(light - dark, 1)) ** 0.8;
    late[i] = Math.hypot((x + 0.5) / cols - 0.5, ((y + 0.5) / rows - 1.05) * 1.17) / 1.35 * 0.82 + Math.random() * 0.18;
    const lift = 1.5;
    letters.fillStyle = `rgb(${[0, 1, 2].map((c) => Math.min(255, px[i * 4 + c] * lift + 26)).join()})`;
    letters.fillText(RAMP[Math.min(RAMP.length - 1, Math.floor(l * RAMP.length))], (x + 0.5) * CW, (y + 0.5) * CH);
  }

  const c = canvas.getContext("2d");
  return {
    real: !!real,
    /** 0 is all letters, 1 is the photo. */
    draw(progress) {
      const p = progress * 1.12;
      c.drawImage(letters.canvas, 0, 0);
      if (progress >= 1) return void c.drawImage(full.canvas, 0, 0);
      for (let i = 0; i < late.length; i++) {
        const gone = p - late[i];
        if (gone < 0) continue;
        const x = (i % cols) * CW, y = Math.floor(i / cols) * CH;
        c.drawImage(full.canvas, x, y, CW, CH, x, y, CW, CH);
        if (gone < 0.09) { // the edge still burns
          c.fillStyle = `rgba(255, 186, 96, ${(1 - gone / 0.09) * 0.85})`;
          c.fillRect(x, y, CW, CH);
        }
      }
    },
  };
}
