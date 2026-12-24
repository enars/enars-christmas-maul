import { crystal, dot, line, poly, shade } from '../toolkit.js';
import { creature, EYE, eyes, halves, mirrored, spikes } from './parts.js';

/**
 * Four-legged body facing right, or seen from the front or back.
 * look: {hide, size, length, girth, legs (height), hoof?, head(g, facing), tail(g, facing, s), over?(g, facing, s), tall?, top?}
 * head() draws around the origin; neck gives its place sideways, brow its height from the front.
 */
const beast = (look) => {
  const { hide, length: L, girth: G, legs: H } = look;
  const far = shade(hide, -0.45);
  const spine = -H - G;
  const place = (g, x, y, draw) => { g.save(); g.translate(x, y); draw(); g.restore(); };
  const leg = (g, color, x, swing) => { line(g, color, look.legWidth ?? 3, x, -H - 1, x + swing * 3.4, -0.6 - Math.max(0, swing) * 1.6); if (look.hoof) dot(g, look.hoof, x + swing * 3.4, -0.4 - Math.max(0, swing) * 1.6, 1.9, 1.5); };
  return creature({
    size: look.size, height: look.tall ?? H + G * 2 + 6, stride: 0.5, bob: 1.2,
    shadow: [L * 0.85, G * 1.05], reach: { side: Math.max(24, L + 14), top: look.top ?? 36, bottom: 12 },
    pose(g, { s, facing }) {
      if (facing === 'side') {
        leg(g, far, -L * 0.52, s); leg(g, far, L * 0.62, -s);
        look.tail(g, facing, s);
        halves(g, hide, 0, spine, L, G);
        leg(g, shade(hide, -0.12), -L * 0.66, -s); leg(g, shade(hide, -0.12), L * 0.46, s);
        look.over?.(g, facing, s, false);
        place(g, ...look.neck, () => look.head(g, facing));
        look.over?.(g, facing, s, true);
        return;
      }
      const w = G * 1.12;
      const front = facing === 'down';
      const pair = (color, spread, y, a) => { for (const d of [-1, 1]) line(g, color, (look.legWidth ?? 3) + 0.4, d * spread, -H, d * spread, y - Math.max(0, d * a) * 2.6); };
      if (front) look.tail(g, facing, s); else place(g, 0, look.brow - 1, () => look.head(g, facing));
      pair(far, w * 0.62, -2.4, -s);
      halves(g, hide, 0, spine - 1, w, G * 1.28);
      look.over?.(g, facing, s, false);
      pair(shade(hide, -0.12), w * 0.72, 0.4, s);
      if (front) place(g, 0, look.brow + 4, () => look.head(g, facing)); else look.tail(g, facing, s);
      look.over?.(g, facing, s, true);
    },
  });
};

/** Small seated rider; (x, y) is the seat. */
const rider = (g, facing, x, y, { skin, cloth, helm, eye = EYE, size = 1 }) => {
  g.save(); g.translate(x, y); g.scale(size, size);
  if (facing === 'side') line(g, shade(cloth, -0.4), 3, 0, -1, 2, 5);
  else { line(g, shade(cloth, -0.4), 3, -3.4, -1, -5.6, 4.6); line(g, shade(cloth, -0.4), 3, 3.4, -1, 5.6, 4.6); }
  poly(g, cloth, -4, -9, 4, -9, 3.4, 0, -3.4, 0);
  poly(g, shade(cloth, -0.3), 1.2, -9, 4, -9, 3.4, 0, 1.2, 0);
  dot(g, skin, facing === 'side' ? 0.8 : 0, -12, 3.6);
  if (facing === 'side') dot(g, eye, 2.8, -12, 0.9); else if (facing === 'down') eyes(g, eye, 1.4, -11.8, 0.85);
  helm(g, facing);
  g.restore();
};

const wolfRider = beast({
  hide: '#747c8c', size: 1.16, length: 10.5, girth: 4.6, legs: 6, neck: [11, -14.5], brow: -12, tall: 30, top: 38,
  head(g, facing) {
    const fur = '#8e97a8';
    if (facing === 'side') {
      poly(g, fur, -4, -3, 1, -5, 4, -2.4, 9.4, 0, 8.6, 2.8, 1, 4, -4, 4); poly(g, '#5b6271', -1.6, -4, -1.6, -9, 1.8, -4.6);
      dot(g, EYE, 9.2, 0.6, 1); dot(g, '#ffd23e', 3, -1.2, 1); poly(g, '#ffffff', 5, 2.6, 6.2, 2.4, 5.8, 4.6); return;
    }
    poly(g, '#5b6271', -4.6, -3, -4.6, -8.6, -1, -4.4); poly(g, '#5b6271', 4.6, -3, 4.6, -8.6, 1, -4.4);
    dot(g, fur, 0, 0, 5.2, 4.6);
    if (facing === 'up') return;
    dot(g, '#c3cad6', 0, 2.6, 2.8, 3); dot(g, EYE, 0, 2, 1.2, 1); eyes(g, '#ffd23e', 2.5, -1, 1);
  },
  tail(g, facing, s) {
    if (facing === 'side') poly(g, '#8e97a8', -9, -12, -18, -15 + s * 2, -17, -10 + s * 2, -9, -8.4);
    else if (facing === 'up') poly(g, '#8e97a8', -2, -10, 2, -10, 3.4 + s * 2, -1, -0.6 + s * 2, -1);
  },
  over(g, facing, s, last) {
    if (last !== (facing === 'up')) return;
    const orc = {
      skin: '#6fae4a', cloth: '#a93a30', size: 1.05,
      helm(q, f) { poly(q, '#3b2a20', -3, -14, 0, -20, 2.6, -14.4); if (f !== 'up') { const x = f === 'side' ? 2.6 : 0; line(q, '#ffffff', 0.9, x - 1.4, -10, x - 1.8, -11.6); line(q, '#ffffff', 0.9, x + 1.4, -10, x + 1.8, -11.6); } },
    };
    rider(g, facing, facing === 'side' ? -1 : 0, facing === 'down' ? -15.4 : -14, orc);
    const blade = () => { line(g, '#5e4632', 1.6, 5, -18, 9.5, -25); poly(g, '#dfe7ef', 8.4, -24, 7, -31, 13.6, -29.6, 13, -24.4); };
    if (facing === 'down') mirrored(g, blade); else blade();
  },
});

const frostyReptile = beast({
  hide: '#2c8f9c', size: 1.3, length: 13, girth: 5.4, legs: 3.6, legWidth: 4.2, neck: [13.6, -9], brow: -9, tall: 22,
  head(g, facing) {
    const skin = '#3aa9b4';
    if (facing === 'side') { poly(g, skin, -5, -4, 1, -5, 8.6, -1.6, 9, 1.4, 1, 4, -5, 4); line(g, '#114a52', 1, 8.6, 1, 2, 1.6); dot(g, '#ffe95c', 2.2, -2, 1.3); poly(g, '#d8f6ff', 5.6, -2.6, 7.8, -8, 8.2, -1.6); return; }
    dot(g, skin, 0, 0, 5.6, 4.8);
    if (facing === 'up') return;
    dot(g, shade(skin, 0.15), 0, 2.6, 4.4, 3.4); line(g, '#114a52', 1, -3.2, 3.4, 0, 4.4, 3.2, 3.4); eyes(g, '#ffe95c', 3.6, -1.6, 1.4); poly(g, '#d8f6ff', -1.6, 0.4, 0, -6, 1.6, 0.4);
  },
  tail(g, facing, s) {
    if (facing === 'side') poly(g, '#2c8f9c', -10, -12.4, -24, -5 + s * 2, -25, -3 + s * 2, -10, -5);
    else if (facing === 'up') poly(g, '#247782', -4, -7, 4, -7, 1 + s * 4, 6, -1 + s * 4, 6);
  },
  over(g, facing, s, last) {
    if (last !== (facing === 'up')) return;
    if (facing === 'side') for (const [x, h] of [[-9, 7], [-4.4, 10], [0.6, 11.5], [5.6, 9]]) crystal(g, '#a4ecff', x, -12.6, 4.6, h, -1.6);
    else for (const [y, h] of facing === 'up' ? [[-15, 9], [-10.6, 9], [-6.4, 7]] : [[-14.4, 11]]) crystal(g, '#a4ecff', 0, y, 5.4, h);
    if (facing !== 'side') for (const d of [-1, 1]) crystal(g, '#7fd8ff', d * 4.6, -11.6, 3.8, 7, d * 1.8);
  },
});

const demonicPet = beast({
  hide: '#8e2438', size: 1.18, length: 10, girth: 5, legs: 5.4, legWidth: 3.6, neck: [10.6, -12.6], brow: -11, tall: 26,
  head(g, facing) {
    const skin = '#b02e42'; const horn = '#f0dfae';
    if (facing === 'side') {
      poly(g, skin, -5, -4, 2, -5, 7.4, -2, 8, 1, 7, 4.4, -4, 5); poly(g, '#2a0d14', 2, 1, 8, 0.6, 7, 4.4, 2.4, 3.4); spikes(g, '#ffffff', [[4, 3.4], [6, 3.6]], 1.2, 2);
      line(g, horn, 2, 0, -4.6, -4, -9, -1, -12); dot(g, '#9dff4a', 3.6, -2.4, 1.2); return;
    }
    line(g, horn, 2.2, -3.6, -3, -8, -6, -7.4, -11); line(g, horn, 2.2, 3.6, -3, 8, -6, 7.4, -11);
    dot(g, skin, 0, 0, 5.6, 5);
    if (facing === 'up') return;
    poly(g, '#2a0d14', -3.8, 1, 3.8, 1, 2.6, 5, -2.6, 5); for (const x of [-2.4, 0, 2.4]) poly(g, '#ffffff', x - 0.8, 1, x + 0.8, 1, x, 3); eyes(g, '#9dff4a', 2.4, -1.8, 1.3);
  },
  tail(g, facing, s) {
    if (facing === 'side') line(g, '#5e1626', 2.2, -9, -11, -14, -14 + s * 2, -17, -10 + s * 3);
    else if (facing === 'up') line(g, '#5e1626', 2.6, 0, -9, 2 + s * 3, -4, s * 4, 1);
  },
  over(g, facing, s, last) {
    if (last !== (facing === 'up')) return;
    const feeler = (x, y, d, k) => { line(g, '#e0566a', 1.9, x, y, x + d * 3, y - 8, x + d * (7 + s * k), y - 12, x + d * (10 + s * k), y - 9); dot(g, '#ffd0d6', x + d * (10 + s * k), y - 9, 1.5); };
    if (facing === 'side') { feeler(4, -15, -1, 1.4); feeler(1, -15.4, -0.6, -1.6); spikes(g, '#3f0f1b', [[-6.6, -14], [-3, -15]], 3, 4.4, -1.4); }
    else { feeler(-3, -14, -1, 1.4); feeler(3, -14, 1, -1.4); if (facing === 'up') spikes(g, '#3f0f1b', [[0, -13.6], [0, -9.6], [0, -6]], 3.4, 4); }
  },
});

const unholyKnight = beast({
  hide: '#3f4357', size: 1.34, length: 9.8, girth: 4.8, legs: 8, legWidth: 2.9, hoof: '#4fd8ff', neck: [12, -20], brow: -15.5, tall: 35, top: 42,
  head(g, facing) {
    const plate = '#7a86a3';
    if (facing === 'side') {
      poly(g, '#3f4357', -7, 8, -4, -4, 1, -4, 2, 8); poly(g, '#2b2e40', -8, 7, -7, -3, -3.4, -5.6, -4.6, 4);
      poly(g, plate, -4, -4, 1, -6, 9, 1.6, 7, 5, 0, 2.4); poly(g, '#dbe6f5', 1.6, -4.6, 7, -10, 4.2, -2.6); dot(g, '#4fd8ff', 2.6, -1.8, 1.2); return;
    }
    poly(g, '#3f4357', -3.6, -7, -2.6, -3, -4.4, -3); poly(g, '#3f4357', 3.6, -7, 2.6, -3, 4.4, -3);
    if (facing === 'up') { poly(g, '#2b2e40', -2.6, -5, 2.6, -5, 2, 6, -2, 6); return; }
    poly(g, plate, -4, -4, 4, -4, 2.6, 6.4, -2.6, 6.4); poly(g, shade(plate, -0.3), 0.6, -4, 4, -4, 2.6, 6.4, 0.6, 6.4); poly(g, '#dbe6f5', -1.2, -2.6, 0, -9.6, 1.2, -2.6); eyes(g, '#4fd8ff', 2, -0.6, 1.1);
  },
  tail(g, facing, s) {
    if (facing === 'side') poly(g, '#2b2e40', -8, -15, -15, -11 + s, -14, -3 + s, -8.6, -10);
    else if (facing === 'up') poly(g, '#2b2e40', -2, -12, 2, -12, 2.6 + s * 2, -1.4, -1.6 + s * 2, -1.4);
  },
  over(g, facing, s, last) {
    if (last !== (facing === 'up')) return;
    const cape = '#6a2fb0';
    if (facing === 'side') { poly(g, '#7a86a3', -6, -16.4, 6, -16.4, 5, -8, -5, -8); poly(g, cape, -3, -27, 0, -27, -4, -13, -12 - s, -14); }
    if (facing === 'down') poly(g, cape, -4, -28, 4, -28, 8 + s, -14, -8 + s, -14);
    rider(g, facing, facing === 'side' ? -1 : 0, facing === 'down' ? -19.4 : -17.6, {
      skin: '#aebbd0', cloth: '#596482', eye: '#4fd8ff', size: 1.12,
      helm(q, f) {
        poly(q, '#7a86a3', -4, -11.6, -3.8, -16, 3.8, -16, 4, -11.6, 2.4, -13, -2.4, -13); if (f === 'up') poly(q, '#7a86a3', -4, -14, 4, -14, 3, -9, -3, -9);
        line(q, '#dbe6f5', 1.6, -3.4, -15, -6.4, -19); line(q, '#dbe6f5', 1.6, 3.4, -15, 6.4, -19);
      },
    });
    if (facing === 'up') poly(g, cape, -4, -26.6, 4, -26.6, 7 + s, -11, -7 + s, -11);
    const sword = () => { line(g, '#4fd8ff', 3, 7, -22, 13.4, -36); line(g, '#e9f8ff', 1.6, 7, -22, 13.4, -36); line(g, '#ffd34d', 1.7, 5.4, -23.4, 9.6, -21.4); };
    if (facing === 'down') mirrored(g, sword); else sword();
  },
});

export const beasts = { 'wolf-rider': wolfRider, 'frosty-reptile': frostyReptile, 'demonic-pet': demonicPet, 'unholy-knight': unholyKnight };
