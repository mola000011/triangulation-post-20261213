// Tiny WebAudio synth: no files, no network. Created lazily on first input so
// browsers do not block it; every call is safe before that (silent no-op).

let ctx = null;
let muted = false;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type, gain, slideTo, delay) {
  if (muted) return;
  const ac = ensureAudio();
  if (!ac) return;
  const t0 = ac.currentTime + (delay || 0);
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(gain || 0.12, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  select() { tone(660, 0.07, 'triangle', 0.08); },
  move() { tone(330, 0.12, 'sine', 0.08, 440); },
  post() { tone(520, 0.1, 'square', 0.05); tone(780, 0.14, 'square', 0.05, null, 0.09); },
  shot() { tone(900, 0.16, 'sawtooth', 0.07, 220); },
  triShot() {
    tone(523, 0.14, 'triangle', 0.12);
    tone(659, 0.14, 'triangle', 0.12, null, 0.08);
    tone(1046, 0.28, 'triangle', 0.14, null, 0.16);
    tone(1400, 0.3, 'sine', 0.08, 700, 0.16);
  },
  hurt() { tone(180, 0.18, 'sawtooth', 0.09, 90); },
  down() { tone(400, 0.4, 'triangle', 0.12, 60); },
  turn() { tone(440, 0.1, 'triangle', 0.08); tone(587, 0.12, 'triangle', 0.08, null, 0.1); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, 'triangle', 0.12, null, i * 0.13)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.34, 'triangle', 0.11, null, i * 0.15)); },
  denied() { tone(160, 0.12, 'square', 0.06); },
};
