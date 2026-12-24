import { EV } from '../protocol.js';
import { FOOTPRINT, canPlace } from '../grid.js';
import { nextTower, upgradeCost } from '../upgrades.js';
import { scaleWave } from '../scaling.js';
import { createRng } from './rng.js';
import { createPathing } from './pathing.js';
import { EFFECTS } from './effects.js';
import { describeCreep, spawnWave, stepCreeps } from './creeps.js';
import { addTower, describeTower, startSelling, startUpgrade, stepTowers } from './towers.js';
import { stepProjectiles } from './projectiles.js';

const refuse = (code) => ({ ok: false, code });

/** @param elements array of element definitions, or an object keyed by element id */
export function createGame({ map, waves: originalWaves, elements, rules, players, difficulty = rules.defaultDifficulty, seed = 1 }) {
  const waves = originalWaves.map((w) => scaleWave(w, rules));
  const byId = new Map(Object.values(elements).map((e) => [e.id, e]));
  const arsenal = new Map(players.map(({ seat, element }) => {
    if (!map.seats[seat]) throw new Error(`unknown seat ${seat}`);
    if (!byId.has(element)) throw new Error(`unknown element ${element}`);
    return [seat, new Map(byId.get(element).towers.map((t) => [t.id, t]))];
  }));
  for (const tower of [...byId.values()].flatMap((e) => e.towers)) {
    for (const { kind } of tower.effects) if (!EFFECTS[kind]) throw new Error(`unknown effect ${kind} on ${tower.id}`);
  }
  if (!Object.hasOwn(rules.difficulties, difficulty)) throw new Error(`unknown difficulty ${difficulty}`);

  const ticks = (seconds) => Math.round(seconds * rules.tickRate);
  const world = {
    map, rules, ticks, dt: 1 / rules.tickRate, tick: 0,
    players: [...players].sort((a, b) => a.seat - b.seat),
    rng: createRng(seed), pathing: createPathing(map),
    lives: rules.difficulties[difficulty],
    gold: map.seats.map((_, seat) => (arsenal.has(seat) ? rules.startGold : 0)),
    creeps: [], towers: new Map(), projectiles: [], events: [],
    nextCreepId: 1, nextTowerId: 1,
  };
  let phase = 'countdown';
  let wave = 0;
  let nextWaveAt = ticks(rules.firstWaveDelay);

  const isOver = () => phase === 'won' || phase === 'lost';
  const finish = (result) => {
    phase = result;
    world.events.push([EV.OVER, result]);
  };

  function clearWave() {
    const { clearBonus } = waves[wave - 1];
    for (const { seat } of world.players) world.gold[seat] += clearBonus;
    world.events.push([EV.CLEARED, wave, clearBonus]);
    if (wave === waves.length) return finish('won');
    phase = 'countdown';
    nextWaveAt = world.tick + ticks(rules.waveDelay);
  }

  function step() {
    if (isOver()) return;
    world.tick++;
    if (phase === 'countdown' && world.tick >= nextWaveAt) {
      phase = 'wave';
      wave++;
      spawnWave(world, waves[wave - 1]);
      world.events.push([EV.WAVE, wave]);
    }
    stepCreeps(world);
    if (world.lives > 0) {
      stepTowers(world);
      stepProjectiles(world);
    }
    world.creeps = world.creeps.filter((c) => !c.gone);
    if (world.lives === 0) finish('lost');
    else if (phase === 'wave' && world.creeps.length === 0) clearWave();
  }

  function build(seat, towerId, x, y) {
    const def = arsenal.get(seat)?.get(towerId);
    if (!def || isOver()) return refuse('bad-message');
    if (!canPlace(map, world.towers.values(), x, y)) return refuse('bad-spot');
    const standsHere = (c) => !c.def.air && c.x >= x && c.x < x + FOOTPRINT && c.y >= y && c.y < y + FOOTPRINT;
    if (world.creeps.some(standsHere)) return refuse('creep-in-way');
    if (world.gold[seat] < def.gold) return refuse('no-gold');
    world.gold[seat] -= def.gold;
    return { ok: true, id: addTower(world, seat, def, x, y).id };
  }

  function sell(seat, id) {
    const tower = world.towers.get(id);
    if (isOver()) return refuse('bad-message');
    if (!tower || tower.seat !== seat) return refuse('not-yours');
    startSelling(world, tower);
    return { ok: true, id };
  }

  function upgrade(seat, id) {
    const tower = world.towers.get(id);
    if (isOver()) return refuse('bad-message');
    if (!tower || tower.seat !== seat) return refuse('not-yours');
    if (tower.status !== 'ready') return refuse('busy');
    const next = nextTower([...arsenal.get(seat).values()], tower.def.id);
    if (!next) return refuse('max-level');
    const cost = upgradeCost(tower.def, next);
    if (world.gold[seat] < cost) return refuse('no-gold');
    world.gold[seat] -= cost;
    startUpgrade(world, tower, next);
    return { ok: true, id };
  }

  /** Ends the wait before the next wave. */
  function skip() {
    if (phase === 'countdown') nextWaveAt = world.tick + 1;
  }

  const state = () => ({
    phase, wave, lives: world.lives, alive: world.creeps.length,
    timer: phase === 'countdown' ? +((nextWaveAt - world.tick) * world.dt).toFixed(2) : null,
  });

  return {
    step, build, sell, upgrade, skip,
    drainEvents() {
      const { events } = world;
      world.events = [];
      return events;
    },
    /** The `snap` payload except `ev`, which belongs to whoever drains the events. */
    snapshot: () => ({ tick: world.tick, state: state(), gold: [...world.gold], creeps: world.creeps.map((c) => describeCreep(world, c)) }),
    /** The `init` payload except the receiver's `seat` and player names. */
    init: () => ({
      players: world.players.map(({ seat, element }) => ({ seat, element })), difficulty, state: state(),
      towers: [...world.towers.values()].map((t) => describeTower(world, t)),
    }),
    get phase() { return phase; },
    /** Live internals, for tests and tools only. */
    world,
  };
}
