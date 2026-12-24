import { crystal, dot, glow, line, poly, shade } from '../toolkit.js';
import { bothSides, creature, EYE, eyes, mirrored, spikes } from './parts.js';

/** Tattered robe hanging from the shoulders; sway moves the hem, trail drags it behind when sideways. */
const robe = (g, color, { top, w, hem, flare, sway, trail = 0 }) => {
  const at = (k) => -flare - trail + (flare * 2 + trail * 0.4) * k;
  poly(g, color, -w, top, w, top, at(1) + sway, hem - 2, at(0.84) + sway, hem + 2, at(0.66) + sway, hem - 1.4, at(0.5) + sway, hem + 2.6, at(0.34) + sway, hem - 1.4, at(0.16) + sway, hem + 1.6, at(0) + sway, hem - 2);
};

const iceGeneral = creature({
  size: 1.95, height: 29, hover: 4, tempo: 0.6, shadow: [11, 6.6], reach: { side: 25, top: 44, bottom: 9 },
  pose(g, { s, facing }) {
    const cloth = '#3a3f8f'; const bone = '#ece6d2'; const gold = '#e3b341';
    const sideways = facing === 'side';
    const trail = sideways ? 5 : 0;
    const x = sideways ? 2 : 0;
    glow(g, '#58c8ff', 0, -12, 23, 0.45);
    robe(g, shade(cloth, -0.4), { top: -16, w: 7, hem: 0, flare: 9.4, sway: s * 1.4, trail });
    robe(g, cloth, { top: -17, w: 6, hem: -2, flare: 6.6, sway: s, trail: trail * 0.7 });
    if (facing !== 'up') { poly(g, '#7fd8ff', x - 2.2, -15, x + 2.2, -15, x + 1.6 + s, -3, x - 1.6 + s, -3); line(g, gold, 1.3, x - 5, -9.6, x + 4.6, -9.6); }
    else line(g, gold, 1.3, -5.6, -14, 0, -7, 5.6, -14);
    bothSides(g, () => { poly(g, gold, 3.6, -17.6, 6, -21, 12.4, -20, 10.4, -15.6); spikes(g, '#dff5ff', [[7, -20.4], [10.4, -20]], 2.4, 4.6, 0.8); });
    dot(g, bone, x, -21.4, 4.6, 4.8);
    if (sideways) { dot(g, '#1a2440', x + 2.4, -21.6, 1.7); dot(g, '#58e0ff', x + 2.6, -21.6, 1); poly(g, bone, x + 1, -18, x + 5, -18.6, x + 4, -15.8, x + 1, -16); }
    else if (facing === 'down') { eyes(g, '#1a2440', 2, -21.4, 1.8); eyes(g, '#58e0ff', 2, -21.4, 1.1); poly(g, bone, -2.6, -18, 2.6, -18, 1.8, -15.2, -1.8, -15.2); line(g, EYE, 0.6, -1.6, -16.8, 1.6, -16.8); }
    poly(g, gold, x - 5, -23, x - 5.6, -28, x - 2.6, -25.8, x, -31, x + 2.6, -25.8, x + 5.6, -28, x + 5, -23);
    line(g, '#8a94ad', 2, x - 4.6, -24, x - 10.5, -26, x - 11, -32); line(g, '#8a94ad', 2, x + 4.6, -24, x + 10.5, -26, x + 11, -32);
    const staff = () => { line(g, '#2a2f55', 1.8, 12, 2 + s, 13.6, -24 + s); line(g, bone, 2, 7, -15, 12.6, -12 + s); glow(g, '#58c8ff', 13.8, -29 + s, 9, 0.8); crystal(g, '#8fe4ff', 13.8, -22.6 + s, 6, 14); };
    if (facing === 'down') mirrored(g, staff); else staff();
  },
});

const eternalSpirit = creature({
  size: 1.22, height: 26, hover: 4.5, tempo: 0.8, shadow: [7.6, 4.6], reach: { side: 24, top: 38, bottom: 9 },
  pose(g, { s, facing }) {
    const sideways = facing === 'side';
    const trail = sideways ? 9 : 0;
    const x = sideways ? 2.6 : 0;
    glow(g, '#36d6b0', 0, -13, 19, 0.5);
    g.save();
    g.globalAlpha = 0.78;
    robe(g, '#1d9c8b', { top: -15, w: 3.4, hem: 1, flare: 5, sway: s * 2.4, trail });
    robe(g, '#5fe3c6', { top: -16, w: 2.6, hem: -3, flare: 2.8, sway: s * 1.6, trail: trail * 0.6 });
    const arm = (d) => line(g, '#8ff5dc', 2.4, d * 3, -14.6, d * 9, -17 - s * d, d * 13, -12 + s * 2);
    if (sideways) line(g, '#8ff5dc', 2.6, 3, -14.4, 10, -15 + s, 14.4, -12.4 + s); else { arm(1); arm(-1); }
    const hair = '#e9fff8';
    if (sideways) poly(g, hair, x + 3, -24, x - 3, -25, x - 12, -22 + s * 2, x - 17, -16 + s * 2.4, x - 9, -18 + s, x - 13, -11 + s, x - 3, -15);
    else poly(g, hair, 0, -26, 5.4, -23, 9 + s, -12, 5.4, -14, 6 + s, -7, 0, -12, -6 + s, -7, -5.4, -14, -9 + s, -12, -5.4, -23);
    g.restore();
    if (facing === 'up') return;
    dot(g, '#c9fff0', x, -19.4, 3.8, 4.6);
    if (sideways) { dot(g, '#0d4a44', x + 1.8, -20.4, 1.2); dot(g, '#0d4a44', x + 2, -16.9, 1.1, 1.7); } else { eyes(g, '#0d4a44', 1.6, -20.4, 1.2); dot(g, '#0d4a44', 0, -16.9, 1.2, 1.8); }
  },
});

export const spirits = { 'ice-general': iceGeneral, 'eternal-spirit': eternalSpirit };
