import { footprintAt, canPlace, towerCenter, inBounds } from '/shared/grid.js';
import { C } from '/shared/protocol.js';
import { nextTower, upgradeCost } from '/shared/upgrades.js';
import { el } from './dom.js';
import { Radial, ICON, layoutArc } from './radial.js';
import { paintIcon } from '../renderer.js';
import { sprite } from '../sprites/index.js';
import { toX, toY, TILE, ROW } from '../projection.js';

const PENDING_MS = 2500;
const REJECT_MS = 700;
const BODY_REACH = 40;
const MIN_GLIDE = 24;
const EFFECT_TEXT = {
  slow: () => 'Slows',
  immobilize: () => 'Immobilises',
  'bonus-damage': (e) => `+${e.damage} damage on targets with ${e.minHp}+ health`,
};
const range = ([a, b]) => (a === b ? `${a}` : `${a} to ${b}`);
const round = (v) => +v.toFixed(1);

/** Owns the current selection (empty spot or tower), its radial menu and the info card. */
export class BuildMenu {
  constructor(host, { data, world, camera, send, toast }) {
    Object.assign(this, { data, world, camera, send, toast });
    this.view = { spot: null, towerId: null, range: 0, pending: [] };
    this.radial = new Radial(host);
    this.body = el('div');
    this.card = el('section.card', { hidden: true }, this.body, el('button.close', { onclick: () => this.close(), 'aria-label': 'Close' }, '×'));
    host.append(this.card);
  }

  get anchor() {
    const tower = this.world.towers.get(this.view.towerId);
    const cell = tower ?? this.view.spot;
    if (!cell || !this.active) return null;
    const c = towerCenter(cell);
    return this.camera.toScreen(c.x, c.y);
  }

  get compact() { return this.camera.width > this.camera.height && this.camera.height <= 540; }

  bounds() {
    const { width, height } = this.camera;
    const inset = (side) => this.insetOf(side);
    const b = { left: 6 + inset('left'), right: width - 6 - inset('right'), top: (this.compact ? 56 : 62) + inset('top'), bottom: height - 6 - inset('bottom') };
    if (this.card.hidden) return b;
    if (!this.compact) b.bottom = height - this.card.offsetHeight - 12 - inset('bottom');
    else if (this.card.classList.contains('right')) b.right = width - 316 - inset('right');
    else b.left = 316 + inset('left');
    return b;
  }

  insetOf(side) {
    this.probe ??= el('div', { style: 'position:absolute;visibility:hidden;padding:var(--top) var(--right) var(--bottom) var(--left)' });
    if (!this.probe.isConnected) document.body.append(this.probe);
    return parseFloat(getComputedStyle(this.probe)[`padding${side[0].toUpperCase()}${side.slice(1)}`]) || 0;
  }

  tap(sx, sy) {
    const tower = this.towerAt(sx, sy);
    if (tower) { if (tower.id === this.view.towerId) this.close(); else this.openTower(tower); return; }
    const p = this.camera.toCell(sx, sy);
    const spot = this.snap(p.x, p.y);
    const again = this.view.spot && Math.abs(this.view.spot.x + 1 - p.x) <= 1 && Math.abs(this.view.spot.y + 1 - p.y) <= 1;
    this.close();
    if (!spot || again) return;
    if (spot.valid) this.openSpot(spot);
    else { this.view.spot = spot; this.rejectUntil = performance.now() + REJECT_MS; }
  }

  /** Front-most tower under the finger. A body reaches only a little past its pad, or it would block the spot north of it. */
  towerAt(sx, sy) {
    const w = this.camera.toWorld(sx, sy);
    let best = null;
    for (const t of this.world.towers.values()) {
      const c = towerCenter(t);
      const dx = Math.abs(w.x - toX(c.x));
      const dy = w.y - toY(c.y);
      const onBase = dx <= TILE && Math.abs(dy) <= ROW;
      const onBody = dx < 13 && dy < 0 && dy > -Math.min(BODY_REACH, sprite('tower', t.type).height);
      if ((onBase || onBody) && (!best || c.y > best.depth)) best = { tower: t, depth: c.y };
    }
    return best?.tower;
  }

  /** Nearest valid footprint that still contains the tapped point, else the nearest one. */
  snap(gx, gy) {
    const { map } = this.data;
    const cx = Math.floor(gx); const cy = Math.floor(gy);
    if (!inBounds(map, cx, cy) || map.rows[cy][cx] === '#') return null;
    const towers = [...this.world.towers.values()];
    const options = [[cx, cy], [cx - 1, cy], [cx, cy - 1], [cx - 1, cy - 1]]
      .filter(([x, y]) => canPlace(map, towers, x, y))
      .map(([x, y]) => ({ x, y, valid: true, d: Math.hypot(x + 1 - gx, y + 1 - gy) }))
      .sort((a, b) => a.d - b.d);
    return options[0] ?? { ...footprintAt(gx, gy), valid: false };
  }

  myElement() {
    const id = this.world.players.find((p) => p.seat === this.world.seat)?.element;
    return this.data.elements.find((e) => e.id === id);
  }

  myColor() { return this.data.map.seats[this.world.seat].color; }

  icon(type) {
    const canvas = document.createElement('canvas');
    paintIcon(canvas, type, this.myColor(), ICON - 6, Math.min(2, devicePixelRatio || 1));
    return canvas;
  }

  openSpot(spot) {
    const element = this.myElement();
    if (!element) return;
    this.active = 'spot';
    this.view.spot = spot;
    this.towers = element.towers;
    this.picked = -1;
    this.setCard(el('h3', {}, element.name), el('p', {}, 'Tap a tower to see its range and stats. Tap it again to build.'));
    this.present(this.towers.map((t) => ({ icon: this.icon(t.id), label: t.name, note: `${t.gold}`, onpick: (i) => this.pickTower(i) })));
  }

  pickTower(i) {
    const tower = this.towers[i];
    if (this.picked !== i) {
      this.picked = i;
      this.view.range = tower.attack.range;
      this.describe(tower, `${tower.gold} gold, builds in ${tower.buildTime}s`);
      this.reflow();
      return;
    }
    const { spot } = this.view;
    if (!spot.valid) return;
    if (this.world.myGold < tower.gold) { this.toast(`You need ${tower.gold - this.world.myGold} more gold`); return; }
    if (!this.send(C.BUILD, { tower: tower.id, x: spot.x, y: spot.y })) { this.toast('Not connected'); return; }
    this.view.pending.push({ x: spot.x, y: spot.y, until: performance.now() + PENDING_MS });
    this.close();
  }

  openTower(tower) {
    this.close();
    this.active = 'tower';
    this.view.towerId = tower.id;
    this.view.range = tower.def?.attack.range ?? 0;
    const mine = tower.seat === this.world.seat;
    const owner = this.world.players.find((p) => p.seat === tower.seat);
    if (tower.def) this.describe(tower.def, mine ? 'yours' : `built by ${owner?.name ?? this.data.map.seats[tower.seat].name}`);
    this.confirm = null;
    if (mine) {
      const next = nextTower(this.myElement().towers, tower.type);
      this.upgrade = next && { def: next, cost: upgradeCost(tower.def, next) };
      this.present([
        { icon: el('span', {}, '$'), label: 'Sell', note: `+${tower.def?.sell ?? 0}`, onpick: () => this.sell(tower) },
        { icon: next ? this.icon(next.id) : el('span', {}, '↑'), label: 'Upgrade', note: next ? `${this.upgrade.cost}` : 'max', onpick: () => this.pickUpgrade(tower) },
      ]);
    } else this.keepClear();
  }

  sell(tower) {
    if (this.world.towers.get(tower.id)?.status === 'selling') return;
    if (this.confirm !== 'sell') { this.confirm = 'sell'; return; }
    if (!this.send(C.SELL, { id: tower.id })) { this.toast('Not connected'); return; }
    this.close();
  }

  pickUpgrade({ id }) {
    if (!this.upgrade) { this.toast('This tower is fully upgraded', 'info'); return; }
    const { def, cost } = this.upgrade;
    if (this.confirm !== 'upgrade') {
      this.confirm = 'upgrade';
      this.view.range = def.attack.range;
      this.describe(def, `upgrade, ${cost} gold, ${def.buildTime}s`);
      this.radial.place(this.keepClear(2), this.bounds());
      return;
    }
    if (this.world.towers.get(id)?.status !== 'ready') { this.toast('That tower is not finished yet'); return; }
    if (this.world.myGold < cost) { this.toast(`You need ${cost - this.world.myGold} more gold`); return; }
    if (!this.send(C.UPGRADE, { id })) { this.toast('Not connected'); return; }
    this.close();
  }

  describe(def, note) {
    const a = def.attack;
    const pair = (label, value) => el('div', {}, el('span', {}, `${label} `), value);
    const targets = a.hitsAir && a.hitsGround ? 'air and ground' : a.hitsAir ? 'air only' : 'ground only';
    const extras = def.effects.map((e) => EFFECT_TEXT[e.kind]?.(e) ?? e.kind);
    const splash = a.splash && (a.splash.quarterFactor ? a.splash.quarter : a.splash.halfFactor ? a.splash.half : a.splash.full);
    if (splash >= 0.2) extras.unshift(`Splash ${round(splash)}`);
    this.setCard(
      el('h3', {}, def.name, el('small', {}, note)),
      el('div.stats', {}, pair('Damage', range(a.damage)), pair('Every', `${round(a.cooldown)}s`), pair('Range', round(a.range))),
      el('p', {}, [`Hits ${targets}`, ...extras].join('. ')),
    );
  }

  setCard(...nodes) {
    const x = this.anchor?.x ?? 0;
    this.card.classList.toggle('right', x < this.camera.width / 2);
    this.body.replaceChildren(...nodes);
    this.card.hidden = false;
  }

  /** Moves the map just enough that the spot is not under the card and an arc of count items fits around it. */
  keepClear(count = 0) {
    const a = this.anchor; const b = this.bounds();
    let dy = Math.min(0, b.bottom - 44 - a.y);
    let dx = this.compact ? Math.max(0, b.left + 44 - a.x) + Math.min(0, b.right - 44 - a.x) : 0;
    if (count) {
      const arc = layoutArc(count, { x: a.x + dx, y: a.y + dy }, b);
      if (Math.abs(arc.dx) > MIN_GLIDE) dx += arc.dx;
      if (Math.abs(arc.dy) > MIN_GLIDE) dy += arc.dy;
    }
    if (dx || dy) this.camera.glideBy(-dx, -dy);
    return { x: a.x + dx, y: a.y + dy };
  }

  present(items) { this.radial.show(items, this.keepClear(items.length), this.bounds()); this.radial.move(this.anchor); }

  reflow() { if (this.radial.open) this.radial.place(this.keepClear(this.towers.length), this.bounds()); }

  settle() { if (this.radial.open && this.anchor) this.radial.place(this.anchor, this.bounds()); }

  close() {
    this.active = null;
    this.radial.hide();
    this.card.hidden = true;
    Object.assign(this.view, { spot: null, towerId: null, range: 0 });
  }

  built(tower) { this.view.pending = this.view.pending.filter((p) => p.x !== tower.x || p.y !== tower.y); }

  refused() { this.view.pending.shift(); }

  update() {
    const { view, world } = this;
    const now = performance.now();
    if (view.pending.length) view.pending = view.pending.filter((p) => p.until > now);
    if (!this.active) {
      if (view.spot && now > this.rejectUntil) view.spot = null;
      return;
    }
    const a = this.anchor;
    const m = 30;
    if (!a || a.x < -m || a.y < -m || a.x > this.camera.width + m || a.y > this.camera.height + m) { this.close(); return; }
    this.radial.move(a);
    if (this.active === 'tower' && this.radial.open) {
      const ready = world.towers.get(view.towerId).status === 'ready';
      const missing = this.upgrade ? this.upgrade.cost - world.myGold : 0;
      const selling = this.confirm === 'sell';
      const upgrading = this.confirm === 'upgrade';
      this.radial.update(0, { picked: selling });
      this.radial.rename(0, selling ? 'Tap to confirm' : 'Sell');
      this.radial.update(1, { dimmed: !this.upgrade || !ready || missing > 0, picked: upgrading });
      this.radial.rename(1, !this.upgrade ? 'Fully upgraded' : !upgrading ? this.upgrade.def.name
        : !ready ? 'Not finished' : missing > 0 ? `Need ${missing} more` : 'Tap to upgrade');
    }
    if (this.active === 'spot') {
      view.spot.valid = canPlace(this.data.map, world.towers.values(), view.spot.x, view.spot.y);
      this.towers.forEach((t, i) => {
        const missing = t.gold - world.myGold;
        const picked = this.picked === i;
        this.radial.update(i, { dimmed: !view.spot.valid || missing > 0, picked });
        this.radial.rename(i, !picked ? t.name : missing > 0 ? `Need ${missing} more` : 'Tap to build');
      });
    }
  }
}
