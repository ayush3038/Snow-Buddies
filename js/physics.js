// Snow ground, snowball stacking, collision, and particle helpers

export const COLS = 48;

export const list = (a) => (Array.isArray(a) ? a : []);

export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

export function col(x, w) {
  return clamp(((x / w) * COLS) | 0, 0, COLS - 1);
}

export function floor(gr, x, h, w) {
  const f = (x / w) * COLS - 0.5;
  const i = Math.round(f);
  const t = f - i;
  const v = (k) => Number(gr[clamp(k, 0, COLS - 1)]) || 0;
  const height =
    v(i - 1) * 0.5 * (0.5 - t) ** 2 +
    v(i) * (0.75 - t * t) +
    v(i + 1) * 0.5 * (0.5 + t) ** 2;
  return h - (height * h) / 200;
}

export function addSnow(ground, i, v) {
  for (let d = -3; d <= 3; d++) {
    const j = clamp(i + d, 0, COLS - 1);
    ground[j] = clamp(ground[j] + (v * (4 - Math.abs(d))) / 16, 0, 100);
  }
}

// A stack is [xFrac, bottomRadius, middleRadius?, topRadius?], radii as fractions of W
export function circles(st, gr, w, h) {
  const x = st[0] * w;
  let y = floor(gr, x, h, w);
  return list(st)
    .slice(1, 4)
    .map((k) => {
      const r = k * w;
      y -= r;
      const c = { x, y, r };
      y -= r * 0.65;
      return c;
    });
}

export function hitStack(all, gr, x, y, r, w, h) {
  for (let i = all.length - 1; i >= 0; i--) {
    if (circles(all[i], gr, w, h).some((c) => Math.hypot(x - c.x, y - c.y) < c.r + r * 0.6)) {
      return i;
    }
  }
  return -1;
}

export function findStackUnder(stacks, ground, x, y, r, w, h) {
  return stacks.find((q) => {
    if (q.length >= 4) return false;
    const t = circles(q, ground, w, h).pop();
    return Math.abs(t.x - x) < t.r && y < t.y && t.y - y < t.r + r * w + 40;
  });
}

export function createBurst(bits, x, y, count = 16, color = '#fff') {
  for (let i = 0; i < count; i++) {
    bits.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 260,
      vy: -Math.random() * 220,
      t: 0.5 + Math.random() * 0.25,
      r: 2 + Math.random() * 2,
      color
    });
  }
}
