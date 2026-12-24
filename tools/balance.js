// Usage: node tools/balance.js [seeds] [incomeFactor]. Plays bots over all waves at the original numbers and prints tables.
// Lives are unlimited here so every wave gets played; "wins on" compares the total leaks with each difficulty.
// incomeFactor (default 1) is a what-if that scales start gold and clear bonus.
import { loadGameData } from '../server/data.js';
import { createGame } from '../shared/sim/index.js';
import { creepsPerLane, scaleWave } from '../shared/scaling.js';
import { canPlace } from '../shared/grid.js';

const LANE_WEST = [26, 82, 146];
const LANE_WIDTH = 20;
const TRACK_CLEARANCE = 2;

function start(data, players, seed) {
  const rules = { ...data.rules, difficulties: { ...data.rules.difficulties, normal: 1e6 } };
  return createGame({ ...data, rules, players, seed });
}

/** Rows across the lane, open at alternating ends. */
function mazeSpots(_, seat) {
  const spots = [];
  for (let row = 0; row < 6; row++) {
    for (let i = 0; i < LANE_WIDTH / 2 - 1; i++) {
      spots.push([LANE_WEST[seat] + (row % 2 ? LANE_WIDTH - 2 - i * 2 : i * 2), 54 + row * 4]);
    }
  }
  return spots;
}

/** Spots beside the unmazed route, best time-in-range first: where creeps double back. */
function killZoneSpots(data, seat, element) {
  const flat = { ...data, waves: [{ ...data.waves[0], countPerSpawn: 3 }], rules: { ...data.rules, firstWaveDelay: 0 } };
  const game = start(flat, [{ seat, element }], 1);
  const track = [];
  while (game.snapshot().state.phase !== 'won') {
    game.step();
    if (game.world.tick % 5 === 0) for (const c of game.world.creeps) track.push([c.x, c.y]);
  }
  const range = data.elements[element].towers[0].attack.range;
  const scored = [];
  for (let y = 30; y < 180; y += 2) {
    for (let x = 0; x < data.map.width; x += 2) {
      if (!canPlace(data.map, [], x, y)) continue;
      const distances = track.map(([tx, ty]) => Math.hypot(tx - x - 1, ty - y - 1));
      if (distances.some((d) => d < TRACK_CLEARANCE)) continue;
      scored.push({ spot: [x, y], score: distances.filter((d) => d <= range).length });
    }
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, 150).map((s) => s.spot);
}

/** Opens with cheap towers, then saves for whatever kills the next waves best per gold, counting splash on a stack. */
function createBot(data, { seat, element }, spots) {
  const { towers } = data.elements[element];
  const waves = data.waves.map((w) => scaleWave(w, data.rules));
  const value = (t, upcoming) => upcoming.reduce((sum, w) => {
    const [low, high] = t.attack.damage;
    const hits = t.attack.splash ? w.perSpawn : 1;
    const bonus = t.effects.some((e) => e.kind === 'bonus-damage') && w.hp > 500 ? 500 : 0;
    const typed = ((low + high) / 2) * data.rules.damageTable[t.attack.type][w.armorType] / (1 + data.rules.armorFactor * w.armor);
    return sum + ((typed + bonus) * hits) / t.attack.cooldown / t.gold;
  }, 0);
  let next = 0;
  const buy = (game, tower) => {
    for (; next < spots.length; next++) {
      const { ok, code } = game.build(seat, tower.id, ...spots[next]);
      if (ok) next++;
      if (ok || code !== 'bad-spot') return ok;
    }
    return false;
  };
  return (game) => {
    const { state } = game.snapshot();
    const opening = state.wave < 2;
    const upcoming = waves.slice(state.wave, state.wave + 4);
    if (!upcoming.length) return;
    const worth = [...game.world.towers.values()].filter((t) => t.seat === seat).reduce((sum, t) => sum + t.def.gold, 0);
    const reach = towers.filter((t) => t.gold <= (opening ? 10 : Math.max(45, (worth + game.world.gold[seat]) * 0.4)));
    const target = reach.sort((x, y) => value(y, upcoming) - value(x, upcoming))[0];
    while (game.world.gold[seat] >= target.gold && buy(game, target));
  };
}

function play(data, players, plan, seed, spotsOf) {
  const game = start(data, players, seed);
  const bots = players.map((p) => createBot(data, p, spotsOf[plan][p.seat]));
  const waves = [];
  let leaks = 0;
  while (!['won', 'lost'].includes(game.snapshot().state.phase)) {
    if (game.world.tick % data.rules.tickRate === 0) bots.forEach((bot) => bot(game));
    game.step();
    for (const [kind, n] of game.drainEvents()) {
      if (kind === 'leak') leaks++;
      if (kind === 'cleared') {
        const worth = [...game.world.towers.values()].reduce((sum, t) => sum + t.def.gold, 0);
        waves.push({ n, leaks, gold: game.world.gold.reduce((a, b) => a + b, 0), worth });
        leaks = 0;
      }
    }
  }
  return waves;
}

function main() {
  const data = loadGameData();
  const seeds = Number(process.argv[2]) || 5;
  const incomeFactor = Number(process.argv[3]) || 1;
  data.rules.startGold *= incomeFactor;
  for (const wave of data.waves) wave.clearBonus *= incomeFactor;
  const games = [
    ...['fire', 'tech', 'ice'].map((element) => ({ name: `solo ${element}`, players: [{ seat: 0, element }] })),
    { name: '3 players', players: ['fire', 'tech', 'ice'].map((element, seat) => ({ seat, element })) },
  ];
  const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
  for (const { name, players } of games) {
    const spotsOf = { maze: {}, killzone: {} };
    for (const { seat, element } of players) {
      spotsOf.maze[seat] = mazeSpots(data, seat);
      spotsOf.killzone[seat] = killZoneSpots(data, seat, element);
    }
    for (const plan of ['maze', 'killzone']) {
      const runs = Array.from({ length: seeds }, (_, i) => play(data, players, plan, i + 1, spotsOf));
      const totals = runs.map((r) => r.reduce((sum, w) => sum + w.leaks, 0));
      const survived = (lives) => runs.map((r) => { let left = lives; for (const w of r) { left -= w.leaks; if (left <= 0) return w.n - 1; } return r.length; });
      const wins = Object.entries(data.rules.difficulties)
        .map(([d, lives]) => `${d} ${totals.filter((t) => t < lives).length}/${seeds} (reaches ${mean(survived(lives)).toFixed(0)})`).join(', ');
      console.log(`\n${name}, ${plan}: wins on ${wins}`);
      console.table(data.waves.map((w, i) => ({
        wave: w.wave,
        creeps: creepsPerLane(scaleWave(w, data.rules)) * players.length,
        leaks: +mean(runs.map((r) => r[i].leaks)).toFixed(1),
        'gold in hand': Math.round(mean(runs.map((r) => r[i].gold))),
        'gold in towers': Math.round(mean(runs.map((r) => r[i].worth))),
      })));
    }
  }
}

main();
