// Lightweight procedural Web Audio sound effects (no external assets)

let ctx = null;
let muted = false;

function ensureCtx() {
  if (!ctx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    ctx = new AudioCtx();
  }
  return ctx;
}

export function unlockAudio() {
  if (muted) return;
  const c = ensureCtx();
  if (c && c.state === 'suspended') {
    c.resume().catch(() => {});
  }
}

function scheduleTone(c, freq, endFreq, duration, type, gainVal, delay) {
  const t = c.currentTime + delay;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + duration);
  gain.gain.setValueAtTime(0.001, t);
  gain.gain.linearRampToValueAtTime(gainVal, t + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(t);
  osc.stop(t + duration + 0.02);
}

function tone(freq, endFreq, duration, type = 'sine', gainVal = 0.18, delay = 0) {
  if (muted) return;
  try {
    const c = ensureCtx();
    if (!c) return;
    if (c.state === 'suspended') {
      c.resume()
        .then(() => {
          if (!muted) scheduleTone(c, freq, endFreq, duration, type, gainVal, delay);
        })
        .catch(() => {});
    } else {
      scheduleTone(c, freq, endFreq, duration, type, gainVal, delay);
    }
  } catch {
    // Ignore audio errors
  }
}

export function setMuted(value) {
  muted = Boolean(value);
  if (!ctx) return;
  if (muted) {
    ctx.suspend().catch(() => {});
  } else {
    ctx.resume().catch(() => {});
  }
}

export function isMuted() {
  return muted;
}

export function playScoop() {
  tone(260, 420, 0.09, 'triangle', 0.16);
}

export function playThrow() {
  tone(360, 140, 0.16, 'sine', 0.18);
}

export function playPlace(isSnowman) {
  if (isSnowman) {
    tone(523.25, 523.25, 0.14, 'triangle', 0.18, 0);
    tone(659.25, 659.25, 0.14, 'triangle', 0.18, 0.08);
    tone(783.99, 783.99, 0.25, 'triangle', 0.2, 0.16);
  } else {
    tone(210, 125, 0.1, 'sine', 0.18);
  }
}

export function playHit() {
  tone(180, 65, 0.18, 'triangle', 0.2);
}
