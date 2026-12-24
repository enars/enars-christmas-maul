import { EV } from '../protocol.js';
import { towerCenter } from '../grid.js';
import { canHit, launch } from './projectiles.js';

export const describeTower = (world, t) => ({
  id: t.id, type: t.def.id, x: t.x, y: t.y, seat: t.seat, status: t.status,
  progress: t.status === 'ready' ? 1 : +((world.tick - t.since) / (t.until - t.since)).toFixed(3),
});

export function addTower(world, seat, def, x, y) {
  const tower = {
    id: world.nextTowerId++, def, seat, x, y, hp: def.hp, status: 'building',
    since: world.tick, until: world.tick + world.ticks(def.buildTime), cooldown: 0, target: null, refund: 0,
  };
  world.towers.set(tower.id, tower);
  world.pathing.addTower(tower);
  world.events.push([EV.BUILT, describeTower(world, tower)]);
  return tower;
}

export function startUpgrade(world, tower, def) {
  Object.assign(tower, {
    def, hp: def.hp, status: 'building', since: world.tick, until: world.tick + world.ticks(def.buildTime), cooldown: 0, target: null,
  });
  world.events.push([EV.UPGRADED, describeTower(world, tower)]);
}

export function startSelling(world, tower) {
  if (tower.status === 'selling') return;
  // An unfinished tower never refunds more than it cost: some original sell values exceed the price.
  tower.refund = tower.status === 'building' ? Math.min(tower.def.sell, tower.def.gold) : tower.def.sell;
  tower.status = 'selling';
  tower.since = world.tick;
  tower.until = world.tick + world.ticks(world.rules.sellTime);
  world.events.push([EV.SELLING, tower.id]);
}

function removeTower(world, tower, reason) {
  world.towers.delete(tower.id);
  world.pathing.removeTower(tower);
  world.events.push([EV.REMOVED, tower.id, reason]);
}

export function damageTower(world, tower, amount) {
  tower.hp -= amount;
  if (tower.hp <= 0) removeTower(world, tower, 'destroyed');
}

function acquire(world, tower) {
  const { attack } = tower.def;
  const { x, y } = towerCenter(tower);
  const range2 = attack.range ** 2;
  const distance2 = (c) => (c.x - x) ** 2 + (c.y - y) ** 2;
  const current = tower.target;
  if (current && !current.gone && distance2(current) <= range2) return current;
  let best = null;
  let bestDistance = range2;
  for (const creep of world.creeps) {
    if (creep.gone || !canHit(attack, creep)) continue;
    const d = distance2(creep);
    if (d < bestDistance || (d === bestDistance && !best)) {
      best = creep;
      bestDistance = d;
    }
  }
  return best;
}

export function stepTowers(world) {
  for (const tower of world.towers.values()) {
    if (tower.status === 'building') {
      if (world.tick < tower.until) continue;
      tower.status = 'ready';
      world.events.push([EV.READY, tower.id]);
    }
    if (tower.status === 'selling') {
      if (world.tick < tower.until) continue;
      world.gold[tower.seat] += tower.refund;
      removeTower(world, tower, 'sold');
      continue;
    }
    tower.cooldown -= world.dt;
    if (tower.cooldown > 1e-9) continue;
    tower.target = acquire(world, tower);
    if (!tower.target) {
      tower.cooldown = 0;
      continue;
    }
    launch(world, tower, tower.target);
    tower.cooldown = Math.max(tower.cooldown, -world.dt) + tower.def.attack.cooldown;
  }
}
