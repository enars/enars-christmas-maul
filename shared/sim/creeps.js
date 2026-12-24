import { CREEP_FLAG, EV } from '../protocol.js';
import { isWalkable } from '../grid.js';
import { isSlowed, isStunned } from './effects.js';
import { damageTower } from './towers.js';

const GROUND_SPREAD = 0.3;
const AIR_SPREAD = 1.2;
const RESTEER_TICKS = 5;

const inside = ([x0, y0, x1, y1], x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1;

function spawnCells(world, rect) {
  const all = [];
  for (let y = Math.ceil(rect[1]); y + 1 <= rect[3]; y++) {
    for (let x = Math.ceil(rect[0]); x + 1 <= rect[2]; x++) if (isWalkable(world.map, x, y)) all.push([x, y]);
  }
  const free = all.filter(([x, y]) => !world.pathing.isBlocked(x, y));
  return world.rng.shuffle(free.length ? free : all);
}

/** The original shares each lane between `defendersPerLane` players; with one, keep the creeps per player. */
export const spawnCount = (def, rules) => (def.boss ? def.countPerSpawn : Math.ceil(def.countPerSpawn / rules.defendersPerLane));

export function spawnWave(world, def) {
  const count = spawnCount(def, world.rules);
  const { map, rng } = world;
  const spread = def.air ? AIR_SPREAD : GROUND_SPREAD;
  for (const { seat } of world.players) {
    for (const spawn of map.seats[seat].spawns) {
      const cells = spawnCells(world, spawn.rect);
      for (let i = 0; i < count; i++) {
        const [x, y] = cells[i % cells.length];
        world.creeps.push({
          id: world.nextCreepId++, def, hp: def.hp, x: x + 0.2 + 0.6 * rng.float(), y: y + 0.2 + 0.6 * rng.float(),
          offsetX: (rng.float() * 2 - 1) * spread, offsetY: (rng.float() * 2 - 1) * spread,
          route: map.routes[spawn.route].map((id) => map.checkpoints[id]), leg: 0,
          slowUntil: 0, stunAt: Infinity, attackReadyAt: 0, reorderAt: 0, steering: null, steeredFor: 0, gone: false,
        });
      }
    }
  }
}

function steering(world, creep) {
  const { pathing } = world;
  if (creep.steering && creep.steeredFor === pathing.version && (world.tick + creep.id) % RESTEER_TICKS) return creep.steering;
  creep.steeredFor = pathing.version;
  creep.steering = pathing.steer(creep.x, creep.y, creep.offsetX, creep.offsetY, creep.route[creep.leg]);
  return creep.steering;
}

function attack(world, creep, towerId) {
  if (world.tick < creep.attackReadyAt) return;
  const { damage, cooldown, reorderDelay } = world.rules.blockedCreep;
  creep.attackReadyAt = world.tick + world.ticks(cooldown);
  creep.reorderAt = world.tick + world.ticks(reorderDelay);
  damageTower(world, world.towers.get(towerId), damage);
}

function passCheckpoint(world, creep) {
  if (!inside(creep.route[creep.leg].trigger, creep.x, creep.y)) return;
  creep.steering = null;
  if (creep.leg < creep.route.length - 1) {
    creep.leg++;
    return;
  }
  creep.gone = true;
  world.lives = Math.max(0, world.lives - 1);
  world.events.push([EV.LEAK, creep.id]);
}

function advance(world, creep, distance) {
  for (let left = distance; left > 1e-9 && !creep.gone;) {
    let goal;
    if (creep.def.air) {
      const [tx, ty] = creep.route[creep.leg].target;
      goal = { x: tx + creep.offsetX, y: ty + creep.offsetY, blocker: 0 };
    } else {
      goal = steering(world, creep);
    }
    if (goal.blocker) return attack(world, creep, goal.blocker);
    const dx = goal.x - creep.x;
    const dy = goal.y - creep.y;
    const d = Math.hypot(dx, dy);
    const move = Math.min(left, d);
    if (d > 1e-9) {
      const x = move === d ? goal.x : creep.x + (dx / d) * move;
      const y = move === d ? goal.y : creep.y + (dy / d) * move;
      // Rounding at a wall corner could land one ulp inside the wall.
      if (!creep.def.air && world.pathing.isBlocked(x, y)) {
        creep.steering = { x: Math.floor(creep.x) + 0.5, y: Math.floor(creep.y) + 0.5, blocker: 0 };
        return;
      }
      creep.x = x;
      creep.y = y;
    }
    if (move === d) creep.steering = null;
    left -= Math.max(move, 0.01);
    passCheckpoint(world, creep);
  }
}

export function stepCreeps(world) {
  const { rules } = world;
  for (const creep of world.creeps) {
    creep.hp = Math.min(creep.def.hp, creep.hp + creep.def.hpRegen * world.dt);
    if (isStunned(world, creep)) continue;
    if (creep.reorderAt) {
      if (world.tick < creep.reorderAt) continue;
      creep.reorderAt = 0;
      creep.leg = creep.route.length - 1;
      creep.steering = null;
    }
    const speed = Math.min(creep.def.speed, rules.maxCreepSpeed) * (isSlowed(world, creep) ? rules.slow.move : 1);
    advance(world, creep, speed * world.dt);
    if (world.lives === 0) return;
  }
}

export const describeCreep = (world, c) => [
  c.id, c.def.wave, +c.x.toFixed(2), +c.y.toFixed(2), Math.max(0.1, +c.hp.toFixed(1)),
  (isSlowed(world, c) ? CREEP_FLAG.SLOWED : 0)
    | (isStunned(world, c) ? CREEP_FLAG.STUNNED : 0)
    | (c.reorderAt ? CREEP_FLAG.ATTACKING : 0),
];
