import { traceCircle, traceRect, toX, toY } from '../projection.js';
import { box, drum, dot, line, poly, at, shade, glow } from './toolkit.js';

const chevron = (g, x, y, size, alpha) => {
  g.fillStyle = `rgba(255,255,255,${alpha})`;
  g.beginPath();
  for (const [dx, dy] of [[-0.6, -0.7], [0, -0.35], [0.6, -0.7], [0, 0.8]]) g.lineTo(toX(x + dx * size), toY(y + dy * size));
  g.fill();
};

export function drawSpawn(g, spawn, color, active, t) {
  const [x0, y0, x1, y1] = spawn.rect;
  traceRect(g, x0 + 0.4, y0 + 0.4, x1 - x0 - 0.8, y1 - y0 - 0.8);
  g.fillStyle = `${color}${active ? '3a' : '16'}`;
  g.fill();
  g.strokeStyle = `${color}${active ? 'cc' : '44'}`;
  g.lineWidth = 2;
  g.stroke();
  if (!active) return;
  const [cx] = spawn.center;
  for (let i = 0; i < 3; i++) {
    const k = (t * 0.5 + i / 3) % 1;
    chevron(g, cx, y0 + 2 + k * (y1 - y0 - 3), 1.6, 0.75 * Math.sin(k * Math.PI));
  }
}

export function drawCheckpoint(g, { target: [x, y] }, t) {
  const pulse = 1.5 + Math.sin(t * 2) * 0.12;
  traceCircle(g, x, y, pulse);
  g.fillStyle = 'rgba(60,150,255,0.16)'; g.fill();
  g.strokeStyle = 'rgba(40,110,220,0.75)'; g.lineWidth = 2; g.stroke();
  traceCircle(g, x, y, 0.9);
  g.strokeStyle = 'rgba(230,246,255,0.9)'; g.lineWidth = 1.4; g.stroke();
}

export const banner = {
  height: 40,
  draw(g, t) {
    line(g, '#5c4630', 2.4, 0, 0, 0, -36);
    const w = Math.sin(t * 3) * 2;
    poly(g, '#2f7ae0', 0, -36, 9, -34 + w, 18, -35 - w, 14, -29, 18, -23 - w, 9, -22 + w, 0, -24);
    dot(g, '#ffd34d', 0, -37, 2.2);
  },
};

/** Moored below the exit with its bow to the south. Origin is the middle of the stern. */
export const ship = {
  box: { w: 270, h: 420, ox: 135, oy: 100 },
  draw(g) {
    const hull = '#7a5233';
    const deck = '#a87a4d';
    const mast = '#5e3f27';
    const rail = 24;
    const outline = (z, k) => [[-3.1, 0.2], [3.1, 0.2], [3.6, 4], [3.1, 7.4], [1.5, 9.8], [0, 10.6], [-1.5, 9.8], [-3.1, 7.4], [-3.6, 4]].flatMap(([x, y]) => at(x * k, y, z));
    poly(g, 'rgba(12,20,38,0.45)', ...outline(-6, 1.04));
    poly(g, shade(hull, -0.5), ...outline(0, 0.94));
    poly(g, shade(hull, -0.35), ...at(-3.6, 4, rail), ...at(-3.1, 7.4, rail), ...at(-1.5, 9.8, rail), ...at(0, 10.6, rail), ...at(0, 10.6, 0), ...at(-1.4, 9.8, 0), ...at(-2.9, 7.4, 0), ...at(-3.4, 4, 0));
    poly(g, shade(hull, -0.55), ...at(3.6, 4, rail), ...at(3.1, 7.4, rail), ...at(1.5, 9.8, rail), ...at(0, 10.6, rail), ...at(0, 10.6, 0), ...at(1.4, 9.8, 0), ...at(2.9, 7.4, 0), ...at(3.4, 4, 0));
    line(g, '#d9b878', 2, ...at(-3.3, 6.6, 12), ...at(-1.5, 9.8, 12), ...at(0, 10.6, 12), ...at(1.5, 9.8, 12), ...at(3.3, 6.6, 12));
    poly(g, deck, ...outline(rail, 1));
    g.save();
    g.beginPath();
    const pts = outline(rail, 1);
    for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
    g.clip();
    for (let x = -3; x <= 3; x++) line(g, shade(deck, -0.2), 1.2, ...at(x, 0, rail), ...at(x, 11, rail));
    g.restore();
    g.strokeStyle = '#d9b878'; g.lineWidth = 4;
    g.beginPath();
    for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
    g.closePath(); g.stroke();
    box(g, shade(deck, -0.12), 0, 1.1, rail, 1.7, 1.3, 3);
    box(g, hull, 0, 8.6, rail, 1.5, 0.9, 5);
    line(g, mast, 6, ...at(0, 10, rail + 4), ...at(0, 12, rail + 14));
    for (const [y, h, w] of [[3.4, 82, 2.7], [7, 66, 2.1]]) {
      drum(g, mast, 0, y, rail, 0.2, h, 0.13);
      const sail = (z0, z1, s) => {
        const [cx, cy] = at(0, y, rail);
        const half = s * 32;
        g.fillStyle = '#ece7da';
        g.beginPath();
        g.moveTo(cx - half * 0.88, cy - z1); g.lineTo(cx + half * 0.88, cy - z1);
        g.quadraticCurveTo(cx + half * 1.08, cy - (z0 + z1) / 2, cx + half, cy - z0);
        g.quadraticCurveTo(cx, cy - z0 + 14, cx - half, cy - z0);
        g.quadraticCurveTo(cx - half * 1.08, cy - (z0 + z1) / 2, cx - half * 0.88, cy - z1);
        g.fill();
        poly(g, '#3f78c9', cx - 8, cy - z1, cx + 8, cy - z1, cx + 8, cy - z0 + 7, cx - 8, cy - z0 + 7);
        line(g, mast, 4, cx - half * 0.92, cy - z1, cx + half * 0.92, cy - z1);
      };
      sail(h * 0.3, h * 0.94, w * 0.86);
      const [fx, fy] = at(0, y, rail + h);
      poly(g, '#3f78c9', fx, fy - 12, fx + 20, fy - 7, fx, fy - 2);
      line(g, mast, 2, fx, fy, fx, fy - 13);
    }
  },
};

export function drawExit(g, load, t) {
  const [x0, y0, x1, y1] = load.trigger;
  traceRect(g, x0, y0, x1 - x0, y1 - y0);
  g.fillStyle = 'rgba(255,196,84,0.30)'; g.fill();
  g.strokeStyle = 'rgba(255,170,50,0.9)'; g.lineWidth = 2.4; g.stroke();
  const cx = toX((x0 + x1) / 2); const cy = toY((y0 + y1) / 2);
  glow(g, '#ffc04a', cx, cy, 130 + Math.sin(t * 2) * 6, 0.45);
}
