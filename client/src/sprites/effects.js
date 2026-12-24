import { dot, line, crystal, glow } from './toolkit.js';
import { TILE, PITCH } from '../projection.js';

const ring = (g, color, x, y, r, width) => {
  g.strokeStyle = color; g.lineWidth = width;
  g.beginPath(); g.ellipse(x, y, r, r * PITCH, 0, 0, Math.PI * 2); g.stroke();
};
const splashRadius = (e) => Math.max(8, e.radius * TILE);

const impacts = {
  fire(g, { k, x, y, e }) {
    const r = splashRadius(e);
    glow(g, '#ff7a26', x, y, r * (0.7 + k * 0.6), 1 - k);
    ring(g, `rgba(255,170,60,${1 - k})`, x, y, r * (0.3 + k * 0.7), 2.4 * (1 - k) + 0.4);
    for (let i = 0; i < 5; i++) dot(g, `rgba(255,205,90,${1 - k})`, x + Math.cos(i * 1.26 + 0.4) * r * k, y + Math.sin(i * 1.26 + 0.4) * r * k * PITCH - Math.sin(k * 3) * 7, 1.8);
  },
  tech(g, { k, x, y }) {
    glow(g, '#ffd97a', x, y, 10 * (1 - k * 0.4), 1 - k);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047; const r = 4 + k * 12;
      line(g, `rgba(255,236,170,${1 - k})`, 1.4, x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.5, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.83);
    }
  },
  ice(g, { k, x, y, e }) {
    const r = splashRadius(e);
    ring(g, `rgba(170,228,255,${1 - k})`, x, y, r * (0.4 + k * 0.7), 2);
    g.globalAlpha = 1 - k;
    for (let i = 0; i < 4; i++) crystal(g, '#8fdcff', x + Math.cos(i * 1.57 + 0.5) * r * (0.4 + k * 0.5), y + Math.sin(i * 1.57 + 0.5) * r * PITCH * (0.4 + k * 0.5), 3.4, 8 * (1 - k * 0.5));
    g.globalAlpha = 1;
  },
};

const puff = (color, count, spread, size) => (g, { k, x, y, e: { size: scale = 1 } }) => {
  for (let i = 0; i < count; i++) {
    const a = i * (Math.PI * 2 / count) + 0.5;
    dot(g, `rgba(${color},${0.75 * (1 - k)})`, x + Math.cos(a) * spread * scale * k, y - 7 + Math.sin(a) * spread * scale * PITCH * k - k * 9, size * scale * (1 - k * 0.45));
  }
};

export const effects = {
  default() {},
  impact: (g, p) => (impacts[p.e.element] ?? impacts.tech)(g, p),
  death: puff('240,247,255', 6, 13, 5),
  sold: puff('255,214,96', 8, 22, 6),
  rubble: puff('96,104,122', 9, 26, 8),
  leak(g, { k, x, y }) {
    ring(g, `rgba(255,84,72,${1 - k})`, x, y, 10 + k * 46, 4 * (1 - k) + 0.5);
    ring(g, `rgba(255,150,130,${1 - k})`, x, y, 4 + k * 26, 2);
  },
  gold(g, { k, x, y, e }) {
    if (!e.amount) return;
    g.globalAlpha = Math.min(1, (1 - k) * 2.2);
    g.font = '800 17px system-ui, sans-serif';
    g.textAlign = 'center';
    g.lineWidth = 4; g.strokeStyle = '#3d2a05'; g.fillStyle = '#ffd34d';
    g.strokeText(`+${e.amount}`, x, y - k * 20); g.fillText(`+${e.amount}`, x, y - k * 20);
    g.globalAlpha = 1;
  },
};
