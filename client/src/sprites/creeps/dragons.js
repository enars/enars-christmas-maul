import { dot, line, poly, shade } from '../toolkit.js';
import { creature, EYE, eyes, spikes } from './parts.js';

/** look: {body, dark, belly, wing, horn, size, span (wing length factor), tempo (wing beats per second), spine?, plates?, neck (extra length)} */
const dragon = (look) => {
  const { body, dark, belly, wing: membrane, horn, span, neck = 0 } = look;
  const side = (g, f) => {
    const y = -10 - f * 1.6;
    const wing = (ox, oy, lift, fill) => {
      const reach = [ox - 9 * span, y + oy - lift * span, ox - 20 * span, y + oy - lift * 0.75 * span + 2];
      poly(g, fill, ox, y + oy, ...reach, ox - 17 * span, y + oy - lift * 0.35, ox - 13 * span, y + oy + 1 - lift * 0.25, ox - 8 * span, y + oy + 4 - lift * 0.15);
      line(g, dark, 1.5, ox, y + oy, ...reach);
      if (span > 1.1) line(g, dark, 0.9, ox - 9 * span, y + oy - lift * span, ox - 13 * span, y + oy + 1 - lift * 0.25);
    };
    wing(4, -4, 12 + f * 11, shade(membrane, -0.35));
    line(g, body, 4.5, -8, y + 1, -15, y + 3); line(g, body, 2.6, -14, y + 3, -21 - neck, y + 5);
    poly(g, dark, -20 - neck, y + 2, -26 - neck, y + 6, -20 - neck, y + 8);
    if (look.spine) spikes(g, dark, [[-12, y], [-7.4, y - 4.4], [-2.6, y - 6], [2.4, y - 5.6]], 3.4, 4.4, -1.4);
    dot(g, body, -1, y, 10, 6.4);
    dot(g, belly, 1, y + 2.6, 7, 3.4);
    const hx = 13.5 + neck; const hy = y - 2 - neck * 0.7;
    line(g, body, 5, 6, y - 1, hx - 2.5, hy + 1);
    if (look.spine) spikes(g, dark, [[9, y - 3 - neck * 0.2]], 3, 4, -1.4);
    dot(g, body, hx, hy, 5.2, 4.4);
    dot(g, shade(body, 0.15), hx + 3.5, hy + 1.6, 3.6, 2.6);
    line(g, horn, 1.7, hx - 2.5, hy - 3.6, hx - 6 - neck * 0.4, hy - 8 - neck * 0.4); line(g, horn, 1.7, hx + 0.5, hy - 4, hx - 1.6, hy - 8.6 - neck * 0.4);
    dot(g, look.eye ?? '#ffffff', hx + 1.1, hy - 1, 1.6); dot(g, EYE, hx + 1.6, hy - 1, 0.8);
    wing(1, 0, 13 + f * 13, membrane);
  };

  const upright = (g, f, down) => {
    const y = -10 - f * 1.6;
    const tip = (-6 - f * 9) * (0.6 + span * 0.4);
    const tail = () => {
      const d = down ? -1 : 1;
      line(g, body, 4.5, 0, y + d * 5, 0, y + d * 11); line(g, body, 2.8, 0, y + d * 10, 2, y + d * (17 + neck));
      poly(g, dark, -1, y + d * (16 + neck), 2.5, y + d * (22 + neck), 5, y + d * (16 + neck));
    };
    const head = () => {
      const hy = down ? y + 9 + neck : y - 9 - neck;
      line(g, body, 5.5, 0, y, 0, hy);
      line(g, horn, 1.9, -3, hy - 3, -5.5 - neck * 0.3, hy - 8 - neck * 0.4); line(g, horn, 1.9, 3, hy - 3, 5.5 + neck * 0.3, hy - 8 - neck * 0.4);
      if (look.spine) { poly(g, horn, -4.6, hy, -8.6, hy - 2.4, -4, hy - 2.6); poly(g, horn, 4.6, hy, 8.6, hy - 2.4, 4, hy - 2.6); }
      dot(g, body, 0, hy, 5.4, 5);
      if (!down) return;
      dot(g, shade(body, 0.18), 0, hy + 3.4, 3.4, 2.7);
      eyes(g, look.eye ?? '#ffffff', 2.5, hy - 0.6, 1.6); eyes(g, EYE, 2.5, hy - 0.2, 0.85);
    };
    if (down) tail(); else head();
    for (const m of [-1, 1]) {
      const elbow = [m * 14 * span, y + tip - 4]; const end = [m * 25 * span, y + tip + 1];
      poly(g, m < 0 ? membrane : shade(membrane, -0.16), m * 4, y - 3, ...elbow, ...end, m * 21 * span, y + tip * 0.4 + 6, m * 17 * span, y + tip * 0.3 + 4, m * 12 * span, y + 7, m * 5, y + 5);
      line(g, dark, 1.6, m * 4, y - 3, ...elbow, ...end);
      if (span > 1.1) line(g, dark, 0.9, ...elbow, m * 12 * span, y + 7);
    }
    dot(g, body, 0, y, 7, 8);
    if (down) { dot(g, belly, 0, y + 1.5, 4, 5.4); if (look.plates) for (const k of [-1.4, 1.2, 3.8]) line(g, shade(belly, -0.3), 0.8, -3.2, y + k, 3.2, y + k); head(); }
    else { spikes(g, dark, [[0, y - 2.4], [0, y + 1.6], [0, y + 5.6]], look.spine ? 4.4 : 3.2, look.spine ? 5.4 : 4); tail(); }
  };

  const reach = 26 * span + 3;
  return {
    ...creature({
      size: look.size, height: 24, tempo: look.tempo, bob: 0, shadow: null, reach: { side: Math.max(reach, 30 + neck), top: 36 + 8 * span + neck, bottom: 24 + neck },
      pose: (g, { s, facing }) => (facing === 'side' ? side(g, s) : upright(g, s, facing === 'down')),
    }),
    shadow: [12 * look.size * span * 1.05, 8 * look.size * span],
  };
};

export const dragons = {
  'baby-dragon': dragon({ body: '#dd4640', dark: '#8f2430', belly: '#f6c86b', wing: '#ef7a55', horn: '#f7e4b6', size: 0.92, span: 1, tempo: 2.2 }),
  'matured-dragon': dragon({ body: '#7a4fd0', dark: '#3e2380', belly: '#d9c4ff', wing: '#a57bf0', horn: '#fff3d0', size: 1.18, span: 1.16, tempo: 1.8, spine: true, neck: 2 }),
  'adult-dragon': dragon({ body: '#2f3548', dark: '#12151f', belly: '#ff9a3c', wing: '#c0392f', horn: '#ffd98a', eye: '#ffd23e', size: 1.46, span: 1.3, tempo: 1.4, spine: true, plates: true, neck: 5 }),
};
