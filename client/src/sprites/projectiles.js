import { dot, line, poly, flame, glow, crystal } from './toolkit.js';

const comet = (size, arc) => ({
  arc,
  draw(g, { x, y, dx, dy, t }) {
    glow(g, '#ff7a26', x, y, size * 3, 0.7);
    for (let i = 3; i > 0; i--) dot(g, `rgba(255,${120 + i * 15},40,${0.5 - i * 0.12})`, x - dx * i * size, y - dy * i * size, size * (1 - i * 0.2));
    dot(g, '#ffb43c', x, y, size); dot(g, '#fff3c4', x + dx, y + dy, size * 0.5);
    if (size > 5) flame(g, x, y, size, t);
  },
});

const beam = (color, width, linger = 0.2) => ({
  linger,
  draw(g, { fromX, fromY, x, y, fade }) {
    g.globalAlpha = 1 - fade;
    line(g, `${color}66`, width * 3, fromX, fromY, x, y);
    line(g, color, width * 1.4, fromX, fromY, x, y);
    line(g, '#ffffff', width * 0.5, fromX, fromY, x, y);
    g.globalAlpha = 1;
    glow(g, color, x, y, width * 6, 1 - fade);
  },
});

const missile = (len, w, arc) => ({
  arc,
  draw(g, { x, y, dx, dy }) {
    for (let i = 1; i < 5; i++) dot(g, `rgba(215,222,234,${0.5 - i * 0.1})`, x - dx * (len / 2 + i * 5), y - dy * (len / 2 + i * 5), w * 0.7 + i * 0.7);
    glow(g, '#ffb02e', x - dx * len / 2, y - dy * len / 2, w * 2.6);
    const nx = -dy * w / 2; const ny = dx * w / 2;
    const ax = x - dx * len / 2; const ay = y - dy * len / 2; const bx = x + dx * len * 0.25; const by = y + dy * len * 0.25;
    poly(g, '#eef1f5', ax + nx, ay + ny, bx + nx, by + ny, bx - nx, by - ny, ax - nx, ay - ny);
    poly(g, '#d43d33', bx + nx, by + ny, x + dx * len / 2, y + dy * len / 2, bx - nx, by - ny);
  },
});

const arrow = (len, color, width) => ({
  draw(g, { x, y, dx, dy }) {
    line(g, color, width, x - dx * len, y - dy * len, x, y);
    line(g, '#26303f', width * 1.2, x - dx * len * 0.25, y - dy * len * 0.25, x, y);
  },
});

const drops = {
  arc: 12,
  draw(g, { x, y, dx, dy }) {
    for (let i = 0; i < 6; i++) dot(g, i ? 'rgba(110,195,245,0.75)' : '#d8f3ff', x - dx * i * 4, y - dy * i * 4 + i * i * 0.2, 4 - i * 0.5);
  },
};

export const projectiles = {
  default: { draw(g, { x, y }) { dot(g, '#26303f', x, y, 3); dot(g, '#fff', x, y, 2); } },
  'flare-tower': comet(3, 0),
  'flame-dancer': comet(4.2, 4),
  'meteor-watcher': comet(7, 0),
  'blast-furnace': beam('#ff8a2b', 3.2),
  'flame-staff': comet(5.4, 8),
  'enhanced-arrow-tower': arrow(11, '#7a5433', 1.8),
  'sniper-post': arrow(16, '#ffd97a', 2),
  'v2-rocket-launcher': missile(20, 6, 26),
  'ion-cannon-center': beam('#58c4ff', 3.6, 0.3),
  'nuclear-missile-silo': missile(34, 10, 60),
  'icicle-tosser': {
    draw(g, { x, y, dx, dy }) {
      glow(g, '#7fdcff', x, y, 8, 0.6);
      poly(g, '#d6f3ff', x + dx * 7, y + dy * 7, x - dy * 2.4, y + dx * 2.4, x - dx * 6, y - dy * 6, x + dy * 2.4, y - dx * 2.4);
      line(g, '#3a86cf', 0.8, x + dx * 7, y + dy * 7, x - dx * 6, y - dy * 6);
    },
  },
  'snowball-launcher': {
    arc: 18,
    draw(g, { x, y }) { dot(g, '#a9c8e0', x, y + 0.8, 5.4); dot(g, '#ffffff', x - 0.6, y - 0.4, 4.8); },
  },
  'blizzard-master': beam('#8fdcff', 2.4),
  'water-sprayer': drops,
  'nova-creator': {
    linger: 0.25,
    draw(g, p) {
      beam('#6fd2ff', 4.4).draw(g, p);
      crystal(g, '#63c3f0', p.x, p.y + 8, 8, 18);
    },
  },
};
