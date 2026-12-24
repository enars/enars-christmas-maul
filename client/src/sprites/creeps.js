import { dot, line, poly, shade } from './toolkit.js';

const TAU = Math.PI * 2;
const SCALE = 1.32;
const EYE = '#1b2030';

/** look = {skin, cloth, trim, size, bulk, head(g, facing), held(g, swing), back?(g, swing)}; held is drawn at the right hand. */
const humanoid = (look) => {
  const size = look.size * SCALE;
  const b = look.bulk;
  const arm = (g, x, swing) => line(g, shade(look.skin, -0.25), 2.8, x, -14, x + Math.sign(x) * 0.8, -8 + swing);
  const torso = (g, shadeFrom) => {
    poly(g, look.cloth, -b, -15.5, b, -15.5, b * 0.8 + 0.6, -6, -b * 0.8 - 0.6, -6);
    poly(g, shade(look.cloth, -0.3), b * shadeFrom, -15.5, b, -15.5, b * 0.8 + 0.6, -6, b * shadeFrom, -6);
    line(g, look.trim, 1.6, -b * 0.85, -8, b * 0.85, -8);
  };

  const side = (g, s) => {
    line(g, shade(look.cloth, -0.45), 3.4, -1.5, -7, -2 - s * 4, -0.5 - Math.max(0, s) * 2);
    line(g, shade(look.cloth, -0.6), 3.4, 1.5, -7, 2 + s * 4, -0.5 - Math.max(0, -s) * 2);
    look.back?.(g, s, 'side');
    arm(g, -b * 0.8, -Math.abs(s));
    torso(g, 0.15);
    dot(g, look.skin, 1.2, -19, 4.1);
    dot(g, EYE, 3.4, -19.4, 0.85);
    look.head(g, 'side');
    look.held(g, s);
  };

  const upright = (g, s, facing) => {
    line(g, shade(look.cloth, -0.45), 3.6, -2.2, -7, -2.6, 0.4 - Math.max(0, s) * 3.4);
    line(g, shade(look.cloth, -0.6), 3.6, 2.2, -7, 2.6, 0.4 - Math.max(0, -s) * 3.4);
    if (facing === 'down') look.back?.(g, s, facing);
    arm(g, -b * 0.95, s * 1.6);
    arm(g, b * 0.95, -s * 1.6);
    torso(g, 0.4);
    if (facing === 'up') look.back?.(g, s, facing);
    dot(g, look.skin, 0, -19, 4.3);
    if (facing === 'down') { dot(g, EYE, -1.6, -18.8, 0.85); dot(g, EYE, 1.6, -18.8, 0.85); }
    look.head(g, facing);
    g.save();
    if (facing === 'down') g.scale(-1, 1);
    look.held(g, s);
    g.restore();
  };

  return {
    height: 27 * size, frames: 8, box: { w: 48 * size, h: 48 * size, ox: 24 * size, oy: 38 * size },
    draw(g, { phase, facing }) {
      g.scale(size, size);
      dot(g, 'rgba(16,26,48,0.32)', 0, 0, 8.6, 5.6);
      const s = Math.sin(phase * TAU);
      g.translate(0, -Math.abs(Math.cos(phase * TAU)) * 1.6);
      if (facing === 'side') side(g, s); else upright(g, s, facing);
    },
  };
};

const cap = (g, color, x, y, r) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, Math.PI, 0); g.fill(); };

const scout = humanoid({
  skin: '#e8b98d', cloth: '#4f9a4a', trim: '#e8d58a', size: 0.95, bulk: 4.6,
  head(g, facing) {
    if (facing === 'side') poly(g, '#35753a', -5, -17, -3.5, -23.5, 2, -25, 5.6, -21, 1, -21);
    else if (facing === 'up') poly(g, '#35753a', -4.8, -15.5, -4.6, -21.5, 0, -25.5, 4.6, -21.5, 4.8, -15.5);
    else poly(g, '#35753a', -5, -17.5, -4.6, -21.8, 0, -25.5, 4.6, -21.8, 5, -17.5, 3.2, -21, -3.2, -21);
    poly(g, '#e6584a', -2, -23.5, -7, -28.5, 0, -25.5);
  },
  held(g, s) { line(g, '#7a5433', 1.7, 6.6, -3 + s, 7, -25 + s); poly(g, '#eef4fa', 5, -24 + s, 7, -31 + s, 9, -24 + s); },
});

const engineer = humanoid({
  skin: '#f0c49a', cloth: '#4a6fae', trim: '#c98a3c', size: 0.98, bulk: 5.4,
  head(g, facing) {
    const x = facing === 'side' ? 1 : 0;
    cap(g, '#f5c12e', x, -20, 5.2);
    if (facing === 'up') { poly(g, '#f5c12e', -5.2, -20.2, 5.2, -20.2, 4.2, -16.6, -4.2, -16.6); return; }
    line(g, '#d99f14', 1.8, x - 5.4, -20, x + (facing === 'side' ? 6.4 : 5.4), -20);
    if (facing === 'side') dot(g, '#9ce4ff', 3.4, -18.4, 1.8);
    else { dot(g, '#9ce4ff', -1.8, -18.2, 1.6); dot(g, '#9ce4ff', 1.8, -18.2, 1.6); }
  },
  held(g, s) { line(g, '#c5ced9', 2.2, 6, -8 + s, 10, -15 + s); dot(g, '#c5ced9', 10.8, -16.4 + s, 2.9); dot(g, '#4a6fae', 12, -17.8 + s, 1.3); },
  back(g, s, facing) { if (facing === 'up') { poly(g, '#8a5f35', -4.4, -16, 4.4, -16, 4.4, -8, -4.4, -8); line(g, '#c98a3c', 1.2, -4.4, -12, 4.4, -12); } },
});

const nightRanger = humanoid({
  skin: '#b9a4dc', cloth: '#6a4bad', trim: '#c7cfe6', size: 1.05, bulk: 4.8,
  head(g, facing) {
    const hood = '#3c2870';
    if (facing === 'side') { poly(g, hood, -4.4, -14.5, -5, -21, -1, -26, 4, -23.6, 2.4, -20, 0.6, -14.5); dot(g, '#7dffe2', 3.4, -19.4, 1); return; }
    if (facing === 'up') { poly(g, hood, -4.8, -14.5, -5.2, -21, 0, -26.5, 5.2, -21, 4.8, -14.5); return; }
    poly(g, hood, -5, -14.8, -5.2, -21, 0, -26.5, 5.2, -21, 5, -14.8, 3, -15.5, 3.2, -20.4, 0, -22.4, -3.2, -20.4, -3, -15.5);
    dot(g, '#7dffe2', -1.6, -18.8, 1.05); dot(g, '#7dffe2', 1.6, -18.8, 1.05);
  },
  held(g, s) {
    g.strokeStyle = '#e8edf8'; g.lineWidth = 1.8;
    g.beginPath(); g.arc(2.5, -12.5 + s * 0.5, 8.6, -1.1, 1.1); g.stroke();
    line(g, 'rgba(255,255,255,0.75)', 0.7, 6.4, -20.2 + s * 0.5, 6.4, -4.8 + s * 0.5);
  },
  back(g, s, facing) {
    if (facing === 'side') poly(g, '#432e7d', -4.4, -15, -1.5, -15, -4 - s, -2.5, -9 - s * 1.5, -3.5);
    else poly(g, '#432e7d', -4.6, -15.5, 4.6, -15.5, 7 + s, -2.5, -7 + s, -2.5);
  },
});

const barbarian = humanoid({
  skin: '#d9986b', cloth: '#a9512f', trim: '#e2c08a', size: 1.24, bulk: 6.6,
  head(g, facing) {
    const x = facing === 'side' ? 1 : 0;
    poly(g, '#e8dccb', -7.4, -16.8, 7.4, -16.8, 6, -13.4, 0, -14.8, -6, -13.4);
    if (facing === 'side') poly(g, '#c8622a', -0.5, -17, 5, -17, 3.4, -11.5);
    if (facing === 'down') poly(g, '#c8622a', -3.6, -17, 3.6, -17, 0, -10.8);
    cap(g, '#8792a5', x, -20, 4.9);
    if (facing === 'up') poly(g, '#8792a5', -4.9, -20.2, 4.9, -20.2, 4, -16.4, -4, -16.4);
    line(g, '#f3ead2', 2.1, x - 4, -21.4, x - 8, -23, x - 8.4, -27); line(g, '#f3ead2', 2.1, x + 4, -21.4, x + 8, -23, x + 8.4, -27);
  },
  held(g, s) {
    line(g, '#6b4526', 2, 8, -4 + s, 10, -24 + s);
    poly(g, '#d7e0ea', 9, -24 + s, 15.5, -27 + s, 16, -16 + s, 9, -18.5 + s);
  },
});

const DRAGON = { body: '#dd4640', dark: '#8f2430', belly: '#f6c86b', wing: '#ef7a55', horn: '#f7e4b6' };

const dragonSide = (g, f) => {
  const { body, dark, belly, wing: membrane, horn } = DRAGON;
  const y = -10 - f * 1.6;
  const wing = (ox, oy, lift, fill) => {
    poly(g, fill, ox, y + oy, ox - 9, y + oy - lift, ox - 20, y + oy - lift * 0.75 + 2, ox - 15, y + oy + 1 - lift * 0.3, ox - 9, y + oy + 4 - lift * 0.15);
    line(g, dark, 1.4, ox, y + oy, ox - 9, y + oy - lift, ox - 20, y + oy - lift * 0.75 + 2);
  };
  wing(4, -4, 12 + f * 11, '#a83545');
  line(g, body, 4.5, -8, y + 1, -15, y + 3); line(g, body, 2.6, -14, y + 3, -21, y + 5);
  poly(g, dark, -20, y + 2, -26, y + 6, -20, y + 8);
  dot(g, body, -1, y, 10, 6.4);
  dot(g, belly, 1, y + 2.6, 7, 3.4);
  line(g, body, 5, 6, y - 1, 11, y - 1);
  dot(g, body, 13.5, y - 2, 5.2, 4.4);
  dot(g, shade(body, 0.15), 17, y - 0.4, 3.4, 2.6);
  line(g, horn, 1.6, 11, y - 5.6, 8, y - 10); line(g, horn, 1.6, 14, y - 6, 12, y - 10.6);
  dot(g, '#fff', 14.6, y - 3, 1.6); dot(g, EYE, 15.1, y - 3, 0.8);
  wing(1, 0, 13 + f * 13, membrane);
};

const dragonUpright = (g, f, down) => {
  const { body, dark, belly, wing: membrane, horn } = DRAGON;
  const y = -10 - f * 1.6;
  const tip = -6 - f * 9;
  const tail = () => {
    const d = down ? -1 : 1;
    line(g, body, 4.5, 0, y + d * 5, 0, y + d * 11); line(g, body, 2.8, 0, y + d * 10, 2, y + d * 17);
    poly(g, dark, -1, y + d * 16, 2.5, y + d * 22, 5, y + d * 16);
  };
  const head = () => {
    const hy = down ? y + 9 : y - 9;
    line(g, body, 5.5, 0, y, 0, hy);
    line(g, horn, 1.8, -3, hy - 3, -5.5, hy - 8); line(g, horn, 1.8, 3, hy - 3, 5.5, hy - 8);
    dot(g, body, 0, hy, 5.4, 5);
    if (!down) return;
    dot(g, shade(body, 0.18), 0, hy + 3.4, 3.4, 2.7);
    for (const x of [-2.5, 2.5]) { dot(g, '#fff', x, hy - 0.6, 1.6); dot(g, EYE, x, hy - 0.2, 0.85); }
  };
  if (down) tail(); else head();
  for (const m of [-1, 1]) {
    poly(g, m < 0 ? membrane : shade(membrane, -0.16), m * 4, y - 3, m * 14, y + tip - 4, m * 25, y + tip + 1, m * 20, y + tip * 0.4 + 5, m * 13, y + 5, m * 5, y + 5);
    line(g, dark, 1.5, m * 4, y - 3, m * 14, y + tip - 4, m * 25, y + tip + 1);
  }
  dot(g, body, 0, y, 7, 8);
  if (down) { dot(g, belly, 0, y + 1.5, 4, 5.4); head(); } else { for (const k of [-4, 0, 4]) poly(g, dark, -1.6, y + k + 1.6, 0, y + k - 2.4, 1.6, y + k + 1.6); tail(); }
};

const babyDragon = {
  height: 34, frames: 8, box: { w: 80, h: 80, ox: 40, oy: 50 },
  draw(g, { phase, facing }) {
    const f = Math.sin(phase * TAU);
    g.scale(1.2, 1.2);
    if (facing === 'side') dragonSide(g, f); else dragonUpright(g, f, facing === 'down');
  },
};

export const creeps = {
  default: humanoid({ skin: '#cbd3de', cloth: '#6b7488', trim: '#fff', size: 1, bulk: 5, head() {}, held() {} }),
  scout, engineer, 'night-ranger': nightRanger, barbarian, 'baby-dragon': babyDragon,
};
