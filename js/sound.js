// Synthesised sound design — no audio files needed.
let ctx = null;
let master = null;
export let soundOn = true;

export function unlockAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.6;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
}
export const setSound = (on) => { soundOn = on; };

function tone(freq, start, dur, { type = 'sine', vol = 0.3, attack = 0.01, release = 0.4, detune = 0 } = {}) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type; o.frequency.value = freq; o.detune.value = detune;
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(vol, start + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur + release);
  o.connect(g); g.connect(master);
  o.start(start); o.stop(start + dur + release + 0.05);
}

function noise(start, dur, vol = 0.2, freq = 800) {
  const len = Math.ceil(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, start);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  src.connect(f); f.connect(g); g.connect(master);
  src.start(start);
}

const ok = () => soundOn && ctx && ctx.state === 'running';

export const sfx = {
  // Deep cinematic hit
  stinger() {
    if (!ok()) return; const t = ctx.currentTime;
    [55, 82.4, 110, 164.8].forEach((f, i) => tone(f, t, 1.2, { type: i % 2 ? 'sawtooth' : 'triangle', vol: 0.18, attack: 0.005, release: 2.2 }));
    noise(t, 0.6, 0.35, 120);
  },
  // Snare roll building tension
  drumroll(seconds = 2.4) {
    if (!ok()) return; const t = ctx.currentTime;
    const n = Math.floor(seconds * 22);
    for (let i = 0; i < n; i++) noise(t + i / 22, 0.08, 0.05 + (i / n) * 0.22, 1800);
    tone(55, t + seconds, 0.8, { type: 'triangle', vol: 0.35, release: 1.6 });
    noise(t + seconds, 0.5, 0.4, 200);
  },
  // Faithful reveal — warm major chord
  faithful() {
    if (!ok()) return; const t = ctx.currentTime;
    [261.6, 329.6, 392, 523.2].forEach((f, i) => tone(f, t + i * 0.06, 1.4, { type: 'triangle', vol: 0.12, release: 2 }));
  },
  // Traitor reveal — dissonant low cluster
  traitor() {
    if (!ok()) return; const t = ctx.currentTime;
    [65.4, 69.3, 98, 103.8].forEach((f) => tone(f, t, 1.6, { type: 'sawtooth', vol: 0.11, release: 2.4 }));
    noise(t, 1, 0.3, 90);
  },
  tick() { if (!ok()) return; tone(1200, ctx.currentTime, 0.02, { type: 'square', vol: 0.05, release: 0.05 }); },
  chime() { if (!ok()) return; const t = ctx.currentTime; tone(880, t, 0.2, { vol: 0.12, release: 0.8 }); tone(1318.5, t + 0.08, 0.2, { vol: 0.08, release: 1 }); },
  vote() { if (!ok()) return; const t = ctx.currentTime; tone(196, t, 0.1, { type: 'triangle', vol: 0.25, release: 0.5 }); noise(t, 0.15, 0.15, 400); },
  shield() { if (!ok()) return; const t = ctx.currentTime; [523.2, 659.3, 784, 1046.5].forEach((f, i) => tone(f, t + i * 0.09, 0.3, { type: 'triangle', vol: 0.1, release: 1 })); },
  wind(seconds = 6) { if (!ok()) return; noise(ctx.currentTime, seconds, 0.06, 300); },
};
