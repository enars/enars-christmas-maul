import { crystal, dot, flame, glow, line, poly, shade } from '../toolkit.js';
import { bothSides, creature, eyes } from './parts.js';

/** look: {stone, joint, size, w (half torso), head(g, facing), shoulder(g, side), chest?(g, facing), fist?, over?(g, phase, facing)} */
const golem = (look) => creature({
  size: look.size, height: 27, stride: 0.5, bob: 1, shadow: [12.5, 7.6], reach: { side: 24, top: 40, bottom: 10 },
  pose(g, { s, phase, facing }) {
    const { stone, joint, w } = look;
    const dark = shade(stone, -0.35);
    const sideways = facing === 'side';
    const foot = (x, lift, color) => { line(g, joint, 4.2, x * 0.8, -8, x, -3 - lift); poly(g, color, x - 3.6, -3.6 - lift, x + 3.6, -3.6 - lift, x + 4.4, 0.8 - lift, x - 4.4, 0.8 - lift); };
    const fist = (x, y, color) => { line(g, joint, 4, Math.sign(x) * w, -17, x, y - 3); poly(g, color, x - 3.6, y - 4, x + 3, y - 4.4, x + 4, y + 2, x + 1, y + 3.6, x - 3.4, y + 2.6); };
    look.under?.(g, phase, facing);
    if (sideways) {
      foot(-3 - s * 3.6, Math.max(0, s) * 2.4, dark); fist(-w - 0.4 + s * 2, -6, dark);
      foot(3 + s * 3.6, Math.max(0, -s) * 2.4, stone);
    } else { foot(-5, Math.max(0, s) * 3, stone); foot(5, Math.max(0, -s) * 3, dark); }
    poly(g, stone, -w, -21, w, -21, w * 0.72, -6.4, -w * 0.72, -6.4);
    poly(g, shade(stone, -0.24), w * 0.3, -21, w, -21, w * 0.72, -6.4, w * 0.3, -6.4);
    look.chest?.(g, facing);
    if (!sideways) { fist(-w - 3.4, -6 + s * 1.8, stone); fist(w + 3.4, -6 - s * 1.8, dark); }
    look.head(g, facing);
    bothSides(g, (d) => look.shoulder(g, d));
    if (sideways) fist(w - 1 - s * 2.4, -5.4, shade(stone, 0.1));
    look.over?.(g, phase, facing);
  },
});

const goblinMachine = golem({
  stone: '#9a8468', joint: '#474b55', size: 1.24, w: 9,
  shoulder(g) { dot(g, '#6e7480', 9.4, -20, 4.4, 4); dot(g, '#c3c9d2', 8.8, -20.8, 1.3); },
  chest(g, facing) {
    line(g, '#5d4a36', 1.2, -8, -17.6, 8, -17.6); line(g, '#5d4a36', 1.2, -7, -8.6, 7, -8.6);
    if (facing === 'up') { for (const x of [-3.6, 3.6]) { poly(g, '#474b55', x - 2, -12, x + 2, -12, x + 2, -31, x - 2, -31); dot(g, '#25272e', x, -31, 2, 1.3); } return; }
    const x = facing === 'side' ? 3.4 : 0;
    dot(g, '#33251c', x, -13, 4.4); dot(g, '#ff8a2b', x, -13, 3.2); dot(g, '#ffe08a', x, -13, 1.5);
  },
  head(g, facing) {
    const x = facing === 'side' ? 2.4 : 0;
    if (facing === 'side') { poly(g, '#474b55', -7.6, -20, -4.2, -20, -4.2, -31, -7.6, -31); dot(g, 'rgba(90,92,104,0.6)', -6.6, -33, 3); }
    poly(g, '#6e7480', x - 5.2, -20.6, x + 5.2, -20.6, x + 4.4, -27, x - 4.4, -27);
    if (facing === 'up') return;
    line(g, '#25272e', 2.6, x - (facing === 'side' ? 0 : 3.4), -24, x + 4, -24); line(g, '#7dff6a', 1.5, x - (facing === 'side' ? -1 : 2.8), -24, x + 3.4, -24);
  },
});

const iceShardGolem = golem({
  stone: '#3f86cc', joint: '#23548f', size: 1.3, w: 8.6,
  shoulder(g) { crystal(g, '#7fd8ff', 9.6, -17, 6, 14, 4); crystal(g, '#a9e8ff', 6.4, -19, 4.6, 10, 1.6); },
  chest(g, facing) { if (facing === 'up') { crystal(g, '#7fd8ff', -3.4, -10, 5, 13, -1); crystal(g, '#a9e8ff', 3, -8, 5, 14, 1); } else poly(g, '#a9e8ff', -3, -15, 0, -18.6, 3, -15, 0, -9.6); },
  head(g, facing) {
    const x = facing === 'side' ? 3 : 0;
    poly(g, '#2f6fb2', x - 4.6, -19.4, x - 3.6, -25.6, x, -28, x + 3.8, -25.6, x + 4.6, -19.4);
    if (facing === 'side') dot(g, '#f2fdff', x + 2.2, -22.8, 1.4); else if (facing === 'down') eyes(g, '#f2fdff', 2, -22.8, 1.3);
  },
});

const frozenInfernal = golem({
  stone: '#474d63', joint: '#2cc6f2', size: 1.44, w: 9,
  shoulder(g) { poly(g, '#5a617b', 5.4, -18, 7, -24, 12.4, -24.4, 14.6, -18.6, 11, -15.6); poly(g, '#373c50', 11, -15.6, 14.6, -18.6, 12.4, -24.4); },
  chest(g, facing) {
    line(g, '#5ee6ff', 1.5, -5, -19, -2, -14.6, -4, -9); line(g, '#5ee6ff', 1.5, 5, -18, 2, -13, 4, -8);
    if (facing !== 'up') dot(g, '#d4fbff', facing === 'side' ? 2 : 0, -14, 2);
  },
  head(g, facing) {
    const x = facing === 'side' ? 3 : 0;
    poly(g, '#373c50', x - 4.6, -19.6, x - 4, -25, x + 4, -25, x + 4.6, -19.6);
    if (facing === 'side') dot(g, '#8ff4ff', x + 2.2, -22.4, 1.5); else if (facing === 'down') eyes(g, '#8ff4ff', 2, -22.4, 1.4);
  },
  under(g) { glow(g, '#3ad4ff', 0, -16, 22, 0.55); },
  over(g, phase, facing) {
    const t = phase * Math.PI * 2 / 9;
    const cool = '#2a9df0'; const hot = '#d4fbff';
    flame(g, facing === 'side' ? 2 : 0, -24.4, 6, t, hot, cool);
    flame(g, -10.4, -23, 4.4, t, hot, cool); flame(g, 10.4, -23, 4.4, t, hot, cool);
  },
});

export const golems = { 'goblin-machine': goblinMachine, 'ice-shard-golem': iceShardGolem, 'frozen-infernal': frozenInfernal };
