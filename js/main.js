import { joinRoom } from './net.js';
import {
  COLS,
  list,
  clamp,
  col,
  floor,
  addSnow,
  circles,
  hitStack,
  findStackUnder,
  createBurst
} from './physics.js';
import { createRenderer } from './render.js';
import { setMuted, isMuted, unlockAudio, playScoop, playThrow, playPlace, playHit } from './audio.js';

const $ = (id) => document.getElementById(id);
const canvas = $('c');
const renderer = createRenderer(canvas);

let { W, H } = renderer.resize();
window.addEventListener('resize', () => {
  ({ W, H } = renderer.resize());
});

const savedTheme = (() => {
  try {
    return localStorage.getItem('snowbuddies-theme') === 'day' ? 'day' : 'night';
  } catch {
    return 'night';
  }
})();

const state = {
  theme: savedTheme,
  side: 0,
  code: '',
  room: null,
  started: false,
  friend: null,
  netMsg: 'Connecting…',
  ground: Array(COLS).fill(16),
  stacks: [],
  throws: [],
  balls: [],
  bits: [],
  seen: new Set(),
  dirty: true,
  held: null,
  roll: null,
  ptr: null,
  flakes: Array.from({ length: 140 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 1 + Math.random() * 2.5,
    s: 0.03 + Math.random() * 0.06
  }))
};

let trail = [];
let rolled = 0;
let lastMove = 0;
let px0 = null;

function applyTheme(theme) {
  state.theme = theme;
  document.documentElement.dataset.theme = theme;
  const isDay = theme === 'day';
  $('icon-sun').hidden = isDay;
  $('icon-moon').hidden = !isDay;
  $('menu-icon-sun').hidden = isDay;
  $('menu-icon-moon').hidden = !isDay;
  try {
    localStorage.setItem('snowbuddies-theme', theme);
  } catch {
    // Ignore storage errors
  }
}

applyTheme(state.theme);

const urlCode = new URLSearchParams(window.location.search).get('code');
$('code').value =
  (urlCode && urlCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8)) ||
  Math.random().toString(36).slice(2, 7).toUpperCase();

const storageKey = () => `snow2-${state.code}-${state.side}`;

function updateSnowmanCount() {
  const count = state.stacks.filter((s) => s.length >= 4).length;
  $('snowman-num').textContent = String(count);
}

function copyInviteLink(btn) {
  const code = $('code').value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '') || state.code || 'SNOW';
  const url = `${window.location.origin}${window.location.pathname}?code=${code}`;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard
      .writeText(url)
      .then(() => {
        const label = btn.querySelector('span');
        if (label) {
          const orig = label.textContent;
          label.textContent = 'Copied';
          setTimeout(() => {
            label.textContent = orig;
          }, 1500);
        }
      })
      .catch(() => {});
  }
}

function placeBall(x, r, y) {
  const s = y !== undefined && findStackUnder(state.stacks, state.ground, x, y, r, W, H);
  if (s) {
    s.push(Math.min(r, s[s.length - 1] * 0.8));
    const top = circles(s, state.ground, W, H).pop();
    const isSnowman = s.length === 4;
    createBurst(state.bits, top.x, top.y, isSnowman ? 22 : 14, '#fff');
    playPlace(isSnowman);
  } else {
    state.stacks.push([clamp(x / W, 0, 1), r]);
    playPlace(false);
  }
  if (state.stacks.length > 24) state.stacks.shift();
  state.dirty = true;
  updateSnowmanCount();
}

function dropRoll() {
  if (state.roll) {
    placeBall(state.roll.x, state.roll.r / W);
    state.roll = null;
  }
  rolled = 0;
}

function startGame(side) {
  unlockAudio();
  state.side = side;
  state.code = $('code').value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '') || 'SNOW';
  state.netMsg = 'Connecting…';
  state.friend = null;
  state.balls = [];
  state.bits = [];
  state.throws = [];
  state.seen = new Set();
  state.held = null;
  state.roll = null;
  $('menu').hidden = true;
  $('hud').hidden = false;

  try {
    const saved = JSON.parse(localStorage.getItem(storageKey()));
    if (saved && Array.isArray(saved.g) && Array.isArray(saved.o)) {
      state.ground = saved.g;
      state.stacks = saved.o;
    } else {
      state.ground = Array(COLS).fill(16);
      state.stacks = [];
    }
  } catch {
    state.ground = Array(COLS).fill(16);
    state.stacks = [];
  }
  updateSnowmanCount();

  state.started = true;
  try {
    state.room = joinRoom('snowbuddies-x7-' + state.code.toLowerCase(), (msg) => {
      state.netMsg = msg;
    });
    state.room.onPeers((ch) => {
      for (const p of ch.joined) {
        for (const t of list(p.presence.th)) state.seen.add(p.peer + t[0]);
      }
      for (const p of ch.updated) {
        if (p.sameTab) continue;
        for (const t of list(p.presence.th)) {
          if (state.seen.has(p.peer + t[0])) continue;
          state.seen.add(p.peer + t[0]);
          const [, x, y, vx, vy, r] = t.map(Number);
          state.balls.push({ x, y, vx, vy, r: Math.min(r, 0.06), age: 0 });
        }
      }
      state.friend = ch.peers.filter((p) => !p.sameTab && p.presence.side != null).pop() || null;
    });
    state.dirty = true;
  } catch {
    state.netMsg = 'could not connect, playing solo';
  }
}

function goHome() {
  dropRoll();
  state.held = null;
  state.started = false;
  if (state.room) {
    state.room.destroy();
    state.room = null;
  }
  state.friend = null;
  $('hud').hidden = true;
  $('help-toast').hidden = true;
  $('menu').hidden = false;
}

$('L').onclick = () => startGame(0);
$('R').onclick = () => startGame(1);
$('btn-home').onclick = goHome;
$('btn-copy-code').onclick = () => copyInviteLink($('btn-copy-code'));
$('btn-invite').onclick = () => copyInviteLink($('btn-invite'));

$('btn-theme').onclick = () => applyTheme(state.theme === 'day' ? 'night' : 'day');
$('btn-menu-theme').onclick = () => applyTheme(state.theme === 'day' ? 'night' : 'day');

$('btn-sound').onclick = () => {
  const nextMuted = !isMuted();
  setMuted(nextMuted);
  $('icon-sound-on').hidden = nextMuted;
  $('icon-sound-off').hidden = !nextMuted;
  $('icon-sound-on').style.display = nextMuted ? 'none' : '';
  $('icon-sound-off').style.display = nextMuted ? '' : 'none';
  if (!nextMuted) {
    unlockAudio();
    playScoop();
  }
};

$('btn-reset').onclick = () => {
  state.ground = Array(COLS).fill(16);
  state.stacks = [];
  state.balls = [];
  state.roll = null;
  state.dirty = true;
  updateSnowmanCount();
};

$('btn-help').onclick = () => {
  $('help-toast').hidden = !$('help-toast').hidden;
};

setInterval(() => {
  if (!state.started || !state.dirty) return;
  state.dirty = false;
  const gr = state.ground.map((n) => Math.round(n * 10) / 10);
  const o = state.stacks.map((q) => q.map((n) => Math.round(n * 1000) / 1000));
  try {
    localStorage.setItem(storageKey(), JSON.stringify({ g: gr, o }));
  } catch {
    // Ignore storage quota errors
  }
  if (state.room) {
    state.room.presence({ side: state.side, w: { g: gr, o }, th: state.throws }).catch(() => {
      state.dirty = true;
    });
  }
}, 50);

canvas.onpointerdown = (e) => {
  if (!state.started) return;
  unlockAudio();
  const x = e.clientX;
  const y = e.clientY;
  state.ptr = { x, y };
  canvas.setPointerCapture(e.pointerId);
  trail = [{ x, y, t: performance.now() }];

  if (state.roll) {
    state.held = { x: state.roll.x, y, targetX: x, targetY: y, vx: 0, vy: 0, r: state.roll.r / W };
    state.roll = null;
    playScoop();
    return;
  }

  const i = hitStack(state.stacks, state.ground, x, y, 10, W, H);
  if (i >= 0) {
    const s = state.stacks[i];
    state.held = { x, y, targetX: x, targetY: y, vx: 0, vy: 0, r: s.pop() };
    if (s.length < 2) state.stacks.splice(i, 1);
    updateSnowmanCount();
    playScoop();
  } else if (y > floor(state.ground, x, H, W) - 20) {
    state.held = { x, y, targetX: x, targetY: y, vx: 0, vy: 0, r: 0.018 };
    addSnow(state.ground, col(x, W), -4);
    playScoop();
  }
  state.dirty = true;
};

canvas.onpointermove = (e) => {
  if (!state.started) return;
  const x = e.clientX;
  const y = e.clientY;
  const now = performance.now();
  state.ptr = { x, y };

  if (state.held) {
    const prev = trail[trail.length - 1];
    if (prev) {
      const segDt = Math.max(0.008, (now - prev.t) / 1000);
      const instVx = (x - prev.x) / segDt;
      const instVy = (y - prev.y) / segDt;
      state.held.vx = state.held.vx * 0.55 + instVx * 0.45;
      state.held.vy = state.held.vy * 0.55 + instVy * 0.45;
    }
    state.held.targetX = x;
    state.held.targetY = y;
    trail.push({ x, y, t: now });
    trail = trail.filter((p) => now - p.t < 90);
    return;
  }

  const dtMove = Math.max(0.008, (now - lastMove) / 1000);
  const dx = px0 === null ? 0 : x - px0;
  const speed = Math.abs(dx) / dtMove;
  px0 = x;
  lastMove = now;

  const top = floor(state.ground, x, H, W);
  const near = y > top - 30;
  canvas.style.cursor = hitStack(state.stacks, state.ground, x, y, 6, W, H) >= 0 ? 'grab' : 'default';

  if (!near) {
    if (state.roll) {
      if (Math.abs(state.roll.vx) > 15) state.roll.coasting = true;
      else dropRoll();
    }
    return;
  }

  if (state.roll) {
    if (state.roll.coasting && Math.abs(x - state.roll.x) > state.roll.r + 32) {
      return;
    }
    state.roll.coasting = false;
    state.roll.targetX = x;
    const instVx = clamp(dx / dtMove, -1000, 1000);
    state.roll.vx = state.roll.vx * 0.7 + instVx * 0.3;
    const paceFactor = clamp(1 - Math.max(0, speed - 450) / 500, 0.35, 1);
    state.roll.targetR = Math.min(W * 0.045, (state.roll.targetR ?? state.roll.r) + Math.abs(dx) * 0.042 * paceFactor);
    addSnow(state.ground, col(x + Math.sign(dx) * state.roll.r, W), -0.6);
    state.dirty = true;
    return;
  }

  if (y > top + 6 && dx) {
    const c = col(x, W);
    const over = clamp((((y - top) * 200) / H) * 0.45, 0, 8);
    const j = clamp(c + Math.sign(dx) * 2, 0, COLS - 1);
    addSnow(state.ground, c, -over);
    addSnow(state.ground, j, over);
    state.dirty = true;
  }

  if (speed < 750) {
    // If hovering near an existing single-ball stack, resume growing it instead of creating a new one
    const existingIdx = state.stacks.findIndex(
      (st) => st.length === 2 && Math.abs(x - st[0] * W) < st[1] * W + 18
    );
    if (existingIdx >= 0) {
      const existing = state.stacks.splice(existingIdx, 1)[0];
      const rPx = existing[1] * W;
      state.roll = { x, targetX: x, r: rPx, targetR: rPx, vx: clamp(dx / dtMove, -600, 600), coasting: false };
      state.dirty = true;
      return;
    }

    rolled += Math.abs(dx);
    if (rolled > 100 && Number(state.ground[col(x, W)]) > 5) {
      const rPx = W * 0.012;
      state.roll = { x, targetX: x, r: rPx, targetR: rPx, vx: clamp(dx / dtMove, -600, 600), coasting: false };
    }
  } else {
    rolled = 0;
  }
};

canvas.onpointerup = (e) => {
  if (!state.held) return;
  const b = { x: e.clientX, y: e.clientY, t: performance.now() };
  const a = trail.find((p) => b.t - p.t < 100) || b;
  const dt = Math.max(0.03, (b.t - a.t) / 1000);
  const trailVx = (b.x - a.x) / dt;
  const trailVy = (b.y - a.y) / dt;
  // Blend recent pointer EMA with trail velocity for smooth, responsive throws
  const vx = trailVx * 0.6 + (state.held.vx || 0) * 0.4;
  const vy = trailVy * 0.6 + (state.held.vy || 0) * 0.4;
  const speed = Math.hypot(vx, vy);

  const top = findStackUnder(state.stacks, state.ground, b.x, b.y, state.held.r, W, H);
  const tc = top && circles(top, state.ground, W, H).pop();

  if (top && speed < 600 && tc.y - tc.r - (b.y + state.held.r * W) < 28) {
    placeBall(b.x, state.held.r, b.y);
  } else {
    const n = (v) => Math.round(clamp(v, -3.2, 3.2) * 1000) / 1000;
    const fast = speed >= 260;
    // Slightly weight larger snowballs while keeping small ones snappy
    const sizeScale = clamp(1.12 - state.held.r * 5, 0.85, 1.15);
    const t = {
      x: state.side + b.x / W,
      y: 1 - b.y / H,
      vx: fast ? n((vx / W) * 1.25 * sizeScale) : 0,
      vy: fast ? n((-vy / H) * 1.25 * sizeScale) : 0,
      r: state.held.r,
      age: 0
    };
    state.balls.push(t);
    if (fast) {
      playThrow();
      state.throws = [...state.throws.slice(-4), [Date.now(), n(t.x), n(t.y), t.vx, t.vy, n(t.r)]];
      state.dirty = true;
    }
  }
  state.held = null;
};

canvas.onpointercancel = () => {
  if (state.held) placeBall(state.held.x, state.held.r);
  state.held = null;
};

canvas.onpointerleave = () => {
  if (!state.held) {
    state.ptr = null;
    if (state.roll) {
      if (Math.abs(state.roll.vx) > 15) state.roll.coasting = true;
      else dropRoll();
    }
  }
  px0 = null;
};

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;

  if (state.roll) {
    if (state.roll.coasting || now - lastMove > 55) {
      const step = state.roll.vx * dt;
      state.roll.x += step;
      state.roll.r = Math.min(W * 0.045, state.roll.r + Math.abs(step) * 0.03);
      state.roll.targetR = state.roll.r;
      state.roll.vx *= Math.pow(0.12, dt);

      const outLeft = state.roll.x <= 0 && state.roll.vx < -25;
      const outRight = state.roll.x >= W && state.roll.vx > 25;
      if (outLeft || outRight) {
        const edgeX = outRight ? W : 0;
        const rFrac = state.roll.r / W;
        const groundY = floor(state.ground, edgeX, H, W) - state.roll.r;
        const n = (v) => Math.round(clamp(v, -3.2, 3.2) * 1000) / 1000;
        const t = {
          x: (((state.side + (outRight ? 1.005 : -0.005)) % 2) + 2) % 2,
          y: 1 - groundY / H,
          vx: n(state.roll.vx / W),
          vy: 0.22,
          r: rFrac,
          age: 0
        };
        state.balls.push(t);
        state.throws = [...state.throws.slice(-4), [Date.now(), n(t.x), n(t.y), t.vx, t.vy, n(t.r)]];
        state.roll = null;
        rolled = 0;
        state.dirty = true;
        playThrow();
      } else if (Math.abs(state.roll.vx) <= 25) {
        state.roll.x = clamp(state.roll.x, state.roll.r, W - state.roll.r);
        if (Math.abs(state.roll.vx) < 10) {
          state.roll.vx = 0;
          if (state.roll.coasting) dropRoll();
        }
      }
    } else {
      if (state.roll.targetX !== undefined) {
        state.roll.x += (state.roll.targetX - state.roll.x) * Math.min(1, dt * 24);
      }
      if (state.roll.targetR !== undefined) {
        state.roll.r += (state.roll.targetR - state.roll.r) * Math.min(1, dt * 16);
      }
    }
  }

  if (state.held) {
    const hLerp = Math.min(1, dt * 32);
    if (state.held.targetX !== undefined) state.held.x += (state.held.targetX - state.held.x) * hLerp;
    if (state.held.targetY !== undefined) state.held.y += (state.held.targetY - state.held.y) * hLerp;
  }

  if (state.started && Math.random() < dt * 14) {
    const i = (Math.random() * COLS) | 0;
    if (state.ground[i] < 28) {
      addSnow(state.ground, i, 0.8);
      state.dirty = true;
    }
  }

  for (const f of state.flakes) {
    f.y = (f.y + f.s * dt) % 1;
  }

  for (let i = 0; i < COLS - 1; i++) {
    const m = (state.ground[i] - state.ground[i + 1]) * Math.min(0.25, dt * 3);
    state.ground[i] -= m;
    state.ground[i + 1] += m;
    if (Math.abs(m) > 0.05) state.dirty = true;
  }

  state.balls = state.balls.filter((b) => {
    b.age += dt;
    b.vx *= Math.pow(0.9, dt);
    b.vy = b.vy * Math.pow(0.97, dt) - 1.6 * dt;
    b.x = (((b.x + b.vx * dt) % 2) + 2) % 2;
    b.y += b.vy * dt;
    if (b.age > 12) return false;

    const lx = ((b.x - state.side) % 2 + 2) % 2;
    const x = lx * W;
    const y = H * (1 - b.y);
    const r = b.r * W;

    if (lx >= 1) {
      const w = state.friend && state.friend.presence.w;
      if (!w) return b.y > 0;
      const fx = (lx - 1) * W;
      return !(b.age > 0.05 && (y >= floor(list(w.g), fx, H, W) || hitStack(list(w.o), list(w.g), fx, y, r, W, H) >= 0));
    }

    const i = b.age > 0.05 ? hitStack(state.stacks, state.ground, x, y, r, W, H) : -1;
    if (i >= 0) {
      const st = state.stacks.splice(i, 1)[0];
      const cs = circles(st, state.ground, W, H);
      cs.forEach((c) => createBurst(state.bits, c.x, c.y));
      createBurst(state.bits, x, y);
      addSnow(state.ground, col(st[0] * W, W), ((cs.reduce((a, c) => a + c.r, r) * 200) / H) * 1.5);
      state.dirty = true;
      updateSnowmanCount();
      playHit();
      return false;
    }

    if (y + r >= floor(state.ground, x, H, W)) {
      createBurst(state.bits, x, y);
      placeBall(x, b.r * 0.85);
      return false;
    }

    return true;
  });

  state.bits = state.bits.filter((p) => {
    p.t -= dt;
    p.vy += 500 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    return p.t > 0;
  });

  if (state.started) {
    if (state.friend && state.friend.presence.side === state.side && state.room) {
      const me = state.room.peers().find((p) => p.sameTab);
      if (me && me.peer > state.friend.peer) {
        state.side = 1 - state.side;
        state.balls = [];
        state.dirty = true;
      }
    }
    const statusText = `Code ${state.code} · ${state.side ? 'Right' : 'Left'} · ${
      state.netMsg || (state.friend ? 'Friend here' : 'Waiting for friend…')
    }`;
    if ($('status').textContent !== statusText) $('status').textContent = statusText;
  }

  renderer.draw(state, now);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
