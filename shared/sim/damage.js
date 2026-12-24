import { EV } from '../protocol.js';

export const armorMultiplier = (armor, armorFactor) => 1 / (1 + armorFactor * Math.max(0, armor));

export const damageMultiplier = (rules, attackType, creepDef) =>
  rules.damageTable[attackType][creepDef.armorType] * armorMultiplier(creepDef.armor, rules.armorFactor);

export function splashFactor(splash, distance) {
  if (distance <= splash.full) return 1;
  if (distance <= splash.half) return splash.halfFactor;
  if (distance <= splash.quarter) return splash.quarterFactor;
  return 0;
}

export function damageCreep(world, creep, amount, seat) {
  creep.hp -= amount;
  if (creep.hp > 0) return;
  creep.gone = true;
  const bounty = world.rng.int(...creep.def.bounty);
  world.gold[seat] += bounty;
  world.events.push([EV.KILL, creep.id, +creep.x.toFixed(2), +creep.y.toFixed(2), seat, bounty]);
}
