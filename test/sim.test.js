import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadGameData } from '../server/data.js';
import { createGame } from '../shared/sim/index.js';
import { armorMultiplier, damageMultiplier, splashFactor } from '../shared/sim/damage.js';
import { segmentClear } from '../shared/sim/pathing.js';
import { isWalkable } from '../shared/grid.js';
import { CREEP_FLAG } from '../shared/protocol.js';

const DT = 0.05;
const RED = 0;

function setup({ element = 'fire', seats = [RED], rules = {}, waves, difficulty, seed = 1, gold = 100000 } = {}) {
  const data = loadGameData();
  const game = createGame({
    ...data, waves: waves ?? data.waves, difficulty, seed,
    rules: { ...data.rules, firstWaveDelay: 0, defendersPerLane: 1, ...rules },
    players: seats.map((seat) => ({ seat, element })),
  });
  if (gold !== null) game.world.gold = game.world.gold.map(() => gold);
  return { game, data, world: game.world };
}

function run(game, until, limit = 20 * 600) {
  const events = [];
  for (let i = 0; i < limit; i++) {
    game.step();
    const now = game.drainEvents();
    events.push(...now);
    if (until(now, game)) return events;
  }
  assert.fail(`condition not met within ${limit} ticks`);
}
const saw = (kind) => (events) => events.some((e) => e[0] === kind);
const wave = (overrides = {}) => ({ ...loadGameData().waves[0], countPerSpawn: 1, hpRegen: 0, ...overrides });

const blockedCells = ({ map, pathing }) =>
  Uint8Array.from({ length: map.width * map.height }, (_, i) => +pathing.isBlocked(i % map.width, Math.floor(i / map.width)));

/** A wall of towers across Red's lane (x 26..45) at row y; `gap` leaves the two easternmost cells open. */
function wallRow(game, y, { gap = null } = {}) {
  for (let x = 26; x < 46; x += 2) {
    if (gap === 'east' && x === 44) continue;
    if (gap === 'west' && x === 26) continue;
    const result = game.build(RED, 'flare-tower', x, y);
    assert.equal(result.ok, true, `tower at ${x},${y}: ${result.code}`);
  }
}

test('placement: terrain, overlap, gold, ownership of the tower type', () => {
  const { game, world } = setup({ gold: 25, rules: { firstWaveDelay: 60 } });
  assert.deepEqual(game.build(RED, 'flare-tower', 30, 20), { ok: false, code: 'bad-spot' });
  assert.deepEqual(game.build(RED, 'flare-tower', 5, 5), { ok: false, code: 'bad-spot' });
  assert.deepEqual(game.build(RED, 'flare-tower', 30.5, 50), { ok: false, code: 'bad-spot' });
  assert.deepEqual(game.build(RED, 'flare-tower', '30', 50), { ok: false, code: 'bad-spot' });
  assert.deepEqual(game.build(RED, 'sniper-post', 30, 50), { ok: false, code: 'bad-message' });
  assert.deepEqual(game.build(RED, '__proto__', 30, 50), { ok: false, code: 'bad-message' });
  assert.equal(game.build(RED, 'flare-tower', 30, 50).ok, true);
  assert.deepEqual(game.build(RED, 'flare-tower', 31, 51), { ok: false, code: 'bad-spot' });
  assert.equal(game.build(RED, 'flare-tower', 32, 50).ok, true);
  assert.deepEqual(game.build(RED, 'flare-tower', 34, 50), { ok: false, code: 'no-gold' });
  assert.equal(world.gold[RED], 5);
});

test('placement is refused on a ground creep and allowed under an air creep', () => {
  for (const air of [false, true]) {
    const { game, world } = setup({ waves: [wave({ air })] });
    game.step();
    Object.assign(world.creeps[0], { x: 31.9, y: 50.1 });
    const result = game.build(RED, 'flare-tower', 30, 50);
    assert.equal(result.ok ? 'ok' : result.code, air ? 'ok' : 'creep-in-way');
  }
});

test('segments may not cut a corner', () => {
  const blocked = Uint8Array.from([0, 1, 0, 0]);
  assert.equal(segmentClear(blocked, 2, 0.5, 0.5, 1.5, 1.5), false);
  assert.equal(segmentClear(blocked, 2, 0.5, 0.5, 0.5, 1.5), true);
  assert.equal(segmentClear(new Uint8Array(4), 2, 0.5, 0.5, 1.5, 1.5), true);
});

test('creeps of every seat visit their checkpoints in order and never enter a wall', () => {
  const { game, world, data } = setup({ seats: [0, 1, 2], waves: [wave()] });
  game.step();
  const legs = new Map(world.creeps.map((c) => [c, [c.leg]]));
  assert.equal(legs.size, 6);
  run(game, (events) => {
    for (const [creep, seen] of legs) {
      assert.ok(isWalkable(data.map, Math.floor(creep.x), Math.floor(creep.y)));
      if (seen.at(-1) === creep.leg) continue;
      const [x0, y0, x1, y1] = creep.route[seen.at(-1)].trigger;
      assert.ok(creep.x >= x0 && creep.x <= x1 && creep.y >= y0 && creep.y <= y1, 'left its trigger unvisited');
      seen.push(creep.leg);
    }
    return saw('over')(events);
  });
  for (const [creep, seen] of legs) assert.deepEqual(seen, creep.route.map((_, i) => i));
  assert.equal(world.lives, 14);
});

test('a spawn walks as one stack, as in the original, so splash hits all of it', () => {
  const { game, world } = setup({ waves: [wave({ countPerSpawn: 20 })] });
  for (let i = 0; i < 20 * 40; i++) game.step();
  assert.equal(new Set(world.creeps.map((c) => `${c.x.toFixed(2)},${c.y.toFixed(2)}`)).size, 2);
});

test('mazing lengthens the walk, and creeps use one-cell gaps without entering towers', () => {
  const walk = (maze) => {
    const { game, world } = setup({ waves: [wave()], rules: { firstWaveDelay: 1 } });
    if (maze) for (const [i, y] of [40, 44, 48, 52].entries()) wallRow(game, y, { gap: i % 2 ? 'west' : 'east' });
    for (const t of world.towers.values()) t.def = { ...t.def, buildTime: 1e6 };
    for (const t of world.towers.values()) t.until = Infinity;
    run(game, (events, g) => {
      for (const c of world.creeps) assert.equal(world.pathing.isBlocked(c.x, c.y), false);
      return saw('over')(events);
    });
    return world.tick;
  };
  const straight = walk(false);
  const mazed = walk(true);
  assert.ok(mazed > straight + 20 * 15, `${straight} -> ${mazed} ticks`);

  const { game, world } = setup({ waves: [wave()], rules: { firstWaveDelay: 60 } });
  const target = world.map.checkpoints['left-move-1'];
  for (let x = 27; x < 45; x += 2) assert.equal(game.build(RED, 'flare-tower', x, 60).ok, true);
  assert.ok(Number.isFinite(world.pathing.distance(36.5, 30.5, target)), 'one-cell gaps at x=26 and x=45');
});

test('a tower landing ahead re-routes creeps on the next tick', () => {
  const { game, world } = setup({ waves: [wave()] });
  game.step();
  const [creep] = world.creeps;
  Object.assign(creep, { x: 36.5, y: 45.5, steering: null });
  game.step();
  const before = creep.steering;
  const ahead = 5 / Math.hypot(before.x - creep.x, before.y - creep.y);
  const spot = [creep.x + (before.x - creep.x) * ahead, creep.y + (before.y - creep.y) * ahead].map((v) => Math.round(v) - 1);
  assert.equal(game.build(RED, 'flare-tower', ...spot).ok, true);
  assert.equal(segmentClear(blockedCells(world), world.map.width, creep.x, creep.y, before.x, before.y), false);
  game.step();
  assert.equal(segmentClear(blockedCells(world), world.map.width, creep.x, creep.y, creep.steering.x, creep.steering.y), true);
});

test('a full block is attacked, broken and the wave still ends', () => {
  const { game, world } = setup({ waves: [wave({ countPerSpawn: 5 })], rules: { firstWaveDelay: 1 } });
  wallRow(game, 60);
  for (const t of world.towers.values()) t.until = Infinity;
  let attacking = false;
  const events = run(game, (now, g) => {
    attacking ||= g.snapshot().creeps.some((c) => c[5] & CREEP_FLAG.ATTACKING);
    return saw('over')(now);
  });
  assert.ok(attacking);
  assert.ok(events.some((e) => e[0] === 'removed' && e[2] === 'destroyed'));
  assert.equal(events.filter((e) => e[0] === 'leak').length, 10);
});

test('attacking creeps skip the remaining checkpoints', () => {
  const { game, world } = setup({ waves: [wave()], rules: { firstWaveDelay: 1 } });
  wallRow(game, 60);
  for (const t of world.towers.values()) t.until = Infinity;
  run(game, (_, g) => g.snapshot().creeps.some((c) => c[5] & CREEP_FLAG.ATTACKING));
  for (let i = 0; i < 21; i++) game.step();
  assert.ok(world.creeps.some((c) => c.leg === c.route.length - 1));
});

test('a covered checkpoint is a block, and it resolves too', () => {
  const { game } = setup({ waves: [wave({ countPerSpawn: 3 })], rules: { firstWaveDelay: 1 } });
  let built = 0;
  for (let y = 112; y <= 118; y += 2) for (let x = 88; x <= 94; x += 2) built += game.build(RED, 'flare-tower', x, y).ok;
  assert.ok(built > 0);
  for (const t of game.world.towers.values()) t.until = Infinity;
  run(game, saw('over'));
});

test('air creeps fly over a full block', () => {
  const { game } = setup({ waves: [wave({ air: true })], rules: { firstWaveDelay: 1 } });
  wallRow(game, 60);
  for (const t of game.world.towers.values()) t.until = Infinity;
  const events = run(game, saw('over'));
  assert.equal(events.some((e) => e[0] === 'removed'), false);
  assert.equal(events.filter((e) => e[0] === 'leak').length, 2);
});

test('damage, armor and splash maths', () => {
  const { rules } = loadGameData();
  assert.equal(armorMultiplier(0, 0.06), 1);
  assert.ok(Math.abs(armorMultiplier(2, 0.06) - 1 / 1.12) < 1e-12);
  assert.ok(Math.abs(damageMultiplier(rules, 'pierce', { armorType: 'heavy', armor: 2 }) - 1.5 / 1.12) < 1e-12);
  const splash = { full: 1, half: 2, quarter: 3, halfFactor: 0.5, quarterFactor: 0.1 };
  assert.deepEqual([0, 1, 1.5, 2.5, 3.5].map((d) => splashFactor(splash, d)), [1, 1, 0.5, 0.1, 0]);
});

/** One finished snowball tower with creeps pinned at given offsets east of its first target. */
function range(offsets, creep = {}) {
  const s = setup({ element: 'ice', waves: [wave({ hp: 1000, countPerSpawn: Math.ceil(offsets.length / 2), ...creep })], rules: { firstWaveDelay: 30 } });
  assert.equal(s.game.build(RED, 'snowball-launcher', 34, 50).ok, true);
  run(s.game, saw('wave'));
  s.world.creeps.forEach((c, i) => Object.assign(c, { x: 38 + offsets[i], y: 51, stunAt: 0 }));
  return s;
}

test('a hit deals typed damage to the target and reduced damage around it', () => {
  const { game, world } = range([0, 0.7, 1, 1.5], { armor: 2 });
  run(game, saw('hit'));
  const lost = world.creeps.map((c) => +(1000 - c.hp).toFixed(4));
  const full = 26 / 1.12;
  assert.deepEqual(lost, [full, full * 0.5, full * 0.1, 0].map((n) => +n.toFixed(4)));
});

test('slow halves speed, refreshes without stacking, and wears off', () => {
  const { game, world } = range([0, 0]);
  const [creep] = world.creeps;
  creep.stunAt = Infinity;
  const travel = () => {
    const from = [creep.x, creep.y];
    game.step();
    return Math.hypot(creep.x - from[0], creep.y - from[1]) / DT;
  };
  assert.ok(Math.abs(travel() - 3.125) < 1e-6);
  run(game, saw('hit'));
  assert.ok(Math.abs(travel() - 1.5625) < 1e-6);
  const first = creep.slowUntil;
  run(game, saw('hit'));
  assert.ok(creep.slowUntil > first);
  assert.ok(Math.abs(travel() - 1.5625) < 1e-6);
  assert.equal(game.sell(RED, 1).ok, true);
  run(game, () => world.tick >= creep.slowUntil + 1);
  assert.ok(Math.abs(travel() - 3.125) < 1e-6);
});

test('water sprayer immobilizes for good after its delay, but not bosses', () => {
  for (const boss of [false, true]) {
    const { game, world } = setup({ element: 'ice', waves: [wave({ hp: 1000, boss })], rules: { firstWaveDelay: 64 } });
    game.build(RED, 'water-sprayer', 34, 50);
    const shot = run(game, saw('shot')).find((e) => e[0] === 'shot');
    const creep = world.creeps.find((c) => c.id === shot[2]);
    for (let i = 0; i < 14; i++) game.step();
    const at = [creep.x, creep.y];
    for (let i = 0; i < 10; i++) game.step();
    assert.equal(creep.x === at[0] && creep.y === at[1], !boss);
  }
});

test('ion cannon removes 500 life only above 500', () => {
  for (const [hp, bonus] of [[2000, 500], [500, 0]]) {
    const { game, world } = setup({ element: 'tech', waves: [wave({ hp })], rules: { firstWaveDelay: 60 } });
    game.build(RED, 'ion-cannon-center', 34, 50);
    const shot = run(game, saw('hit')).find((e) => e[0] === 'shot');
    const lost = hp - world.creeps.find((c) => c.id === shot[2]).hp;
    assert.ok(lost >= bonus + 300 && lost <= bonus + 375, `lost ${lost}`);
  }
});

test('towers only shoot when finished, and hold fire while selling', () => {
  const { game, world } = setup({ waves: [wave({ hp: 1e6 })] });
  game.step();
  world.creeps.forEach((c) => Object.assign(c, { x: 38, y: 51, stunAt: 0 }));
  const { id } = game.build(RED, 'flare-tower', 34, 50);
  const early = run(game, saw('ready'));
  assert.equal(early.filter((e) => e[0] === 'shot').length, 1, 'fires on the tick it is ready');
  assert.equal(world.tick, 101);
  game.sell(RED, id);
  const late = run(game, saw('removed'));
  assert.equal(late.some((e) => e[0] === 'shot'), false);
});

test('fire rate follows the cooldown', () => {
  const { game, world } = setup({ waves: [wave({ hp: 1e6 })] });
  game.step();
  world.creeps.forEach((c) => Object.assign(c, { x: 38, y: 51, stunAt: 0 }));
  game.build(RED, 'flare-tower', 34, 50);
  run(game, saw('ready'));
  let shots = 0;
  for (let i = 0; i < 20 * 20; i++) {
    game.step();
    shots += game.drainEvents().filter((e) => e[0] === 'shot').length;
  }
  assert.equal(shots, 20);
});

test('a target is kept while in range, otherwise the nearest is taken', () => {
  const { game, world } = range([0, 3]);
  const tower = world.towers.get(1);
  run(game, saw('shot'));
  assert.equal(tower.target, world.creeps[0]);
  Object.assign(world.creeps[1], { x: 36, y: 51 });
  run(game, saw('shot'));
  assert.equal(tower.target, world.creeps[0]);
  Object.assign(world.creeps[0], { x: 60 });
  run(game, saw('shot'));
  assert.equal(tower.target, world.creeps[1]);
});

test('bounty goes to the killer and the clear bonus to everyone', () => {
  const { game, world } = setup({ seats: [0, 1], waves: [wave({ hp: 1, bounty: [3, 3] }), wave()], gold: 1000, rules: { firstWaveDelay: 6 } });
  game.build(RED, 'flare-tower', 36, 40);
  run(game, saw('wave'));
  world.creeps.forEach((c) => Object.assign(c, { x: 37, y: 45, stunAt: 0 }));
  const events = run(game, saw('cleared'));
  assert.equal(events.filter((e) => e[0] === 'kill' && e[4] === RED && e[5] === 3).length, 4);
  assert.deepEqual(world.gold, [1000 - 10 + 12 + 14, 1000 + 14, 0 + 1000]);
  const { state } = game.snapshot();
  assert.deepEqual([state.phase, state.wave, state.timer], ['countdown', 1, 30]);
});

test('selling takes a second, refunds the owner and reopens the cells', () => {
  const { game, world } = setup({ seats: [0, 1], gold: 100, rules: { firstWaveDelay: 60 } });
  const { id } = game.build(RED, 'flare-tower', 34, 50);
  assert.deepEqual(game.sell(1, id), { ok: false, code: 'not-yours' });
  assert.deepEqual(game.sell(RED, 999), { ok: false, code: 'not-yours' });
  run(game, saw('ready'));
  assert.equal(game.sell(RED, id).ok, true);
  assert.equal(game.sell(RED, id).ok, true);
  for (let i = 0; i < 19; i++) game.step();
  assert.equal(world.gold[RED], 90);
  game.step();
  assert.equal(world.gold[RED], 97);
  assert.deepEqual(game.drainEvents().at(-1), ['removed', id, 'sold']);
  assert.equal(game.build(RED, 'flare-tower', 34, 50).ok, true);
});

test('defeat at zero lives stops the game', () => {
  const { game, world } = setup({ difficulty: 'perfection', waves: [wave()] });
  const events = run(game, saw('over'));
  assert.deepEqual(events.at(-1), ['over', 'lost']);
  assert.equal(game.snapshot().state.lives, 0);
  const { tick } = world;
  game.step();
  assert.equal(world.tick, tick);
  assert.equal(game.build(RED, 'flare-tower', 34, 50).ok, false);
});

test('clearing the last wave wins, and waves follow the original delays', () => {
  const { game, world } = setup({ waves: [wave(), wave({ wave: 2 })], rules: { firstWaveDelay: 60 } });
  run(game, saw('wave'));
  assert.equal(world.tick, 1200);
  run(game, saw('cleared'));
  const cleared = world.tick;
  run(game, saw('wave'));
  assert.equal(world.tick - cleared, 600);
  assert.deepEqual(run(game, saw('over')).at(-1), ['over', 'won']);
});

test('same seed and commands give the same game; another seed differs', () => {
  const play = (seed) => {
    const { game } = setup({ seats: [0, 1, 2], seed, waves: [wave({ hp: 1000 })], rules: { firstWaveDelay: 15 } });
    const log = [];
    for (let i = 0; i < 20 * 60; i++) {
      if (i % 40 === 0) game.build(RED, 'flare-tower', 26 + (i / 40) % 9 * 2, 40 + 4 * Math.floor(i / 360));
      game.step();
      log.push(game.drainEvents(), i % 50 ? null : game.snapshot());
    }
    return JSON.stringify(log);
  };
  assert.equal(play(7), play(7));
  assert.notEqual(play(7), play(8));
});

test('spawns are scaled to the players sharing a lane', () => {
  const { game, world } = setup({ seats: [0, 1], waves: [wave({ countPerSpawn: 20 })], rules: { defendersPerLane: 3 } });
  game.step();
  assert.equal(world.creeps.length, 2 * 2 * 7);
});

test('upgrading replaces the tower in place, holds fire until finished, and stops at the top', () => {
  const { game, world } = setup({ gold: 48, rules: { firstWaveDelay: 600 } });
  const { id } = game.build(RED, 'flare-tower', 30, 50);
  assert.deepEqual(game.upgrade(RED, id), { ok: false, code: 'busy' });
  run(game, saw('ready'));
  assert.deepEqual(game.upgrade(1, id), { ok: false, code: 'not-yours' });
  assert.equal(world.gold[RED], 38);
  assert.equal(game.upgrade(RED, id).ok, true);
  assert.equal(world.gold[RED], 0);
  const tower = world.towers.get(id);
  assert.deepEqual([tower.def.id, tower.status, tower.x, tower.y], ['flame-dancer', 'building', 30, 50]);
  assert.equal(world.pathing.isBlocked(30, 50), true);
  run(game, saw('ready'));
  assert.deepEqual(game.upgrade(RED, id), { ok: false, code: 'no-gold' });
  world.gold[RED] = 10000;
  for (let i = 0; i < 3; i++) { game.upgrade(RED, id); run(game, saw('ready')); }
  assert.equal(tower.def.id, 'flame-staff');
  assert.deepEqual(game.upgrade(RED, id), { ok: false, code: 'max-level' });
});

test('one basic splash shot damages every creep of a stack', () => {
  const { game, world } = setup({ waves: [wave({ countPerSpawn: 20, hp: 1000 })], rules: { firstWaveDelay: 6 } });
  game.build(RED, 'flare-tower', 34, 36);
  run(game, saw('hit'));
  assert.equal(world.creeps.filter((c) => c.hp < 1000).length, 20);
});

test('skipping the wait starts the next wave at once and does nothing during a wave', () => {
  const { game } = setup({ rules: { firstWaveDelay: 60 } });
  game.skip();
  game.step();
  assert.deepEqual([game.phase, game.snapshot().state.wave], ['wave', 1]);
  game.skip();
  game.step();
  assert.equal(game.snapshot().state.wave, 1);
});

test('special waves: one scaled boss per lane, straight-flying air, and armored creeps that shrug off pierce', () => {
  const data = loadGameData();
  const spawned = (n, seats) => {
    const { game, world } = setup({ seats, waves: [data.waves[n - 1]], rules: { defendersPerLane: 3 } });
    game.step();
    return world.creeps;
  };
  for (const [n, hp, bounty] of [[10, 10000, 33], [20, 20000, 67]]) {
    const bosses = spawned(n, [0, 1, 2]);
    assert.deepEqual(bosses.map((c) => [c.hp, ...c.def.bounty, c.def.air]), Array(3).fill([hp, bounty, bounty, false]));
  }
  for (const n of [5, 15, 25]) assert.deepEqual(spawned(n, [0]).map((c) => c.def.air), Array(10).fill(true));
  const factor = (n, type) => damageMultiplier(data.rules, type, data.waves[n - 1]);
  for (const n of [11, 18]) {
    assert.equal(data.waves[n - 1].armorType, 'fortified');
    assert.ok(Math.abs(factor(n, 'pierce') - 0.35 / (1 + 0.06 * data.waves[n - 1].armor)) < 1e-9);
  }
});
