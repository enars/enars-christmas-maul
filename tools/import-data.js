// Converts research/data/v13_final/*.json (extracted from the original map) into
// the game's data/ files: WC3 units become grid cells, and names become ids.
// Values the original leaves unknown are filled from ASSUMED and flagged in `assumed`.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const root = new URL('..', import.meta.url);
const read = (p) => JSON.parse(readFileSync(new URL(p, root)));
const write = (p, v) => writeFileSync(new URL(p, root), JSON.stringify(v, null, 1) + '\n');
mkdirSync(new URL('data/elements/', root), { recursive: true });
mkdirSync(new URL('data/maps/', root), { recursive: true });

const SRC = 'research/data/v13_final/';
const CELL = 64;
const HALF = 6144;
const cells = (wc3) => +(wc3 / CELL).toFixed(4);
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const toGrid = ([x, y]) => [cells(x + HALF), cells(HALF - y)];
const toRect = ([x0, y0, x1, y1]) => [...toGrid([x0, y1]), ...toGrid([x1, y0])];

// ---- map
const terrain = read(SRC + 'terrain.json');
const region = (n) => ({ name: n, rect: toRect(terrain.regions[n].rect), center: toGrid(terrain.regions[n].center) });
// target = the point ordered to; trigger = the rect whose entry issues the next order.
const checkpoint = (trigger, order) => ({
  id: slug(trigger),
  target: toGrid(terrain.regions[order].center),
  trigger: toRect(terrain.regions[trigger].rect),
});
const CP = {
  left0: checkpoint('Left_Move_0', 'Left_Move_0_Order'),
  left1: checkpoint('Left_Move_1', 'Left_Move_1_Order'),
  left2: checkpoint('Left_Move_2', 'Left_Move_2'),
  right0: checkpoint('Right_Move_0', 'Right_Move_0_Order'),
  right1: checkpoint('Right_Move_1', 'Right_Move_1_Order'),
  right2: checkpoint('Right_move_2', 'Right_move_2'),
  middle: checkpoint('Middle_Move', 'Middle_Move_Order'),
  exit: checkpoint('Load', 'Load'),
};
CP.right2.id = 'right-move-2';
const color = { Red: '#e23b3b', Blue: '#3f6bff', Teal: '#1ce6b9' };
const seat = (name, spawns) => {
  const p = terrain.players.find((q) => q.color === name);
  return { name, color: color[name], start: toGrid(p.startLocation), zone: toRect(p.zoneRect_xmin_ymin_xmax_ymax), spawns };
};
write('data/maps/wintermaul-v13.json', {
  id: 'wintermaul-v13',
  source: terrain.source,
  width: terrain.grid.width,
  height: terrain.grid.height,
  legend: { '#': 'wall', '.': 'walkable+buildable', '-': 'walkable only' },
  rows: terrain.grid.rows,
  checkpoints: Object.fromEntries(Object.values(CP).map((c) => [c.id, c])),
  routes: {
    left: [CP.left1, CP.left2, CP.exit].map((c) => c.id),
    'middle-left': [CP.middle, CP.left0, CP.left1, CP.left2, CP.exit].map((c) => c.id),
    'middle-right': [CP.middle, CP.right0, CP.right1, CP.right2, CP.exit].map((c) => c.id),
    right: [CP.right1, CP.right2, CP.exit].map((c) => c.id),
  },
  // Adaptation: 3 seats on the original 9-player map, one per top lane.
  seats: [
    seat('Red', [{ ...region('Left_Spawn_2'), route: 'left' }, { ...region('Left_Spawn'), route: 'left' }]),
    seat('Blue', [{ ...region('Middle_Left_Spawn'), route: 'middle-left' }, { ...region('Middle_Right_Spawn'), route: 'middle-right' }]),
    seat('Teal', [{ ...region('Right_Spawn'), route: 'right' }, { ...region('Right_Spawn_2'), route: 'right' }]),
  ],
});

// ---- waves
const waves = read(SRC + 'waves.json').waves;
const PLAYABLE_WAVES = 25;
write('data/waves.json', waves.slice(0, PLAYABLE_WAVES).map((w) => ({
  wave: w.wave, id: slug(w.name), name: w.name, countPerSpawn: w.countPerSpawn,
  hp: w.hp, hpRegen: w.hpRegen, armor: w.armor, armorType: w.armorType,
  speed: cells(w.speed), air: w.air, boss: w.boss,
  bounty: [w.bountyMin, w.bountyMax], clearBonus: w.incomeOnClear,
  inherited: w.inheritedFromStock127a,
})));

// ---- elements
const ENABLED = { 'Forge of Fire': 'fire', 'Tech Center': 'tech', 'Ice Freezer': 'ice' };
const ASSUMED = { 'flame-staff': { cooldown: 1 } };
// Hit points of the base units, for towers whose map data does not set them.
const STOCK_HP = { hgtw: 500, owtw: 500, hctw: 600 };
for (const el of read(SRC + 'builders.json').elements) {
  const id = ENABLED[el.elementBuilding.name];
  if (!id) continue;
  write(`data/elements/${id}.json`, {
    id,
    name: el.elementBuilding.name,
    builder: el.builder.name,
    description: el.elementBuilding.tooltip,
    towers: el.towers.map((t) => {
      const tid = slug(t.name);
      const a = t.attacks[0];
      const assumed = Object.keys(ASSUMED[tid] ?? {});
      const attack = {
        damage: [a.damageMin, a.damageMax],
        cooldown: a.cooldown || ASSUMED[tid]?.cooldown,
        range: cells(a.range), type: a.attackType, projectileSpeed: cells(a.projectileSpeed),
        hitsAir: a.hitsAir, hitsGround: a.hitsGround,
      };
      if (!(t.hp ?? STOCK_HP[t.base])) throw new Error(`no hit points for ${tid}`);
      if (!attack.cooldown) throw new Error(`no cooldown for ${tid}`);
      if (a.splash) attack.splash = {
        full: cells(a.splash.full), half: cells(a.splash.half), quarter: cells(a.splash.quarter),
        halfFactor: a.splash.halfFactor, quarterFactor: a.splash.quarterFactor,
      };
      const effects = [];
      if (t.abilities.includes('Afrb')) effects.push({ kind: 'slow' });
      if (tid === 'water-sprayer') effects.push({ kind: 'immobilize', delay: 0.66 });
      if (tid === 'ion-cannon-center') effects.push({ kind: 'bonus-damage', minHp: 500, damage: 500 });
      return {
        id: tid, name: t.name, description: t.tooltip.trim(), gold: t.gold, sell: t.sellRefund,
        buildTime: t.buildTimeSec, hp: t.hp ?? STOCK_HP[t.base], attack, effects,
        assumed, inherited: t.inheritedFromStock127a,
      };
    }),
  });
}
