/**
 * Sprite registry: every drawable is looked up here by kind and data id.
 *
 * tower      { height, muzzle, base(g, seatColor), live?(g, {t, aim, recoil}) }
 *            base is cached; live runs each frame on top of it. Origin is the footprint centre, on the ground.
 *            recoil goes 1 -> 0 after a shot. height and muzzle are world pixels.
 * creep      { height, frames, box, draw(g, {phase, facing}), stride?, tempo?, shadow? }  phase 0..1; facing is down, up
 *            or side (screen right). stride is walk cycles per cell; tempo (cycles per second) replaces it for hovering
 *            and flying creeps;
 *            shadow is the [rx, ry] left on the ground by a flying creep. Body plans are in creeps/.
 * projectile { arc?, linger?, draw(g, {k, t, x, y, fromX, fromY, dx, dy}) }  world pixels, (dx, dy) = unit heading.
 * effect     (g, {k, x, y, e})  k goes 0 -> 1 over the effect's duration.
 *
 * Unknown ids fall back to the kind's "default". To use artwork, register a sprite whose function calls drawImage.
 */
import { fire } from './towers-fire.js';
import { tech } from './towers-tech.js';
import { ice } from './towers-ice.js';
import { defaultTower } from './towers-default.js';
import { creeps } from './creeps/index.js';
import { projectiles } from './projectiles.js';
import { effects } from './effects.js';

const registry = {
  tower: { default: defaultTower, ...fire, ...tech, ...ice },
  creep: creeps,
  projectile: projectiles,
  effect: effects,
};

export const register = (kind, id, drawable) => { registry[kind][id] = drawable; };
export const sprite = (kind, id) => registry[kind][id] ?? registry[kind].default;
