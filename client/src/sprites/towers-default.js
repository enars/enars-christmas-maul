import { plinth, box, dot } from './toolkit.js';

export const defaultTower = {
  height: 40, muzzle: 34,
  base(g, seat) {
    plinth(g, '#6b7488', seat);
    box(g, '#8791a5', 0, 0, 5, 1.1, 1.1, 18, 0.8);
    dot(g, seat, 0, -30, 6);
  },
};
