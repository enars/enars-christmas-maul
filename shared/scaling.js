/**
 * Fits an original wave to a lane with fewer defenders, keeping the creeps, boss hit points and gold per player.
 * The original has one boss per spawn point for `defendersPerLane` players; one player gets a single boss of that share.
 */
export function scaleWave(wave, rules, spawnsPerLane = 2) {
  if (rules.defendersPerLane === 1) return { ...wave, perSpawn: wave.countPerSpawn, bossesPerLane: spawnsPerLane };
  if (!wave.boss) return { ...wave, perSpawn: Math.ceil(wave.countPerSpawn / rules.defendersPerLane) };
  const share = spawnsPerLane / rules.defendersPerLane;
  return { ...wave, perSpawn: 1, bossesPerLane: 1, hp: Math.round(wave.hp * share), bounty: wave.bounty.map((b) => Math.round(b * share)) };
}

export const creepsPerLane = (scaled, spawnsPerLane = 2) => (scaled.boss ? scaled.bossesPerLane : scaled.perSpawn * spawnsPerLane);
