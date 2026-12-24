/**
 * Handlers per effect kind. onLaunch runs when a tower fires at a creep; onHit runs for every creep the attack
 * damages, before the damage (`primary` is false for splash victims).
 */
export const EFFECTS = {
  slow: {
    onHit(world, creep) {
      creep.slowUntil = world.tick + world.ticks(world.rules.slow.duration);
    },
  },
  // Permanent and never on bosses, as in the original trigger.
  immobilize: {
    onLaunch(world, creep, effect) {
      if (!creep.def.boss) creep.stunAt = Math.min(creep.stunAt, world.tick + world.ticks(effect.delay));
    },
  },
  // Raw life loss, so armor does not reduce it.
  'bonus-damage': {
    onHit(world, creep, effect, primary) {
      if (primary && creep.hp > effect.minHp) creep.hp -= effect.damage;
    },
  },
};

export function runEffects(hook, world, creep, effects, primary = true) {
  for (const effect of effects) EFFECTS[effect.kind][hook]?.(world, creep, effect, primary);
}

export const isSlowed = (world, creep) => world.tick < creep.slowUntil;
export const isStunned = (world, creep) => world.tick >= creep.stunAt;
