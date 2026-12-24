import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadGameData } from '../server/data.js';
import { creepsPerLane, scaleWave } from '../shared/scaling.js';
import { nextTower, upgradeCost } from '../shared/upgrades.js';

const original = (name) => JSON.parse(readFileSync(new URL(`../research/data/v13_final/${name}.json`, import.meta.url)));
const data = loadGameData();
const near = (cells, wc3, label) => assert.ok(Math.abs(cells * 64 - wc3) < 0.01, `${label}: ${cells * 64} is not ${wc3}`);

test('waves match the original', () => {
  const { waves } = original('waves');
  for (const ours of data.waves) {
    const theirs = waves[ours.wave - 1];
    for (const key of ['name', 'countPerSpawn', 'hp', 'hpRegen', 'armor', 'armorType', 'air', 'boss']) assert.equal(ours[key], theirs[key], `${theirs.name} ${key}`);
    assert.deepEqual(ours.bounty, [theirs.bountyMin, theirs.bountyMax]);
    assert.equal(ours.clearBonus, theirs.incomeOnClear);
    near(ours.speed, theirs.speed, `${theirs.name} speed`);
  }
});

test('towers match the original, except values listed as assumed', () => {
  const { elements } = original('builders');
  for (const element of Object.values(data.elements)) {
    const theirs = elements.find((e) => e.elementBuilding.name === element.name).towers;
    assert.equal(element.towers.length, theirs.length);
    element.towers.forEach((t, i) => {
      const [attack] = theirs[i].attacks;
      assert.deepEqual([t.name, t.gold, t.sell, t.buildTime], [theirs[i].name, theirs[i].gold, theirs[i].sellRefund, theirs[i].buildTimeSec]);
      assert.deepEqual([t.attack.damage, t.attack.type], [[attack.damageMin, attack.damageMax], attack.attackType]);
      assert.equal(t.hp, theirs[i].hp ?? 500, `${t.name} health`);
      near(t.attack.range, attack.range, `${t.name} range`);
      near(t.attack.projectileSpeed, attack.projectileSpeed, `${t.name} projectile`);
      if (!t.assumed.includes('cooldown')) assert.equal(t.attack.cooldown, attack.cooldown, t.name);
    });
  }
  const assumed = Object.values(data.elements).flatMap((e) => e.towers).filter((t) => t.assumed.length).map((t) => [t.id, t.assumed]);
  assert.deepEqual(assumed, [['flame-staff', ['cooldown']]]);
});

test('special waves are where the original has them', () => {
  const which = (test) => data.waves.filter(test).map((w) => w.wave);
  assert.deepEqual(which((w) => w.air), [5, 15, 25]);
  assert.deepEqual(which((w) => w.boss), [10, 20]);
  assert.deepEqual(which((w) => w.armorType === 'fortified'), [11, 18]);
  assert.deepEqual(which((w) => w.hpRegen > 0), [5, 8]);
});

test('economy, lives and timing match the original', () => {
  const { startGold, sellTime, firstWaveDelay, waveDelay, difficulties } = data.rules;
  assert.deepEqual({ startGold, sellTime, firstWaveDelay, waveDelay, difficulties },
    { startGold: 30, sellTime: 1, firstWaveDelay: 60, waveDelay: 30, difficulties: { easy: 40, normal: 20, hard: 10, perfection: 1 } });
});

test('the 3-player spawn counts are the ones in ADAPTATIONS.md', () => {
  assert.equal(data.map.seats.length, 3);
  const perLane = (rules) => data.waves.map((w) => creepsPerLane(scaleWave(w, rules)));
  const pattern = (ground, air, boss) => Array.from({ length: 25 }, (_, i) => ({ 5: air, 15: air, 25: air, 10: boss, 20: boss })[i + 1] ?? ground);
  assert.deepEqual(perLane(data.rules), pattern(14, 10, 1));
  assert.deepEqual(perLane({ defendersPerLane: 1 }), pattern(40, 30, 2));
  const [ten, twenty] = [10, 20].map((n) => scaleWave(data.waves[n - 1], data.rules));
  assert.deepEqual([ten.hp, ten.bounty, twenty.hp, twenty.bounty], [10000, [33, 33], 20000, [67, 67]]);
});

test('upgrading costs the same as selling and rebuilding', () => {
  for (const { towers } of Object.values(data.elements)) {
    for (const t of towers) {
      const next = nextTower(towers, t.id);
      if (next) assert.equal(upgradeCost(t, next), next.gold - t.sell);
    }
    assert.equal(nextTower(towers, towers.at(-1).id), null);
  }
});
