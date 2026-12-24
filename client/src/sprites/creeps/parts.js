import { dot, line, poly, shade } from '../toolkit.js';

export const TAU = Math.PI * 2;
export const SCALE = 1.32;
export const EYE = '#1b2030';

/**
 * Wraps a pose into a creep drawable. Poses are drawn in units with the feet at y = 0 and a person about 25 high.
 * reach: {side, top, bottom} the furthest the pose extends, in units. pose(g, {s, phase, facing}), s = sin(phase).
 */
export function creature({ size = 1, height, reach, shadow = [8.6, 5.6], bob = 1.6, hover = 0, stride, tempo, pose }) {
  const k = size * SCALE;
  return {
    height: (height + hover) * k, frames: 8, stride, tempo,
    box: { w: reach.side * 2 * k, h: (reach.top + hover + reach.bottom) * k, ox: reach.side * k, oy: (reach.top + hover) * k },
    draw(g, { phase, facing }) {
      const s = Math.sin(phase * TAU);
      g.scale(k, k);
      if (shadow) dot(g, 'rgba(16,26,48,0.32)', 0, 0, ...shadow);
      g.translate(0, hover ? -hover - s * 1.2 : -Math.abs(Math.cos(phase * TAU)) * bob);
      pose(g, { s, phase, facing });
    },
  };
}

export const mirrored = (g, draw) => { g.save(); g.scale(-1, 1); draw(); g.restore(); };
export const bothSides = (g, draw) => { draw(1); mirrored(g, () => draw(-1)); };
export const cap = (g, color, x, y, r) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, Math.PI, 0); g.fill(); };
export const eyes = (g, color, x, y, r = 0.95) => { dot(g, color, -x, y, r); dot(g, color, x, y, r); };

/** Two-tone leg from hip to foot; lift raises the foot. */
export const leg = (g, color, width, hipX, hipY, footX, lift) => line(g, color, width, hipX, hipY, footX, -0.4 - lift);

export const spikes = (g, color, pts, w, h, lean = 0) => {
  for (const [x, y] of pts) poly(g, color, x - w / 2, y, x + lean, y - h, x + w / 2, y);
};

export const claws = (g, color, x, y) => { for (const d of [-1.3, 0, 1.3]) line(g, color, 0.8, x + d * 0.7, y, x + d * 1.4, y + 2.6); };

export const halves = (g, color, x, y, rx, ry) => {
  dot(g, color, x, y, rx, ry);
  g.fillStyle = shade(color, -0.24);
  g.beginPath(); g.ellipse(x, y, rx, ry, 0, -Math.PI * 0.42, Math.PI * 0.5); g.fill();
};
