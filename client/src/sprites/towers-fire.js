import { plinth, box, drum, flame, glow, dot, poly, line, at, orbit } from './toolkit.js';

const BASALT = '#66514f';
const IRON = '#4a4550';
const BRONZE = '#b0763c';
const LAVA = '#ff7a26';
const CORNERS = [[-0.62, -0.62], [0.62, -0.62], [-0.62, 0.62], [0.62, 0.62]];

export const fire = {
  'flare-tower': {
    height: 44, muzzle: 28,
    base(g, seat) {
      plinth(g, BASALT, seat, 1.6);
      drum(g, IRON, 0, 0.1, 5, 0.42, 4, 0.32);
      drum(g, IRON, 0, 0.1, 9, 0.17, 9, 0.17);
      drum(g, BRONZE, 0, 0.1, 17, 0.24, 7, 0.46);
      dot(g, '#3a1d12', ...at(0, 0.1, 24), 12, 9);
    },
    live(g, { t, recoil }) {
      const [x, y] = at(0, 0.1, 24);
      glow(g, LAVA, x, y - 5, 20 + recoil * 10, 0.6);
      flame(g, x, y + 3, 11 + recoil * 5, t);
    },
  },
  'flame-dancer': {
    height: 54, muzzle: 38,
    base(g, seat) {
      plinth(g, BASALT, seat, 1.76);
      drum(g, IRON, 0, 0, 5, 0.66, 5, 0.52);
      drum(g, BRONZE, 0, 0, 10, 0.15, 20, 0.12);
      drum(g, BRONZE, 0, 0, 29, 0.14, 4, 0.34);
    },
    live(g, { t, recoil }) {
      glow(g, LAVA, 0, -24, 32 + recoil * 8, 0.45);
      const angles = [0, 2.09, 4.19].map((o) => t * (2.4 + recoil) + o);
      const one = (a) => { const [x, y] = orbit(a, 0.6, 11); flame(g, x, y, 8, t + a); };
      angles.filter((a) => Math.sin(a) < 0).forEach(one);
      flame(g, 0, -33, 10 + recoil * 5, t);
      angles.filter((a) => Math.sin(a) >= 0).forEach(one);
    },
  },
  'meteor-watcher': {
    height: 62, muzzle: 40,
    base(g, seat) {
      plinth(g, BASALT, seat);
      drum(g, '#2b1614', 0, 0, 5, 0.62, 3, 0.55);
      dot(g, LAVA, 0, -8, 15, 12);
      dot(g, '#ffc04a', 0, -7, 8, 6);
      for (const [x, y] of CORNERS) box(g, IRON, x, y, 5, 0.42, 0.4, 20, 0.45);
    },
    live(g, { t, recoil }) {
      const y = -36 - Math.sin(t * 1.8) * 2.5 + recoil * 14;
      glow(g, LAVA, 0, y, 30 + recoil * 14, 0.65);
      flame(g, 0, y - 5, 13, t);
      poly(g, '#54332a', -13, y - 2, -6, y - 12, 7, y - 11, 14, y, 7, y + 11, -7, y + 11);
      poly(g, '#80503b', -13, y - 2, -6, y - 12, 7, y - 11, 2, y - 1);
      line(g, '#ffb14a', 2, -8, y + 3, 0, y, 4, y + 7);
      line(g, '#ffb14a', 1.6, 0, y, 9, y - 4);
    },
  },
  'blast-furnace': {
    height: 66, muzzle: 30,
    base(g, seat) {
      plinth(g, BASALT, seat, 1.96);
      box(g, '#8a5f4e', 0, 0, 5, 1.6, 1.5, 24, 0.84);
      box(g, IRON, 0, 0, 29, 1.42, 1.32, 4);
      box(g, IRON, 0.36, -0.28, 33, 0.5, 0.48, 18, 0.84);
      dot(g, '#1b1418', ...at(0.36, -0.28, 51), 6, 5);
      drum(g, BRONZE, -0.32, 0.05, 33, 0.24, 5, 0.18);
      poly(g, '#25100c', ...at(-0.42, 0.74, 7), ...at(0.42, 0.74, 7), ...at(0.4, 0.68, 19), ...at(0, 0.66, 24), ...at(-0.4, 0.68, 19));
      line(g, BRONZE, 2, ...at(-0.72, 0.72, 11), ...at(-0.52, 0.72, 11));
      line(g, BRONZE, 2, ...at(0.52, 0.72, 11), ...at(0.72, 0.72, 11));
    },
    live(g, { t, recoil }) {
      const [x, y] = at(0, 0.74, 8);
      glow(g, LAVA, x, y - 6, 20 + recoil * 14 + Math.sin(t * 7), 0.9);
      flame(g, x, y, 8 + recoil * 4, t);
      const [cx, cy] = at(0.36, -0.28, 52);
      if (recoil > 0) flame(g, cx, cy + 2, 10 * recoil, t);
      for (let i = 0; i < 3; i++) {
        const k = (t * 0.45 + i / 3) % 1;
        dot(g, `rgba(60,58,70,${0.4 * (1 - k)})`, cx + Math.sin(k * 5 + i) * 4, cy - k * 20, 4 + k * 5);
      }
    },
  },
  'flame-staff': {
    height: 80, muzzle: 60,
    base(g, seat) {
      plinth(g, BASALT, seat, 1.96, 6);
      box(g, IRON, 0, 0, 6, 1.2, 1.15, 6, 0.8);
      drum(g, '#7d482f', 0, 0, 12, 0.22, 34, 0.15);
      for (const z of [18, 29, 40]) drum(g, BRONZE, 0, 0, z, 0.25, 3, 0.25);
      line(g, BRONZE, 4, 0, -44, -14, -52, -16, -66, -8, -76);
      line(g, BRONZE, 4, 0, -44, 14, -52, 16, -66, 8, -76);
      for (const [x, y] of CORNERS) drum(g, BRONZE, x * 1.08, y * 1.08, 6, 0.12, 3, 0.18);
    },
    live(g, { t, recoil }) {
      CORNERS.forEach(([x, y], i) => { const [fx, fy] = at(x * 1.08, y * 1.08, 9); flame(g, fx, fy, 6, t + i); });
      const r = 9 + recoil * 4;
      glow(g, LAVA, 0, -61, 38 + recoil * 14, 0.75);
      flame(g, 0, -57, 14 + recoil * 4, t);
      dot(g, '#ffcf55', 0, -60, r); dot(g, '#fff4cc', -2.5, -62.5, r * 0.45);
    },
  },
};
