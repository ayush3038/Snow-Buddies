import { circles, floor } from './physics.js';

const SCARF_COLORS = ['#e63946', '#2a9d8f', '#f4a261', '#457b9d', '#9b5de5'];

const stars = Array.from({ length: 48 }, () => ({
  x: Math.random(),
  y: Math.random() * 0.62,
  r: 0.7 + Math.random() * 1.2,
  phase: Math.random() * Math.PI * 2
}));

const pines = Array.from({ length: 14 }, (_, i) => ({
  x: (i + 0.3 + Math.random() * 0.4) / 14,
  h: 0.05 + Math.random() * 0.05
}));

const THEMES = {
  night: {
    sky: '#14213d',
    mountain: '#1b2d52',
    pine: '#152544',
    snow: '#e8f1fc',
    snowRim: '#ffffff',
    ballShade: '#dce8f7',
    ballRim: 'rgba(175, 202, 236, 0.35)',
    contactShadow: 'rgba(20, 42, 82, 0.14)',
    flake: 'rgba(255, 255, 255, 0.68)',
    hint: 'rgba(255, 255, 255, 0.75)'
  },
  day: {
    sky: '#cfe5f7',
    mountain: '#b3cfe8',
    pine: '#8eb3d6',
    snow: '#f6faff',
    snowRim: '#dce8f5',
    ballShade: '#e4eef9',
    ballRim: 'rgba(130, 166, 206, 0.45)',
    contactShadow: 'rgba(30, 64, 110, 0.12)',
    flake: 'rgba(255, 255, 255, 0.85)',
    hint: 'rgba(30, 64, 110, 0.55)'
  }
};

export function createRenderer(canvas) {
  const g = canvas.getContext('2d');
  const gaze = new WeakMap();
  let W = 0;
  let H = 0;

  function resize() {
    const d = window.devicePixelRatio || 1;
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = W * d;
    canvas.height = H * d;
    g.setTransform(d, 0, 0, d, 0, 0);
    return { W, H };
  }

  function circle(x, y, r, color) {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }

  function drawContactShadow(x, y, r, theme) {
    g.fillStyle = theme.contactShadow;
    g.beginPath();
    g.ellipse(x + r * 0.08, y, r * 0.88, Math.max(2, r * 0.2), 0, 0, Math.PI * 2);
    g.fill();
  }

  function drawBall(x, y, r, theme) {
    g.save();
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fillStyle = theme.ballShade;
    g.fill();
    g.clip();
    circle(x - r * 0.14, y - r * 0.14, r * 0.96, '#ffffff');
    g.restore();

    g.strokeStyle = theme.ballRim;
    g.lineWidth = Math.max(1, r * 0.045);
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.stroke();
  }

  function drawBackdrop(theme, isDay, now) {
    g.fillStyle = theme.sky;
    g.fillRect(0, 0, W, H);

    const mx = W * 0.84;
    const my = H * 0.15;
    const mr = Math.max(16, Math.min(28, W * 0.026));

    if (isDay) {
      circle(mx, my, mr, '#fde68a');
    } else {
      for (const s of stars) {
        const alpha = 0.3 + 0.5 * (0.5 + 0.5 * Math.sin(now / 1200 + s.phase));
        g.fillStyle = `rgba(235, 245, 255, ${alpha.toFixed(2)})`;
        g.beginPath();
        g.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2);
        g.fill();
      }
      circle(mx, my, mr, '#fff6cc');
      circle(mx + mr * 0.38, my - mr * 0.18, mr * 0.86, theme.sky);
    }

    const baseY = H * 0.88;
    g.fillStyle = theme.mountain;
    g.beginPath();
    g.moveTo(0, H);
    g.lineTo(0, baseY - H * 0.09);
    g.lineTo(W * 0.18, baseY - H * 0.17);
    g.lineTo(W * 0.36, baseY - H * 0.08);
    g.lineTo(W * 0.58, baseY - H * 0.21);
    g.lineTo(W * 0.79, baseY - H * 0.1);
    g.lineTo(W, baseY - H * 0.16);
    g.lineTo(W, H);
    g.closePath();
    g.fill();

    g.fillStyle = theme.pine;
    for (const p of pines) {
      const px = p.x * W;
      const ph = p.h * H;
      const py = baseY - H * 0.04;
      const pw = ph * 0.55;
      g.beginPath();
      g.moveTo(px, py - ph);
      g.lineTo(px - pw, py);
      g.lineTo(px + pw, py);
      g.closePath();
      g.fill();
    }
  }

  function drawGround(ground, theme) {
    g.fillStyle = theme.snow;
    g.beginPath();
    g.moveTo(0, H);
    g.lineTo(0, floor(ground, 0, H, W));
    for (let x = 4; x < W + 4; x += 4) {
      g.lineTo(Math.min(x, W), floor(ground, x, H, W));
    }
    g.lineTo(W, H);
    g.closePath();
    g.fill();

    g.strokeStyle = theme.snowRim;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, floor(ground, 0, H, W));
    for (let x = 4; x < W + 4; x += 4) {
      g.lineTo(Math.min(x, W), floor(ground, x, H, W));
    }
    g.stroke();
  }

  function drawSnowman(st, state, theme) {
    const c = circles(st, state.ground, W, H);
    if (c.length > 0) {
      const base = c[0];
      drawContactShadow(base.x, base.y + base.r * 0.92, base.r, theme);
    }
    c.forEach((q) => drawBall(q.x, q.y, q.r, theme));
    if (c.length < 2) return;

    const t = c[c.length - 1];
    const m = c[c.length - 2];
    const r = t.r;

    g.strokeStyle = '#7a5230';
    g.lineWidth = Math.max(1.5, r * 0.14);
    g.lineCap = 'round';
    g.beginPath();
    for (const d of [-1, 1]) {
      g.moveTo(m.x + d * m.r * 0.85, m.y);
      g.lineTo(m.x + d * m.r * 1.7, m.y - m.r * 0.6);
    }
    g.stroke();

    for (const offset of [-0.25, 0.15]) {
      circle(m.x, m.y + m.r * offset, Math.max(1.5, r * 0.1), '#222');
    }

    const scarfColor = SCARF_COLORS[Math.floor((st[0] * 100 + (st[1] || 0) * 1000) % SCARF_COLORS.length)];
    const neckY = t.y + r * 0.78;
    g.strokeStyle = scarfColor;
    g.lineWidth = Math.max(3, r * 0.28);
    g.beginPath();
    g.moveTo(t.x - r * 0.7, neckY);
    g.lineTo(t.x + r * 0.7, neckY);
    g.stroke();
    g.lineWidth = Math.max(2.5, r * 0.22);
    g.beginPath();
    g.moveTo(t.x + r * 0.35, neckY);
    g.lineTo(t.x + r * 0.55, neckY + r * 0.85);
    g.stroke();

    const q = state.held || (state.roll && { x: state.roll.x, y: floor(state.ground, state.roll.x, H, W) }) || state.ptr;
    let dx = 0;
    let dy = 0;
    if (q) {
      const a = q.x - t.x;
      const b = q.y - t.y;
      const d = Math.hypot(a, b) || 1;
      const k = Math.min(1, d / (r * 3));
      dx = (a / d) * k;
      dy = (b / d) * k;
    }
    const e = gaze.get(st) || [0, 0];
    e[0] += (dx - e[0]) * 0.18;
    e[1] += (dy - e[1]) * 0.18;
    gaze.set(st, e);

    const fx = t.x + e[0] * r * 0.3;
    const fy = t.y + e[1] * r * 0.2;
    for (const d of [-1, 1]) {
      circle(fx + d * r * 0.33, fy - r * 0.22, r * 0.17, '#dbe6f7');
      circle(fx + d * r * 0.33 + e[0] * r * 0.08, fy - r * 0.22 + e[1] * r * 0.08, r * 0.11, '#222');
    }

    g.fillStyle = '#f4831f';
    g.beginPath();
    g.moveTo(fx - r * 0.1, fy);
    g.lineTo(fx + r * 0.1, fy + r * 0.2);
    g.lineTo(fx + e[0] * r * 0.75, fy + r * 0.12 + e[1] * r * 0.55);
    g.closePath();
    g.fill();

    if (c.length === 3) {
      g.fillStyle = '#1f232d';
      g.fillRect(t.x - r, t.y - r * 0.95, r * 2, r * 0.22);
      g.fillRect(t.x - r * 0.6, t.y - r * 1.8, r * 1.2, r * 0.9);
      g.fillStyle = scarfColor;
      g.fillRect(t.x - r * 0.6, t.y - r * 1.12, r * 1.2, r * 0.18);
    }
  }

  function drawIncomingHint(b, theme) {
    const y = Math.max(48, Math.min(H - 48, H * (1 - b.y)));
    const x = b.vx < 0 ? W - 18 : 18;
    circle(x, y, 7, theme.hint);
  }

  function draw(state, now) {
    const isDay = state.theme === 'day';
    const theme = isDay ? THEMES.day : THEMES.night;

    drawBackdrop(theme, isDay, now);

    for (const f of state.flakes) {
      const fx = (f.x + Math.sin(now / 1500 + f.y * 9) * 0.015) * W;
      circle(((fx % W) + W) % W, f.y * H, f.r, theme.flake);
    }

    drawGround(state.ground, theme);

    for (const st of state.stacks) {
      drawSnowman(st, state, theme);
    }

    for (const b of state.balls) {
      const lx = ((b.x - state.side) % 2 + 2) % 2;
      if (lx >= 1) {
        if (b.y > 0 && b.y < 1) drawIncomingHint(b, theme);
        continue;
      }
      drawBall(lx * W, H * (1 - b.y), b.r * W, theme);
    }

    for (const p of state.bits) {
      circle(p.x, p.y, p.r || 3, p.color || '#fff');
    }

    if (state.roll) {
      const ry = floor(state.ground, state.roll.x, H, W);
      drawContactShadow(state.roll.x, ry, state.roll.r, theme);
      drawBall(state.roll.x, ry - state.roll.r, state.roll.r, theme);
    }
    if (state.held) {
      drawBall(state.held.x, state.held.y, state.held.r * W, theme);
    }
  }

  return { resize, draw };
}
