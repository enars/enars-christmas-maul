import { plinth, box, drum, crystal, barrel, glow, dot, line, poly, orbit } from './toolkit.js';
import { TILE, PITCH } from '../projection.js';

const FROST = '#8fb6d6';
const ICE = '#63c3f0';
const DEEP = '#3a86cf';
const SNOW = '#e9f3fb';
const AURA = '#7fdcff';

export const ice = {
  'icicle-tosser': {
    height: 42, muzzle: 26,
    base(g, seat) {
      plinth(g, FROST, seat, 1.6);
      dot(g, SNOW, 0, -4, 20, 15);
      crystal(g, ICE, -9, -9, 11, 20, -4);
      crystal(g, ICE, 10, -10, 11, 18, 4);
      crystal(g, DEEP, 0, -4, 15, 33);
      crystal(g, ICE, -11, 3, 9, 14, -3);
      crystal(g, ICE, 11, 3, 9, 14, 3);
    },
    live(g, { t, recoil }) {
      glow(g, AURA, 0, -32, 9 + recoil * 14 + Math.sin(t * 3), 0.7);
    },
  },
  'snowball-launcher': {
    height: 44, muzzle: 28,
    base(g, seat) {
      plinth(g, FROST, seat, 1.76);
      drum(g, SNOW, 0, 0, 5, 0.74, 9, 0.52);
      for (const [x, y] of [[-20, 6], [-13, 14], [13, 15], [20, 7]]) { dot(g, '#b9d2e6', x, y + 1.5, 6.5, 6); dot(g, '#ffffff', x, y, 6.2, 5.6); }
    },
    live(g, { aim, recoil }) {
      const front = Math.sin(aim) >= 0;
      const gun = () => {
        const d = barrel(g, DEEP, 18, aim, 0.78 - recoil * 0.25, 14, 6, 0.3);
        dot(g, '#1d4f86', d.x, d.y, 7, 6.4);
        if (recoil < 0.5) dot(g, '#ffffff', d.x, d.y - 1, 5.6);
      };
      if (!front) gun();
      dot(g, SNOW, 0, -20, 11, 9.5);
      if (front) gun();
    },
  },
  'blizzard-master': {
    height: 62, muzzle: 44,
    base(g, seat) {
      plinth(g, FROST, seat);
      box(g, DEEP, 0, 0, 5, 1.35, 1.3, 6, 0.85);
      poly(g, '#3370b5', -18, -2, 0, 6, 0, -42, -9, -36);
      poly(g, '#235186', 18, -2, 0, 6, 0, -42, 9, -36);
      line(g, AURA, 2, -18, -2, 0, 6, 18, -2);
      poly(g, SNOW, -11, -36, 0, -31, 11, -36, 8, -50, 0, -57, -8, -50);
      poly(g, '#152c4d', -6.5, -39, 0, -36, 6.5, -39, 4.5, -48, 0, -51, -4.5, -48);
      dot(g, AURA, -2.4, -43, 1.7); dot(g, AURA, 2.4, -43, 1.7);
    },
    live(g, { t, recoil }) {
      glow(g, AURA, 0, -43, 16 + recoil * 22, 0.5);
      for (let i = 0; i < 5; i++) {
        const [x, y] = orbit(t * (1.6 + recoil * 2) + i * 1.257, 0.8, 12);
        crystal(g, ICE, x, y, 7, 15);
      }
    },
  },
  'water-sprayer': {
    height: 50, muzzle: 36,
    base(g, seat) {
      plinth(g, FROST, seat, 1.96);
      drum(g, '#5f86a8', 0, 0, 5, 0.88, 7, 0.9);
      dot(g, '#2f7fc4', 0, -12, 25, 25 * PITCH);
      dot(g, '#59aee6', -4, -14, 15, 11);
      drum(g, '#cfdde9', 0, 0, 10, 0.24, 18, 0.16);
      drum(g, '#cfdde9', 0, 0, 27, 0.16, 5, 0.4);
    },
    live(g, { t, recoil }) {
      const reach = 0.66 * TILE;
      for (let i = 0; i < 7; i++) {
        const a = i * 0.898 + 0.3;
        const k = (t * 1.3 + i * 0.37) % 1;
        const x = (u) => Math.cos(a) * reach * u;
        const y = (u) => -32 + Math.sin(a) * reach * PITCH * u - Math.sin(u * Math.PI) * 7 + u * u * 18;
        line(g, 'rgba(165,222,252,0.8)', 2.2, x(0), y(0), x(0.3), y(0.3), x(0.6), y(0.6), x(0.85), y(0.85), x(1), y(1));
        dot(g, '#ffffff', x(k), y(k), 2);
      }
      dot(g, '#9ee2ff', 0, -34, 6 + recoil * 9, 5 + recoil * 7);
    },
  },
  'nova-creator': {
    height: 82, muzzle: 50,
    base(g, seat) {
      plinth(g, FROST, seat, 1.98, 6);
      drum(g, DEEP, 0, 0, 6, 0.74, 5, 0.62);
      crystal(g, ICE, -20, -16, 13, 26, -6);
      crystal(g, ICE, 20, -16, 13, 26, 6);
      crystal(g, ICE, -23, 8, 14, 26, -5);
      crystal(g, ICE, 23, 8, 14, 26, 5);
    },
    live(g, { t, recoil }) {
      const y = -18 - Math.sin(t * 1.5) * 2;
      glow(g, AURA, 0, y - 28, 40 + recoil * 26, 0.7);
      const ring = (from, to) => {
        g.strokeStyle = 'rgba(214,244,255,0.95)'; g.lineWidth = 2.8;
        g.beginPath(); g.ellipse(0, y - 26, 27 + recoil * 8, 15 + recoil * 4, -0.12, from, to); g.stroke();
      };
      ring(Math.PI, Math.PI * 2);
      crystal(g, DEEP, 0, y, 24, 60);
      poly(g, 'rgba(255,255,255,0.35)', -8, y - 15, -1.5, y - 9, 0, y - 36, -7, y - 36);
      ring(0, Math.PI);
    },
  },
};
