// All sound is made here, from nothing: a music box that plays "Auld Lang Syne" (public domain),
// and the fireworks of site/app.js. Browsers allow it only after a tap, so start() runs inside one.
let audio = null, out = null, room = null, noise = null, timer = 0, muted = false;

// [note, beats]; notes are half steps above F4
const TUNE = [
  [-5, 1], [0, 1.5], [0, 0.5], [0, 1], [4, 1], [2, 1.5], [0, 0.5], [2, 1], [4, 1], [0, 1.5], [0, 0.5], [4, 1], [7, 1], [9, 3], [9, 1],
  [7, 1.5], [4, 0.5], [4, 1], [0, 1], [2, 1.5], [0, 0.5], [2, 1], [4, 1], [0, 1.5], [-3, 0.5], [-3, 1], [-5, 1], [0, 3], [9, 1],
  [7, 1.5], [4, 0.5], [4, 1], [0, 1], [2, 1.5], [0, 0.5], [2, 1], [9, 1], [7, 1.5], [4, 0.5], [4, 1], [7, 1], [9, 3], [12, 1],
  [7, 1.5], [4, 0.5], [4, 1], [0, 1], [2, 1.5], [0, 0.5], [2, 1], [4, 1], [0, 1.5], [-3, 0.5], [-3, 1], [-5, 1], [0, 4],
];
const F = [-12, -5, 0, 4], C = [-17, -10, -5, -2], B = [-19, -12, -7, -3], D = [-15, -8, -3, 0];
const CHORDS = [F, C, F, B, F, C, D, F, F, C, F, B, F, C, D, F]; // one for every bar of four beats
const BEAT = 0.68;
const hz = (n) => 349.23 * 2 ** (n / 12);

function tone(at, freq, loud, long, type = "sine", attack = 0.004) {
  const o = audio.createOscillator(), g = audio.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(loud, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + long);
  o.connect(g);
  g.connect(out);
  g.connect(room);
  o.start(at);
  o.stop(at + long + 0.05);
}
/** One tooth of a music box: a clear tone, an octave above it, and a short click of metal. */
function pluck(at, n, loud) {
  tone(at, hz(n + 12), loud, 2.4);
  tone(at, hz(n + 24), loud * 0.32, 1.3);
  tone(at, hz(n + 12) * 5.4, loud * 0.09, 0.16);
}

function play(from) {
  let t = from + BEAT * 0.5;
  for (const [n, beats] of TUNE) {
    pluck(t, n, 0.11);
    t += beats * BEAT;
  }
  CHORDS.forEach((chord, bar) => {
    const at = from + BEAT * (1.5 + bar * 4);
    chord.forEach((n, i) => {
      tone(at, hz(n), 0.022, BEAT * 5.2, "triangle", 0.9);
      pluck(at + BEAT * [0, 1, 2, 3][i], n, 0.026);
    });
  });
  const end = from + BEAT * (1 + CHORDS.length * 4 + 4);
  timer = setTimeout(() => play(end), (end - audio.currentTime - 1) * 1000);
}

export function start() {
  try {
    if (audio) return void audio.resume();
    audio = new (window.AudioContext || window.webkitAudioContext)();
    out = audio.createGain();
    out.gain.value = muted ? 0 : 0.9;
    const squeeze = audio.createDynamicsCompressor();
    out.connect(squeeze).connect(audio.destination);
    noise = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const echo = audio.createBuffer(2, audio.sampleRate * 3, audio.sampleRate); // an open valley
    for (let c = 0; c < 2; c++) {
      const e = echo.getChannelData(c);
      for (let i = 0; i < e.length; i++) e[i] = (Math.random() * 2 - 1) * (1 - i / e.length) ** 3.2;
    }
    room = audio.createConvolver();
    room.buffer = echo;
    const wet = audio.createGain();
    wet.gain.value = 0.55;
    room.connect(wet).connect(out);
    audio.resume();
    play(audio.currentTime + 1.6);
  } catch { audio = null; /* no sound: there is still everything to see */ }
}

function puff(at, type, from, to, loud, long, pan = 0) {
  const s = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain(), p = audio.createStereoPanner();
  s.buffer = noise;
  f.type = type;
  f.frequency.setValueAtTime(from, at);
  f.frequency.exponentialRampToValueAtTime(to, at + long);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(loud, at + Math.min(0.012, long / 4));
  g.gain.exponentialRampToValueAtTime(0.0001, at + long);
  p.pan.value = Math.max(-0.8, Math.min(0.8, pan));
  s.connect(f).connect(g).connect(p).connect(out);
  s.start(at, Math.random() * 0.5, long + 0.05);
}

export function firework({ after = 0, size = 0.6, pan = 0 }) {
  if (audio?.state !== "running") return;
  const now = audio.currentTime, bang = now + after, loud = 0.12 + size * 0.2;
  if (after) puff(now, "bandpass", 500, 1900, 0.02, after, pan);
  puff(bang, "lowpass", 1500, 90, loud, 1.1, pan);
  puff(bang + 0.22, "lowpass", 700, 70, loud * 0.3, 1.2, -pan);
  for (let i = 0; i < 18; i++) {
    const late = 0.25 + Math.random() * 1.3;
    puff(bang + late, "highpass", 2600, 3200, 0.03 * (1.7 - late) * Math.random() + 0.001, 0.035, pan);
  }
}

export const chime = (n = 12) => audio?.state === "running" && [0, 4, 7].forEach((k, i) => pluck(audio.currentTime + i * 0.07, n + k, 0.05));

export function setMuted(value) {
  muted = value;
  if (out) out.gain.setTargetAtTime(muted ? 0 : 0.9, audio.currentTime, 0.05);
}

document.addEventListener("visibilitychange", () => {
  if (!audio) return;
  if (document.hidden) audio.suspend();
  else audio.resume();
});
