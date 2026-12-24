import { EV } from '../protocol.js';
import { damageCreep, damageMultiplier, splashFactor } from './damage.js';
import { runEffects } from './effects.js';

export const canHit = (attack, creep) => (creep.def.air ? attack.hitsAir : attack.hitsGround);

export function launch(world, tower, target) {
  const { attack, effects } = tower.def;
  const x = tower.x + 1;
  const y = tower.y + 1;
  world.projectiles.push({ x, y, target, tx: target.x, ty: target.y, towerType: tower.def, seat: tower.seat });
  const flight = Math.hypot(target.x - x, target.y - y) / attack.projectileSpeed;
  world.events.push([EV.SHOT, tower.id, target.id, +flight.toFixed(3)]);
  runEffects('onLaunch', world, target, effects);
}

function strike(world, projectile, creep, roll, factor) {
  const { attack, effects } = projectile.towerType;
  runEffects('onHit', world, creep, effects, creep === projectile.target);
  damageCreep(world, creep, roll * factor * damageMultiplier(world.rules, attack.type, creep.def), projectile.seat);
}

function impact(world, projectile) {
  const { target, tx, ty, towerType } = projectile;
  const { attack } = towerType;
  world.events.push([EV.HIT, +tx.toFixed(2), +ty.toFixed(2), towerType.id]);
  const roll = world.rng.int(...attack.damage);
  if (!target.gone) strike(world, projectile, target, roll, 1);
  if (!attack.splash) return;
  for (const creep of world.creeps) {
    if (creep.gone || creep === target || !canHit(attack, creep)) continue;
    const factor = splashFactor(attack.splash, Math.hypot(creep.x - tx, creep.y - ty));
    if (factor > 0) strike(world, projectile, creep, roll, factor);
  }
}

export function stepProjectiles(world) {
  world.projectiles = world.projectiles.filter((p) => {
    if (!p.target.gone) {
      p.tx = p.target.x;
      p.ty = p.target.y;
    }
    const distance = Math.hypot(p.tx - p.x, p.ty - p.y);
    const travel = p.towerType.attack.projectileSpeed * world.dt;
    if (distance <= travel) {
      impact(world, p);
      return false;
    }
    p.x += ((p.tx - p.x) / distance) * travel;
    p.y += ((p.ty - p.y) / distance) * travel;
    return true;
  });
}
