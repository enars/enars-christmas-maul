import { TILE, ROW, PITCH } from '../projection.js';

const SCALES = [0.5, 1, 1.5, 2, 3, 4, 5.2];
const cache = new Map();

/** Point in a sprite: cells from the origin (x east, y south) and a height in world pixels. */
export const at = (x, y, z = 0) => [x * TILE, y * ROW - z];

export function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const to = f > 0 ? 255 : 0;
  const k = Math.abs(f);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (to - v) * k));
  return `#${((1 << 24) | (c[0] << 16) | (c[1] << 8) | c[2]).toString(16).slice(1)}`;
}

/**
 * Renders draw(g) once per zoom step and returns a sprite for stamp().
 * box: {w, h, ox, oy} in world pixels, (ox, oy) being the ground point inside the box.
 */
export function cached(key, scale, box, draw) {
  const step = SCALES.find((s) => s >= scale * 0.9) ?? SCALES[SCALES.length - 1];
  const id = `${key}@${step}`;
  let s = cache.get(id);
  if (!s) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(box.w * step);
    canvas.height = Math.ceil(box.h * step);
    const g = canvas.getContext('2d');
    g.setTransform(step, 0, 0, step, box.ox * step, box.oy * step);
    g.lineJoin = 'round'; g.lineCap = 'round';
    draw(g);
    s = { canvas, ...box };
    cache.set(id, s);
  }
  return s;
}

/** Drops cached sprites by key prefix. Phones cap total canvas memory, and Safari frees a canvas late unless it is emptied. */
export function forget(prefix) {
  for (const [id, s] of cache) {
    if (!id.startsWith(prefix)) continue;
    s.canvas.width = 0; s.canvas.height = 0;
    cache.delete(id);
  }
}

export const stamp = (g, s, x, y) => g.drawImage(s.canvas, x - s.ox, y - s.oy, s.w, s.h);

export function poly(g, fill, ...pts) {
  g.fillStyle = fill;
  g.beginPath();
  for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.closePath();
  g.fill();
}

export function line(g, color, width, ...pts) {
  g.strokeStyle = color; g.lineWidth = width;
  g.beginPath();
  for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.stroke();
}

export function dot(g, fill, x, y, rx, ry = rx) {
  g.fillStyle = fill;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  g.fill();
}

export const shadow = (g, r, x = 0, y = 0, alpha = 0.28) => dot(g, `rgba(16,26,48,${alpha})`, x, y, r * TILE, r * ROW);

/** Box centred on (x, y) in cells, w x d cells, from height z up to z + h. taper shrinks the top. */
export function box(g, color, x, y, z, w, d, h, taper = 1) {
  const a = w / 2; const b = d / 2; const c = a * taper; const e = b * taper;
  const t = z + h;
  if (taper < 1) {
    poly(g, shade(color, 0.02), ...at(x - a, y - b, z), ...at(x - a, y + b, z), ...at(x - c, y + e, t), ...at(x - c, y - e, t));
    poly(g, shade(color, -0.4), ...at(x + a, y - b, z), ...at(x + a, y + b, z), ...at(x + c, y + e, t), ...at(x + c, y - e, t));
  }
  poly(g, shade(color, -0.3), ...at(x - a, y + b, z), ...at(x + a, y + b, z), ...at(x + c, y + e, t), ...at(x - c, y + e, t));
  poly(g, shade(color, 0.14), ...at(x - c, y - e, t), ...at(x + c, y - e, t), ...at(x + c, y + e, t), ...at(x - c, y + e, t));
}

/** Upright cylinder or cone (r2 = top radius) centred on (x, y), radii in cells. */
export function drum(g, color, x, y, z, r, h, r2 = r) {
  const [cx, cy] = at(x, y, z);
  const a = r * TILE; const b = r2 * TILE;
  const fill = g.createLinearGradient(cx - a, 0, cx + a, 0);
  fill.addColorStop(0, shade(color, -0.1)); fill.addColorStop(0.35, shade(color, 0.08)); fill.addColorStop(1, shade(color, -0.5));
  g.fillStyle = fill;
  g.beginPath();
  g.ellipse(cx, cy, a, a * PITCH, 0, Math.PI, 0, true);
  g.lineTo(cx + b, cy - h);
  g.ellipse(cx, cy - h, b, b * PITCH, 0, 0, Math.PI, true);
  g.closePath();
  g.fill();
  if (b > 0.5) dot(g, shade(color, 0.2), cx, cy - h, b, b * PITCH);
}

/** Point on a ground circle of r cells at height z. */
export const orbit = (angle, r, z = 0) => at(Math.cos(angle) * r, Math.sin(angle) * r, z);

/** Upright faceted crystal: base centre at screen offset (x, y). lean shifts the tip sideways. */
export function crystal(g, color, x, y, w, h, lean = 0) {
  const s = h * 0.62;
  poly(g, shade(color, 0.35), x - w / 2, y - h * 0.12, x, y, x + lean * 0.6, y - s, x + lean, y - h, x - w / 2 + lean * 0.55, y - s);
  poly(g, shade(color, -0.22), x, y, x + w / 2, y - h * 0.12, x + w / 2 + lean * 0.55, y - s, x + lean, y - h, x + lean * 0.6, y - s);
  line(g, 'rgba(255,255,255,0.75)', 0.7, x, y - 1, x + lean * 0.6, y - s, x + lean, y - h);
}

export function flame(g, x, y, size, t, hot = '#ffd75e', cool = '#f2641f') {
  const sway = Math.sin(t * 9 + x) * size * 0.16;
  const h = size * (1.5 + Math.sin(t * 13 + y) * 0.16);
  const tongue = (fill, k) => {
    g.fillStyle = fill;
    g.beginPath();
    g.moveTo(x, y - h * k);
    g.moveTo(x + sway * k, y - h * k);
    g.quadraticCurveTo(x + size * 0.75 * k, y - h * 0.35 * k, x + size * 0.45 * k, y);
    g.quadraticCurveTo(x, y + size * 0.25 * k, x - size * 0.45 * k, y);
    g.quadraticCurveTo(x - size * 0.75 * k, y - h * 0.35 * k, x + sway * k, y - h * k);
    g.fill();
  };
  tongue(cool, 1); tongue(hot, 0.58);
}

export function glow(g, color, x, y, r, alpha = 1) {
  const s = cached(`glow${color}`, 1, { w: 64, h: 64, ox: 32, oy: 32 }, (c) => {
    const f = c.createRadialGradient(0, 0, 0, 0, 0, 32);
    f.addColorStop(0, color); f.addColorStop(0.35, `${color}88`); f.addColorStop(1, `${color}00`);
    c.fillStyle = f;
    c.fillRect(-32, -32, 64, 64);
  });
  g.globalAlpha = alpha;
  g.drawImage(s.canvas, x - r, y - r, r * 2, r * 2);
  g.globalAlpha = 1;
}

/** Square pad with a rim in the owner's colour; the tower stands on height h. */
export const plinth = (g, color, seat, size = 1.9, h = 5) => {
  const a = size / 2;
  g.fillStyle = 'rgba(16,26,48,0.26)';
  g.fillRect(...at(-a + 0.06, -a + 0.1), size * TILE + 1, size * ROW + 1);
  box(g, color, 0, 0, 0, size, size, h);
  line(g, shade(seat, -0.25), 2.6, ...at(-a + 0.04, a, 1.6), ...at(a - 0.04, a, 1.6));
  g.strokeStyle = seat; g.lineWidth = 2.8;
  const [x, y] = at(-a + 0.05, -a + 0.05, h);
  g.strokeRect(x, y, (size - 0.1) * TILE, (size - 0.1) * ROW);
};

/** Screen direction (one cell long) of a ground angle. */
export const heading = (angle) => ({ x: Math.cos(angle) * TILE, y: Math.sin(angle) * ROW });

/** Barrel from (0, -z) pointing along a ground angle, len in cells. */
export function barrel(g, color, z, angle, len, width, lift = 0, back = 0.2) {
  const d = heading(angle);
  const pts = [-d.x * back, -z - d.y * back, d.x * len, -z + d.y * len - lift];
  line(g, shade(color, -0.55), width + 1.6, ...pts);
  line(g, color, width, ...pts);
  line(g, shade(color, 0.4), width * 0.3, pts[0], pts[1] - width * 0.25, pts[2], pts[3] - width * 0.25);
  return { x: pts[2], y: pts[3] };
}
