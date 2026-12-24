import { crystal, dot, glow, line, poly, shade } from '../toolkit.js';
import { cap, claws, creature, EYE, eyes, mirrored, spikes } from './parts.js';

/**
 * look: {skin, cloth, trim, size, bulk, legs?, robe?, eye?, headAt? [x when sideways, y, radius], reach? arm length,
 *        clawed?, belly?, head(g, facing), held?(g, swing), back?(g, swing, facing), front?(g, facing)}
 * held is drawn at the right hand; back is drawn behind the body, or over it when facing up.
 */
const humanoid = (look) => {
  const b = look.bulk;
  const [headX, headY, headR] = look.headAt ?? [1.2, -19, 4.2];
  const legColor = look.legs ?? look.cloth;
  const reach = look.reach ?? 6;
  const arm = (g, x, swing) => {
    const hand = [x + Math.sign(x) * 1.2, -14 + reach + swing];
    line(g, shade(look.skin, -0.25), look.armWidth ?? 2.8, x, -14, ...hand);
    if (look.clawed) claws(g, '#f1ead8', ...hand);
  };
  const torso = (g, from) => {
    const hem = look.robe ? 0 : -6;
    const flare = look.robe ? 1.25 : 0.8;
    const wide = b * flare + 0.6;
    poly(g, look.cloth, -b, -15.5, b, -15.5, wide, hem, -wide, hem);
    poly(g, shade(look.cloth, -0.3), b * from, -15.5, b, -15.5, wide, hem, b * from, hem);
    if (look.belly) { dot(g, look.skin, from < 0.3 ? 2 : 0, -9.5, b * 1.02, 6); dot(g, shade(look.skin, 0.12), from < 0.3 ? 1 : -1.4, -10.5, b * 0.7, 4); }
    line(g, look.trim, 1.6, -b * 0.9, -7.6, b * 0.9, -7.6);
  };

  const side = (g, s) => {
    if (!look.robe) {
      line(g, shade(legColor, -0.45), 3.6, -1.5, -7, -2 - s * 4, -0.5 - Math.max(0, s) * 2);
      line(g, shade(legColor, -0.6), 3.6, 1.5, -7, 2 + s * 4, -0.5 - Math.max(0, -s) * 2);
    }
    look.back?.(g, s, 'side');
    arm(g, -b * 0.8, -Math.abs(s));
    torso(g, 0.15);
    dot(g, look.skin, headX, headY, headR);
    dot(g, look.eye ?? EYE, headX + headR * 0.52, headY - 0.4, look.eye ? 1.1 : 0.85);
    look.head(g, 'side');
    if (look.held) look.held(g, s); else arm(g, b * 0.9, s * 1.6);
  };

  const upright = (g, s, facing) => {
    if (!look.robe) {
      line(g, shade(legColor, -0.45), 3.8, -b * 0.45, -7, -b * 0.52, 0.4 - Math.max(0, s) * 3.4);
      line(g, shade(legColor, -0.6), 3.8, b * 0.45, -7, b * 0.52, 0.4 - Math.max(0, -s) * 3.4);
    }
    if (facing === 'down') look.back?.(g, s, facing);
    arm(g, -b * 0.95, s * 1.6);
    arm(g, b * 0.95, -s * 1.6);
    torso(g, 0.4);
    if (facing === 'up') look.back?.(g, s, facing);
    dot(g, look.skin, 0, headY, headR + 0.1);
    if (facing === 'down') eyes(g, look.eye ?? EYE, headR * 0.4, headY + 0.2, look.eye ? 1.1 : 0.85);
    look.head(g, facing);
    if (!look.held) return;
    if (facing === 'down') mirrored(g, () => look.held(g, s)); else look.held(g, s);
  };

  return creature({
    size: look.size, height: look.tall ?? 27, stride: look.stride, shadow: [Math.max(8.6, b * 1.5), Math.max(5.6, b * 0.95)],
    reach: { side: look.wide ?? 24, top: look.top ?? 38, bottom: 10 },
    pose: (g, { s, facing }) => (facing === 'side' ? side(g, s) : upright(g, s, facing)),
  });
};

export const defaultCreep = humanoid({ skin: '#cbd3de', cloth: '#6b7488', trim: '#ffffff', size: 1, bulk: 5, head() {} });

export const scout = humanoid({
  skin: '#e8b98d', cloth: '#4f9a4a', trim: '#e8d58a', size: 0.95, bulk: 4.6,
  head(g, facing) {
    if (facing === 'side') poly(g, '#35753a', -5, -17, -3.5, -23.5, 2, -25, 5.6, -21, 1, -21);
    else if (facing === 'up') poly(g, '#35753a', -4.8, -15.5, -4.6, -21.5, 0, -25.5, 4.6, -21.5, 4.8, -15.5);
    else poly(g, '#35753a', -5, -17.5, -4.6, -21.8, 0, -25.5, 4.6, -21.8, 5, -17.5, 3.2, -21, -3.2, -21);
    poly(g, '#e6584a', -2, -23.5, -7, -28.5, 0, -25.5);
  },
  held(g, s) { line(g, '#7a5433', 1.7, 6.6, -3 + s, 7, -25 + s); poly(g, '#eef4fa', 5, -24 + s, 7, -31 + s, 9, -24 + s); },
});

export const engineer = humanoid({
  skin: '#f0c49a', cloth: '#4a6fae', trim: '#c98a3c', size: 0.98, bulk: 5.4,
  head(g, facing) {
    const x = facing === 'side' ? 1 : 0;
    cap(g, '#f5c12e', x, -20, 5.2);
    if (facing === 'up') { poly(g, '#f5c12e', -5.2, -20.2, 5.2, -20.2, 4.2, -16.6, -4.2, -16.6); return; }
    line(g, '#d99f14', 1.8, x - 5.4, -20, x + (facing === 'side' ? 6.4 : 5.4), -20);
    if (facing === 'side') dot(g, '#9ce4ff', 3.4, -18.4, 1.8); else eyes(g, '#9ce4ff', 1.8, -18.2, 1.6);
  },
  held(g, s) { line(g, '#c5ced9', 2.2, 6, -8 + s, 10, -15 + s); dot(g, '#c5ced9', 10.8, -16.4 + s, 2.9); dot(g, '#4a6fae', 12, -17.8 + s, 1.3); },
  back(g, s, facing) { if (facing === 'up') { poly(g, '#8a5f35', -4.4, -16, 4.4, -16, 4.4, -8, -4.4, -8); line(g, '#c98a3c', 1.2, -4.4, -12, 4.4, -12); } },
});

export const nightRanger = humanoid({
  skin: '#b9a4dc', cloth: '#6a4bad', trim: '#c7cfe6', size: 1.05, bulk: 4.8, eye: '#7dffe2',
  head(g, facing) {
    const hood = '#3c2870';
    if (facing === 'side') { poly(g, hood, -4.4, -14.5, -5, -21, -1, -26, 4, -23.6, 2.4, -20, 0.6, -14.5); return; }
    if (facing === 'up') { poly(g, hood, -4.8, -14.5, -5.2, -21, 0, -26.5, 5.2, -21, 4.8, -14.5); return; }
    poly(g, hood, -5, -14.8, -5.2, -21, 0, -26.5, 5.2, -21, 5, -14.8, 3, -15.5, 3.2, -20.4, 0, -22.4, -3.2, -20.4, -3, -15.5);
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

export const barbarian = humanoid({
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

export const stalker = humanoid({
  skin: '#a495b8', cloth: '#7d6e94', legs: '#6a5b80', trim: '#5a2f38', size: 1.12, bulk: 5.6, tall: 22,
  headAt: [6.5, -14.5, 4.4], reach: 11, clawed: true, eye: '#ffd23e',
  back(g, s, facing) {
    const bone = '#e6dcc6';
    if (facing === 'side') { dot(g, '#7d6e94', -1.5, -15, 6, 4.4); spikes(g, bone, [[-6, -17], [-2.6, -18.6], [0.8, -18.4]], 2.4, 4.4, -1.6); return; }
    dot(g, '#7d6e94', 0, -15.5, 7, 4.2);
    if (facing === 'up') spikes(g, bone, [[0, -17], [0, -13.4], [0, -10]], 3, 4);
  },
  head(g, facing) {
    if (facing === 'up') { dot(g, '#7d6e94', 0, -16.5, 5.4, 4.2); return; }
    const x = facing === 'side' ? 7.6 : 0;
    poly(g, '#4a1c28', x - 2.6, -12.8, x + 2.6, -12.8, x + 1.6, -10.4, x - 1.6, -10.4);
    poly(g, '#ffffff', x - 2, -12.8, x - 1, -12.8, x - 1.5, -11.2); poly(g, '#ffffff', x + 1, -12.8, x + 2, -12.8, x + 1.5, -11.2);
    const w = facing === 'side' ? 2.4 : 4;
    poly(g, '#a495b8', x - w, -17, x - w - 4.4, -20.5, x - w + 1.4, -18.6);
    if (facing !== 'side') poly(g, '#a495b8', w, -17, w + 4.4, -20.5, w - 1.4, -18.6);
  },
});

export const waterRunner = humanoid({
  skin: '#2fa58c', cloth: '#26806f', legs: '#26806f', trim: '#f0a63a', size: 1, bulk: 5, tall: 25,
  headAt: [2.4, -15.5, 7.2], eye: '#ffe95c',
  back(g, s, facing) {
    if (facing === 'side') poly(g, '#f0803a', -3, -21, -11, -23, -8, -17, -12, -13, -4, -12);
  },
  head(g, facing) {
    const fin = '#f0803a';
    poly(g, fin, facing === 'side' ? -2 : -2.4, -21.5, 0, -29, 3.4, -21.8);
    if (facing === 'up') { spikes(g, fin, [[0, -15], [0, -10.5]], 4, 5); return; }
    const x = facing === 'side' ? 4 : 0;
    dot(g, '#c9efcf', x, -12.2, facing === 'side' ? 4.6 : 5.4, 2.6);
    line(g, '#155146', 1.1, x - 3.6, -12.4, x, -11.4, x + 3.8, -12.4);
    if (facing === 'side') { dot(g, '#ffe95c', 6, -17.6, 2.3); dot(g, EYE, 6.8, -17.6, 1); }
    else { eyes(g, '#ffe95c', 3.8, -18.2, 2.3); eyes(g, EYE, 3.6, -17.8, 1); poly(g, fin, -6.6, -17, -12, -20, -11, -13, -6.4, -13); poly(g, fin, 6.6, -17, 12, -20, 11, -13, 6.4, -13); }
  },
  held(g, s) { line(g, '#7a5433', 1.5, 8.5, -2 + s, 9.5, -22 + s); for (const d of [-2, 0, 2]) line(g, '#dfe8f2', 1, 9.4 + d * 0.4, -21 + s, 9.6 + d, -26 + s); },
});

export const iceTroll = humanoid({
  skin: '#4a8fd0', cloth: '#7b4b32', legs: '#4a8fd0', trim: '#e9dcc0', size: 1.16, bulk: 4.6, tall: 28, reach: 8.5,
  headAt: [2.4, -19, 4],
  head(g, facing) {
    const hair = '#ff5a2e';
    if (facing === 'side') { poly(g, hair, -3, -18, -7.5, -25, -2, -24, -2.5, -30, 2, -26, 5, -29.5, 5, -22); poly(g, '#4a8fd0', 5.4, -19.4, 10, -18, 5.6, -17); line(g, '#fff6dd', 1.3, 4.6, -16.4, 7.8, -20.4); return; }
    poly(g, hair, -2.8, -20, -3.6, -29, 0, -33, 3.6, -29, 2.8, -20);
    line(g, '#4a8fd0', 2, -3.6, -19.6, -8.6, -22.4); line(g, '#4a8fd0', 2, 3.6, -19.6, 8.6, -22.4);
    if (facing === 'up') { poly(g, hair, -2.6, -21, 2.6, -21, 1.4, -14.5, -1.4, -14.5); return; }
    line(g, '#fff6dd', 1.4, -1.8, -16.4, -4.4, -20); line(g, '#fff6dd', 1.4, 1.8, -16.4, 4.4, -20);
  },
  held(g, s) { line(g, '#5e3f27', 1.8, 7, -1 + s, 9, -27 + s); poly(g, '#c9f0ff', 6.4, -25 + s, 9.4, -34 + s, 11.8, -25 + s); line(g, '#e6584a', 1.6, 7.4, -24 + s, 10.6, -24 + s); },
  back(g, s, facing) { if (facing === 'up') poly(g, '#7b4b32', -4.6, -15.5, 4.6, -15.5, 5, -6, -5, -6); },
});

export const walkingCorpse = humanoid({
  skin: '#93a864', cloth: '#6b7a48', legs: '#5d5142', trim: '#6e3b34', size: 1.34, bulk: 8.4, tall: 26, belly: true, wide: 26, armWidth: 4,
  headAt: [3.4, -19.4, 3.7],
  back(g, s, facing) {
    if (facing !== 'up') return;
    dot(g, '#93a864', 0, -10.5, 9, 7.4);
    line(g, '#6e3b34', 1.2, 0, -17, 0, -5); for (const y of [-14.5, -11, -7.5]) line(g, '#6e3b34', 1.1, -2, y, 2, y);
  },
  head(g, facing) {
    if (facing === 'up') return;
    const x = facing === 'side' ? 3 : 0;
    line(g, '#6e3b34', 1.2, x, -14.5, x + 0.6, -5); for (const y of [-12.8, -10, -7]) line(g, '#6e3b34', 1.1, x - 2, y, x + 2.4, y);
    line(g, '#4b2a26', 1.2, x - 1.6 + (facing === 'side' ? 1 : 0), -17.4, x + 2, -17.4);
    dot(g, '#c7747a', x - 4.6, -9, 2, 1.6);
  },
  held(g, s) {
    line(g, '#5e4632', 2, 10, -7 + s, 13, -14 + s);
    poly(g, '#cbd5e0', 10.8, -13 + s, 14.4, -24 + s, 20, -21.4 + s, 15.4, -12 + s); line(g, '#a33b34', 1.6, 14.8, -23.4 + s, 19.6, -21.4 + s);
  },
});

export const frostLieutenant = humanoid({
  skin: '#8fb3d6', cloth: '#dfe9f4', legs: '#b9cbe0', trim: '#7d3f36', size: 2.05, bulk: 8.2, tall: 30, top: 42, wide: 26, stride: 0.34,
  armWidth: 5, reach: 11, clawed: true, eye: '#ff5a3c', headAt: [4.6, -18.6, 4.6],
  back(g, s, facing) {
    const fur = '#eef4fb';
    if (facing === 'side') { dot(g, fur, -2, -15, 9, 6); spikes(g, '#c3d3e6', [[-9, -15], [-6, -18.4], [-2, -20]], 4, 5, -3); return; }
    dot(g, fur, 0, -15.6, 10.6, 5.6);
    spikes(g, '#c3d3e6', [[-9.4, -16], [-6.4, -18.6], [6.4, -18.6], [9.4, -16]], 4, 4.6);
    if (facing === 'up') { spikes(g, '#c3d3e6', [[-4, -11], [0, -12.5], [4, -11], [-2, -7.6], [2, -7.6]], 3.6, 4); }
  },
  head(g, facing) {
    const horn = '#6b4a36';
    const antler = (x, d) => { line(g, horn, 2, x, -22, x + d * 4, -27, x + d * 9, -29, x + d * 10, -34); line(g, horn, 1.6, x + d * 4, -27, x + d * 3.4, -33); line(g, horn, 1.4, x + d * 7.4, -28.4, x + d * 7, -33); };
    if (facing === 'side') {
      antler(3, -1); antler(5, 0.55);
      poly(g, '#8fb3d6', 6, -20.6, 13, -17.6, 12, -14.8, 5.4, -15); poly(g, '#4a1c28', 7, -16, 12.4, -16, 11.4, -14, 7, -14.2); spikes(g, '#ffffff', [[9, -14.2], [11, -14.4]], 1.4, 1.6);
      return;
    }
    antler(-3, -1); antler(3, 1);
    if (facing === 'up') { dot(g, '#eef4fb', 0, -19, 5, 4.4); return; }
    dot(g, '#a9c6e2', 0, -15.8, 3.4, 3);
    poly(g, '#4a1c28', -2.6, -15.4, 2.6, -15.4, 1.8, -12.6, -1.8, -12.6); poly(g, '#ffffff', -2.2, -15.4, -1, -15.4, -1.6, -13.6); poly(g, '#ffffff', 2.2, -15.4, 1, -15.4, 1.6, -13.6);
  },
});

export const totemCarrier = humanoid({
  skin: '#8a5a38', cloth: '#6f4529', legs: '#5a3a24', trim: '#d9b04a', size: 1.32, bulk: 7.2, tall: 29, top: 44, armWidth: 3.8,
  headAt: [3.4, -18, 4.6],
  back(g, s, facing) {
    const x = facing === 'side' ? -7 : facing === 'down' ? 5 : -2;
    const face = (y, color) => { poly(g, color, x - 3.6, y, x + 3.6, y, x + 3.6, y - 8.4, x - 3.6, y - 8.4); eyes2(x, y); };
    const eyes2 = (cx, y) => { dot(g, '#fff3c4', cx - 1.5, y - 5.4, 1.1); dot(g, '#fff3c4', cx + 1.5, y - 5.4, 1.1); line(g, EYE, 1, cx - 2, y - 2.2, cx + 2, y - 2.2); };
    if (facing === 'up') face(-6, '#b8452f');
    face(-14.4, '#3e8f6a'); face(-22.8, '#d08a2c');
    poly(g, '#b8452f', x - 3.6, -31, x - 10, -35.4, x - 8, -29.4, x - 3.6, -27.4); poly(g, '#b8452f', x + 3.6, -31, x + 10, -35.4, x + 8, -29.4, x + 3.6, -27.4);
  },
  head(g, facing) {
    const horn = '#f3ead2';
    const x = facing === 'side' ? 3 : 0;
    line(g, horn, 2.3, x - 3.6, -20.6, x - 8, -21.4, x - 9, -26); line(g, horn, 2.3, x + 3.6, -20.6, x + 8, -21.4, x + 9, -26);
    if (facing === 'up') { dot(g, '#4a2d1b', 0, -19, 4.4, 4); return; }
    dot(g, '#c79a74', facing === 'side' ? 7 : 0, -15.6, 3, 2.4);
    g.strokeStyle = '#ffd34d'; g.lineWidth = 0.9; g.beginPath(); g.arc(facing === 'side' ? 8 : 0, -13.6, 1.5, 0, Math.PI); g.stroke();
  },
});

export const crystalMage = humanoid({
  skin: '#e6c9f0', cloth: '#a83f9c', trim: '#ffd9fb', size: 1.16, bulk: 4.8, tall: 29, robe: true, top: 42, eye: '#6b1f86',
  head(g, facing) {
    const x = facing === 'side' ? 0.6 : 0;
    if (facing === 'up') dot(g, '#6d2a86', 0, -18.6, 4.8, 5);
    else if (facing === 'side') poly(g, '#6d2a86', -4.6, -12, -4.4, -22, 1.6, -24, 1.4, -19, -1, -12);
    crystal(g, '#e07bff', x - 4.4, -21, 3.6, 8, -2.4); crystal(g, '#e07bff', x + 4.4, -21, 3.6, 8, 2.4); crystal(g, '#c65cf0', x, -21.6, 5, 13);
  },
  held(g, s) {
    line(g, '#5a3a78', 1.9, 8.6, 0 + s * 0.4, 9.6, -24 + s * 0.4);
    glow(g, '#e07bff', 9.8, -29 + s * 0.4, 9, 0.7);
    crystal(g, '#e07bff', 9.8, -23 + s * 0.4, 6, 13);
  },
  back(g, s, facing) { if (facing === 'up') poly(g, '#8a3182', -4, -15, 4, -15, 6.4 + s, -1, -6.4 + s, -1); },
});
