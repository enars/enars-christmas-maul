import { plinth, box, drum, barrel, heading, glow, dot, poly, line, shade, at } from './toolkit.js';

const CONCRETE = '#8b919c';
const STEEL = '#7f90a7';
const DARK = '#3d4757';
const WOOD = '#96693f';
const YELLOW = '#f0b429';
const ION = '#58c4ff';
const WHITE = '#dfe6ef';

const rocket = (g, x, y, dx, dy, len, w, body, tip) => {
  const nx = -dy; const ny = dx;
  poly(g, tip, x - dx * 2 + nx * w * 1.6, y - dy * 2 + ny * w * 1.6, x + dx * len * 0.3, y + dy * len * 0.3, x - dx * 2 - nx * w * 1.6, y - dy * 2 - ny * w * 1.6);
  poly(g, body, x + nx * w, y + ny * w, x + dx * len * 0.7 + nx * w, y + dy * len * 0.7 + ny * w, x + dx * len * 0.7 - nx * w, y + dy * len * 0.7 - ny * w, x - nx * w, y - ny * w);
  poly(g, shade(body, -0.25), x, y, x + dx * len * 0.7, y + dy * len * 0.7, x + dx * len * 0.7 - nx * w, y + dy * len * 0.7 - ny * w, x - nx * w, y - ny * w);
  poly(g, tip, x + dx * len * 0.7 + nx * w, y + dy * len * 0.7 + ny * w, x + dx * len, y + dy * len, x + dx * len * 0.7 - nx * w, y + dy * len * 0.7 - ny * w);
};

export const tech = {
  'enhanced-arrow-tower': {
    height: 44, muzzle: 28,
    base(g, seat) {
      plinth(g, CONCRETE, seat, 1.6);
      for (const [x, y] of [[-0.44, -0.4], [0.44, -0.4], [-0.44, 0.46], [0.44, 0.46]]) box(g, WOOD, x, y, 5, 0.17, 0.16, 15);
      line(g, shade(WOOD, -0.35), 2.4, ...at(-0.44, 0.54, 6), ...at(0.44, 0.54, 19));
      line(g, shade(WOOD, -0.35), 2.4, ...at(0.44, 0.54, 6), ...at(-0.44, 0.54, 19));
      box(g, WOOD, 0, 0, 20, 1.2, 1.15, 4);
      for (const x of [-0.3, 0, 0.3]) line(g, shade(WOOD, -0.2), 1.2, ...at(x, -0.55, 24), ...at(x, 0.55, 24));
    },
    live(g, { aim, recoil }) {
      const d = heading(aim); const n = heading(aim + Math.PI / 2);
      const z = -28; const k = 0.3 - recoil * 0.2;
      barrel(g, STEEL, 28, aim, 0.7, 4, 0, 0.4);
      line(g, YELLOW, 3, d.x * k + n.x * 0.55, z + d.y * k + n.y * 0.55, d.x * 0.52, z + d.y * 0.52, d.x * k - n.x * 0.55, z + d.y * k - n.y * 0.55);
    },
  },
  'sniper-post': {
    height: 58, muzzle: 42,
    base(g, seat) {
      plinth(g, CONCRETE, seat, 1.7);
      box(g, DARK, 0, 0, 5, 1.05, 1, 28, 0.68);
      for (const z of [11, 18, 25]) line(g, STEEL, 2, ...at(-0.3, 0.44 - z * 0.003, z), ...at(0.3, 0.44 - z * 0.003, z));
      box(g, STEEL, 0, 0, 33, 1, 0.95, 5);
    },
    live(g, { aim, recoil }) {
      const front = Math.sin(aim) >= 0;
      const gun = () => {
        const end = barrel(g, DARK, 43, aim, 1.3 - recoil * 0.3, 4);
        if (recoil > 0.6) glow(g, '#ffe28a', end.x, end.y, 13);
      };
      if (!front) gun();
      drum(g, STEEL, 0, 0, 38, 0.33, 6, 0.28);
      drum(g, YELLOW, 0, 0, 44, 0.3, 5, 0.1);
      if (front) gun();
    },
  },
  'v2-rocket-launcher': {
    height: 58, muzzle: 30,
    base(g, seat) {
      plinth(g, CONCRETE, seat);
      box(g, DARK, 0, 0, 5, 1.4, 1.35, 6, 0.9);
      drum(g, STEEL, 0, 0, 11, 0.56, 4, 0.48);
      for (let i = 0; i < 6; i++) {
        const [x, y] = at(-0.7 + i * 0.28, 0.95, 0.4);
        poly(g, i % 2 ? '#22262e' : YELLOW, x - 4, y, x + 1, y, x + 4, y - 4, x - 1, y - 4);
      }
    },
    live(g, { aim, recoil }) {
      const d = heading(aim);
      const lift = 20;
      const len = Math.hypot(d.x, d.y - lift);
      const dx = d.x / len; const dy = (d.y - lift) / len;
      line(g, shade(DARK, -0.3), 9, -dx * 12, -17 - dy * 12, dx * 22, -17 + dy * 22);
      line(g, YELLOW, 2, -dx * 12, -17 - dy * 12, dx * 22, -17 + dy * 22);
      if (recoil < 0.35) rocket(g, -dx * 9, -21 - dy * 9, dx, dy, 42, 6, '#eef1f5', '#d43d33');
      else dot(g, `rgba(220,225,235,${recoil * 0.7})`, -dx * 12, -17 - dy * 12, 14 * (1.4 - recoil));
    },
  },
  'ion-cannon-center': {
    height: 60, muzzle: 36,
    base(g, seat) {
      plinth(g, CONCRETE, seat, 1.96);
      drum(g, DARK, 0, 0, 5, 0.86, 7, 0.82);
      drum(g, ION, 0, 0, 12, 0.8, 2, 0.8);
      drum(g, STEEL, 0, 0, 14, 0.76, 9, 0.5);
    },
    live(g, { t, aim, recoil }) {
      const front = Math.sin(aim) >= 0;
      const gun = () => {
        const end = barrel(g, WHITE, 31, aim, 1.1 - recoil * 0.3, 11, 7, 0.35);
        const d = heading(aim);
        for (const k of [0.5, 0.78]) dot(g, ION, d.x * k, -31 + d.y * k - 7 * k, 6.6, 6.6);
        glow(g, ION, end.x, end.y, 12 + recoil * 24 + Math.sin(t * 5) * 2);
      };
      if (!front) gun();
      drum(g, WHITE, 0, 0, 23, 0.46, 9, 0.3);
      if (front) gun();
    },
  },
  'nuclear-missile-silo': {
    height: 80, muzzle: 60,
    base(g, seat) {
      plinth(g, CONCRETE, seat, 1.98);
      drum(g, CONCRETE, 0, 0, 5, 0.88, 14, 0.8);
      for (let i = 0; i < 9; i++) {
        const a = Math.PI * (0.06 + i * 0.11);
        const x = Math.cos(a) * 26.8; const y = Math.sin(a) * 22.2 - 12;
        poly(g, i % 2 ? '#22262e' : YELLOW, x - 3.6, y - 3.5, x + 3.6, y - 3.5, x + 3.6, y + 3.5, x - 3.6, y + 3.5);
      }
      dot(g, '#171b24', 0, -19, 19, 15.8);
      box(g, DARK, -0.72, -0.15, 17, 0.26, 0.26, 42, 0.7);
      box(g, DARK, 0.72, -0.15, 17, 0.26, 0.26, 42, 0.7);
    },
    live(g, { t, recoil }) {
      const sink = 40 * recoil;
      g.save();
      g.beginPath();
      g.rect(-34, -100, 68, 81);
      g.ellipse(0, -19, 19, 15.8, 0, 0, Math.PI);
      g.clip();
      rocket(g, 0, -10 + sink, 0, -1, 66, 10, '#eef1f5', '#d43d33');
      poly(g, YELLOW, -10, -34 + sink, 10, -34 + sink, 10, -29 + sink, -10, -29 + sink);
      g.restore();
      if (recoil > 0.3) for (let i = 0; i < 4; i++) dot(g, `rgba(225,228,236,${recoil * 0.55})`, (i - 1.5) * 13, -19 - (1 - recoil) * 14, 11);
      dot(g, Math.sin(t * 4) > 0 ? '#ff4b3e' : '#6b2320', ...at(-0.72, -0.15, 61), 3);
    },
  },
};
