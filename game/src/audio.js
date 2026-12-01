// Synthesised sound effects. No audio files: every sound is a small
// oscillator/noise burst built with the Web Audio API, so the game loads
// nothing over the network and still has pickups, hits and a dawn chime.

let ctx = null;
let muted = false;

function ensureCtx() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try {
    ctx = new AC();
  } catch {
    return null;
  }
  return ctx;
}

export function unlockAudio() {
  ensureCtx();
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type, vol, slideTo) {
  if (muted) return;
  const c = ensureCtx();
  if (!c) return;
  const t0 = c.currentTime;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, vol, lowFreq) {
  if (muted) return;
  const c = ensureCtx();
  if (!c) return;
  const t0 = c.currentTime;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const filter = c.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowFreq;
  const gain = c.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(c.destination);
  src.start(t0);
}

export const sfx = {
  chop() { noiseBurst(0.09, 0.25, 900); tone(140, 0.08, 'triangle', 0.2, 70); },
  pickup() { tone(660, 0.09, 'sine', 0.22, 990); },
  craft() { tone(523, 0.1, 'triangle', 0.2); setTimeout(() => tone(784, 0.14, 'triangle', 0.2), 90); },
  fire() { noiseBurst(0.35, 0.14, 500); tone(220, 0.3, 'sawtooth', 0.05, 110); },
  eat() { tone(440, 0.07, 'sine', 0.2, 330); setTimeout(() => tone(520, 0.07, 'sine', 0.18, 390), 80); },
  hurt() { tone(180, 0.22, 'sawtooth', 0.28, 60); noiseBurst(0.15, 0.2, 400); },
  swing() { noiseBurst(0.12, 0.16, 1800); },
  wolfHit() { tone(300, 0.12, 'square', 0.14, 120); },
  growl() { tone(70, 0.7, 'sawtooth', 0.16, 45); },
  dawn() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'sine', 0.16), i * 130)); },
  dusk() { [392, 330, 262].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'sine', 0.13), i * 150)); },
  win() { [523, 659, 784, 1047, 1319].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.18), i * 140)); },
  lose() { [330, 262, 196, 131].forEach((f, i) => setTimeout(() => tone(f, 0.5, 'triangle', 0.16), i * 170)); },
  denied() { tone(160, 0.15, 'square', 0.12, 120); },
};
