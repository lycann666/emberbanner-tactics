// audio.js — tiny WebAudio voices, no files: clicks, steel, embers, a banner horn.
let ctx = null;
function ac() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}
function tone(freq, dur, type = "sine", gain = 0.08, slide = 0, delay = 0) {
  const a = ac(); if (!a) return;
  const t = a.currentTime + delay;
  const osc = a.createOscillator(), g = a.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(a.destination); osc.start(t); osc.stop(t + dur + 0.02);
}
function noise(dur, gain = 0.05, delay = 0) {
  const a = ac(); if (!a) return;
  const t = a.currentTime + delay;
  const buf = a.createBuffer(1, a.sampleRate * dur, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = a.createBufferSource(); src.buffer = buf;
  const g = a.createGain(); g.gain.value = gain;
  const f = a.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 900;
  src.connect(f).connect(g).connect(a.destination); src.start(t);
}
export const sfx = {
  select: () => tone(660, 0.07, "triangle", 0.05),
  step: () => noise(0.05, 0.02),
  swing: () => noise(0.12, 0.06),
  hit: () => { tone(160, 0.14, "square", 0.06, -70); noise(0.1, 0.05); },
  miss: () => tone(900, 0.16, "sine", 0.04, -500),
  nova: () => { noise(0.45, 0.11); tone(90, 0.4, "sawtooth", 0.05, 60); },
  mend: () => { tone(523, 0.18, "sine", 0.05); tone(784, 0.24, "sine", 0.05, 0, 0.1); },
  fall: () => tone(220, 0.35, "triangle", 0.07, -140),
  horn: () => { tone(392, 0.3, "sawtooth", 0.05); tone(587, 0.45, "sawtooth", 0.05, 0, 0.16); },
  defeat: () => { tone(330, 0.35, "sawtooth", 0.05); tone(196, 0.6, "sawtooth", 0.05, 0, 0.25); },
};
