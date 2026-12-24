import { dot, line, poly, shade } from '../toolkit.js';
import { creature, eyes, halves, TAU } from './parts.js';

const goblin = (g, x, y, facing) => {
  const skin = '#6fbf4a';
  poly(g, skin, x - 2.6, y - 1, x - 8, y - 3, x - 2.4, y + 1.4); poly(g, skin, x + 2.6, y - 1, x + 8, y - 3, x + 2.4, y + 1.4);
  dot(g, skin, x, y, 3.6, 3.3);
  if (facing === 'up') { dot(g, '#7a5433', x, y - 0.8, 3.7, 2.8); return; }
  line(g, '#7a5433', 1.5, x - 3.4, y - 1.6, x + 3.4, y - 1.6);
  if (facing === 'side') dot(g, '#ffe95c', x + 1.8, y - 0.4, 1.4); else eyes(g, '#ffe95c', 1.6, y - 0.4, 1.3);
};

const hovercraft = creature({
  size: 1.16, height: 25, hover: 5, tempo: 2.4, shadow: [12, 7], reach: { side: 25, top: 36, bottom: 12 },
  pose(g, { phase, facing }) {
    const hull = '#d9912a';
    const steel = '#5b6474';
    if (facing === 'side') {
      poly(g, steel, -9, -9, -19, -13, -20, -7, -9, -5); poly(g, '#c9402f', -20, -17, -15, -11, -20, -7);
      halves(g, hull, 0, -7, 12, 6.4); dot(g, '#f7c766', -3, -9.4, 6, 2);
      goblin(g, 2, -14, facing);
      poly(g, 'rgba(170,230,255,0.6)', 5, -12, 9, -17, 10.6, -9.6);
      line(g, steel, 3.4, 8, -5, 16, -4); dot(g, '#2a2f3a', 16, -4, 1.9);
    } else {
      const front = facing === 'down';
      line(g, steel, 3, -9, -7, -15, -5); line(g, steel, 3, 9, -7, 15, -5);
      for (const x of [-15, 15]) { dot(g, '#2a2f3a', x, -5, 3.4, 3.2); dot(g, '#8a93a3', x, -5, 1.6); }
      halves(g, hull, 0, -7.4, 9.6, 7.6);
      if (front) { goblin(g, 0, -13.6, facing); poly(g, 'rgba(170,230,255,0.6)', -5, -10, 5, -10, 3.6, -14, -3.6, -14); dot(g, '#ffe9a8', 0, -4.4, 2.6); dot(g, '#fff', 0, -4.8, 1.3); }
      else { goblin(g, 0, -14, facing); poly(g, '#c9402f', -5, -3, 0, -13, 5, -3); }
    }
    line(g, steel, 1.8, 0, -16, 0, -25);
    g.fillStyle = 'rgba(214,228,244,0.42)'; g.beginPath(); g.ellipse(0, -25, 17, 7, 0, 0, TAU); g.fill();
    for (const o of [0, Math.PI / 2]) { const a = phase * TAU + o; const x = Math.cos(a) * 17; const y = Math.sin(a) * 7; line(g, '#3b4352', 1.8, -x, -25 - y, x, -25 + y); }
    dot(g, '#c9402f', 0, -25, 2);
  },
});

const supplyTank = creature({
  size: 1.42, height: 24, stride: 0.9, bob: 0.4, shadow: [15, 9], reach: { side: 26, top: 34, bottom: 12 },
  pose(g, { phase, facing }) {
    const armor = '#7c8a4e';
    const dark = '#33372f';
    const crate = (x, y, w, h) => { poly(g, '#a87a4d', x - w, y - h, x + w, y - h, x + w, y, x - w, y); line(g, '#6b4526', 1, x - w, y - h, x + w, y); poly(g, '#c99a66', x - w, y - h, x + w, y - h, x + w - 1, y - h - 2.4, x - w + 1, y - h - 2.4); };
    if (facing === 'side') {
      poly(g, dark, -15, -7, 15, -7, 17, -3.6, 14, 0.8, -14, 0.8, -17, -3.6);
      for (let i = 0; i < 5; i++) { const x = -11.6 + i * 5.8; dot(g, '#8a8f80', x, -3, 2.5); const a = phase * TAU + i; line(g, dark, 0.9, x - Math.cos(a) * 2, -3 - Math.sin(a) * 2, x + Math.cos(a) * 2, -3 + Math.sin(a) * 2); }
      poly(g, armor, -14, -7, -13, -13.4, 11, -13.4, 16.4, -7); poly(g, shade(armor, 0.2), -13, -13.4, 11, -13.4, 9.6, -15, -12, -15);
      crate(-9, -15, 4, 5.6);
      poly(g, shade(armor, -0.2), -4, -14.6, -2.6, -21, 6, -21, 8, -14.6); dot(g, shade(armor, 0.15), 1.6, -21, 4.4, 1.7);
      line(g, '#23271f', 4.4, 6, -18, 19, -20.6); line(g, '#59604a', 2.2, 6, -18.4, 19, -21);
    } else {
      const front = facing === 'down';
      for (const d of [-1, 1]) {
        poly(g, dark, d * 7, -16, d * 13, -16, d * 13.6, 1.4, d * 7, 1.4);
        for (let i = 0; i < 5; i++) { const y = -14 + ((i + phase * (front ? 1 : -1) + 1) % 5) * 3; line(g, '#777d6c', 1.1, d * 7.8, y, d * 12.6, y); }
      }
      poly(g, armor, -8.4, -18, 8.4, -18, 9, -3, -9, -3); poly(g, shade(armor, -0.32), -9, -3, 9, -3, 8, 0.4, -8, 0.4);
      if (front) { eyes(g, '#ffe9a8', 6, -1.4, 1.5); crate(0, -17.4, 6, 4.6); }
      dot(g, shade(armor, -0.24), 0, -11.6, 6.2, 5.6); dot(g, shade(armor, 0.16), 0, -13.4, 5.4, 4.6);
      if (front) { line(g, '#23271f', 5, 0, -12, 0, 2); line(g, '#59604a', 2.4, -0.8, -12, -0.8, 1.6); dot(g, '#0f120d', 0, 2.4, 2, 1.6); }
      else { line(g, '#23271f', 4.6, 0, -15, 0, -25); crate(0, -2.4, 6.4, 5.6); }
    }
  },
});

export const vehicles = { hovercraft, 'supply-tank': supplyTank };
