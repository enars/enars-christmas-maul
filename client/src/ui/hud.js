import { el, setText } from './dom.js';

const stat = (label, cls = '') => {
  const value = el('span', {}, '');
  const caption = el('small', {}, label);
  return { node: el(`div.stat${cls}`, {}, value, caption), value, caption };
};

const TAGS = [
  ['BOSS', 'boss', (w) => w.boss],
  ['AIR', 'air', (w) => w.air],
  ['ARMORED', 'armored', (w) => w.armorType === 'fortified'],
];
const tagNodes = (wave) => TAGS.filter(([, , test]) => test(wave)).map(([label, kind]) => el(`span.tag.${kind}`, {}, label));

/** One line on what makes a wave special, or null. */
function warning(wave, world, data) {
  if (wave.boss) return `One boss per lane with ${wave.hp.toLocaleString('en-US')} health`;
  if (wave.air) return 'Flies straight over towers and walls';
  if (wave.armorType !== 'fortified') return null;
  const element = data.elements.find((e) => e.id === world.players.find((p) => p.seat === world.seat)?.element);
  const factors = (element?.towers ?? []).map((t) => data.rules.damageTable[t.attack.type].fortified);
  if (!factors.length) return 'Resists most towers';
  const best = Math.round(Math.max(...factors) * 100);
  return best < 100 ? `Armor cuts your towers' damage to ${best}%` : 'Resists most towers';
}

export class Hud {
  constructor(host, { data, seatColor }) {
    Object.assign(this, { data, seatColor });
    this.gold = stat('gold', '.gold'); this.lives = stat('lives'); this.wave = stat('wave'); this.clock = stat('');
    this.nextName = el('span'); this.nextTags = el('span.tags'); this.hint = el('small');
    this.next = el('button.next', { type: 'button', onclick: () => { this.hintOpen = !this.hintOpen; } }, el('span', {}, this.nextName, this.nextTags), this.hint);
    this.bossList = el('div.bosses');
    this.bossRows = new Map();
    this.root = el('div.hud', { hidden: true }, el('div.bar', {}, this.gold.node, this.lives.node, this.wave.node, this.clock.node), this.next, this.bossList);
    this.link = el('div.link', { hidden: true, role: 'status' });
    this.toasts = el('div.toasts', { role: 'status' });
    host.append(this.root, this.link, this.toasts);
    this.host = host;
  }

  bump(which) {
    const { node } = this[which];
    node.classList.remove('bump'); void node.offsetWidth; node.classList.add('bump');
  }

  update(world, now) {
    const { state } = world;
    const total = this.data.waves.length;
    if (this.lastLives > state.lives) this.bump('lives');
    this.lastLives = state.lives;
    setText(this.gold.value, world.myGold);
    setText(this.lives.value, state.lives);
    this.lives.node.classList.toggle('low', state.lives <= 5);
    setText(this.wave.value, `${state.wave}/${total}`);
    const timer = world.timer(now);
    setText(this.clock.value, timer === null ? state.alive : `${Math.ceil(timer)}s`);
    setText(this.clock.caption, timer === null ? 'creeps left' : 'next wave');
    this.updateNext(world);
    this.updateBosses(world);
  }

  updateNext(world) {
    const { state } = world;
    const next = this.data.wave(state.wave + 1);
    this.next.hidden = !next;
    if (!next) return;
    if (this.nextWave !== next.wave) {
      this.nextWave = next.wave;
      this.hintOpen = false;
      setText(this.nextName, `Next: ${next.name}`);
      this.nextTags.replaceChildren(...tagNodes(next));
    }
    const hint = warning(next, world, this.data);
    const soon = state.phase === 'countdown';
    this.next.disabled = !hint;
    this.next.classList.toggle('warn', !!hint && soon);
    this.hint.hidden = !hint || (!soon && !this.hintOpen);
    setText(this.hint, hint ?? '');
  }

  updateBosses(world) {
    const { bosses } = world;
    const alive = new Set(bosses.map((c) => c.id));
    for (const [id, row] of this.bossRows) if (!alive.has(id)) { row.node.remove(); this.bossRows.delete(id); }
    bosses.forEach((c) => {
      const row = this.bossRows.get(c.id) ?? this.addBossRow(c, world);
      setText(row.health, `${Math.ceil(c.hp).toLocaleString('en-US')} / ${c.maxHp.toLocaleString('en-US')}`);
      row.fill.style.transform = `scaleX(${Math.max(0, Math.min(1, c.hp / c.maxHp))})`;
    });
  }

  addBossRow(c, world) {
    const mine = c.lane === world.seat;
    const owner = mine ? 'Your lane' : world.players.find((p) => p.seat === c.lane)?.name;
    const health = el('span'); const fill = el('i');
    const node = el(`div.boss-row${mine ? '.mine' : ''}`, {}, el('div.bar-back', {}, fill),
      el('b', {}, el('span.swatch', { style: `background:${this.seatColor(c.lane)}` }), `${owner ? `${owner}, ` : ''}${c.wave.name}`), health);
    const row = { node, health, fill };
    this.bossRows.set(c.id, row);
    if (mine) this.bossList.prepend(node); else this.bossList.append(node);
    return row;
  }

  status(status) {
    this.link.hidden = status === 'online' || status === 'idle';
    setText(this.link, status === 'reconnecting' ? 'Connection lost, reconnecting' : 'Connecting');
  }

  toast(text, kind = '') {
    const node = el(`div.toast${kind && `.${kind}`}`, {}, text);
    node.addEventListener('animationend', () => node.remove());
    this.toasts.append(node);
    while (this.toasts.children.length > 3) this.toasts.firstChild.remove();
  }

  banner(wave, world) {
    this.host.querySelector('.wave-banner')?.remove();
    if (!wave) return;
    const hint = warning(wave, world, this.data);
    const node = el(`div.wave-banner${wave.boss ? '.boss-level' : ''}`, {},
      wave.boss ? el('em', {}, `Wave ${wave.wave}`) : null, el('b', {}, wave.boss ? 'BOSS LEVEL' : `Wave ${wave.wave}`),
      el('span', {}, wave.name, ...tagNodes(wave).filter(() => !wave.boss)), hint && el('small', {}, hint));
    node.addEventListener('animationend', (e) => { if (e.target === node) node.remove(); });
    this.host.append(node);
  }

  result(outcome, world, onAgain) {
    this.host.querySelector('.result')?.remove();
    const won = outcome === 'won';
    this.host.append(el('div.screen.result', {}, el('div.column', {},
      el('h1', {}, won ? 'Victory' : 'Defeat'),
      el('p.lede', {}, won ? `All ${this.data.waves.length} waves cleared with ${world.state.lives} lives left.` : `The creeps took the ship on wave ${world.state.wave}.`),
      el('button.btn.primary', { onclick: onAgain }, 'Play again'))));
  }

  clear() { this.bossRows.clear(); this.bossList.replaceChildren(); this.nextWave = null; for (const n of this.host.querySelectorAll('.result, .wave-banner')) n.remove(); }
}
