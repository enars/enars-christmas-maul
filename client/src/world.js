import { EV, CREEP_FLAG } from '/shared/protocol.js';
import { towerCenter } from '/shared/grid.js';
import { sprite } from './sprites/index.js';

const DELAY = 0.14;
const MAX_EXTRAPOLATION = 0.12;
const STALE_EVENT = 0.8;
const FLY_HEIGHT = 34;
const TURN_RATE = 8;
const FAN = { ground: 0.6, air: 1.4 };
const GOLDEN_ANGLE = 2.39996;
const CATCH_UP = 4;
const VISUAL = new Set([EV.SHOT, EV.HIT, EV.KILL, EV.LEAK]);

export class World {
  constructor(data, listeners) {
    this.data = data;
    this.listeners = listeners;
    this.reset();
  }

  reset() {
    this.active = false;
    this.seat = 0;
    this.players = [];
    this.state = { phase: 'countdown', wave: 0, timer: null, lives: 0, alive: 0 };
    this.gold = [];
    this.towers = new Map();
    this.creeps = new Map();
    this.projectiles = [];
    this.effects = [];
    this.queue = [];
    this.latest = null;
    this.pace = { speed: 1, fastSpeed: this.data.rules.fastSpeed, need: 1, fast: [], skip: [] };
    this.time = 0;
    this.stateAt = 0;
  }

  init(msg, now) {
    this.reset();
    this.active = true;
    this.seat = msg.seat;
    this.players = msg.players;
    this.state = msg.state;
    this.stateAt = now;
    this.gold = msg.gold ?? [];
    if (msg.pace) this.pace = msg.pace;
    for (const t of msg.towers) this.addTower(t);
  }

  get myGold() { return this.gold[this.seat] ?? this.data.rules.startGold; }

  timer(now) {
    const { timer } = this.state;
    return timer == null ? null : Math.max(0, timer - (now - this.stateAt) * this.pace.speed);
  }

  addTower(t) {
    const old = this.towers.get(t.id);
    this.towers.set(t.id, {
      ...t, def: this.data.towers.get(t.type), progress: t.progress ?? 0, aim: old?.aim ?? -Math.PI / 2, firedAt: -9,
    });
  }

  snap(msg, now) {
    if (!this.active) return;
    const t = msg.tick / this.data.rules.tickRate;
    if (msg.pace) this.pace = msg.pace;
    if (this.latest === null || Math.abs(t - this.time) > 1 * this.pace.speed) this.time = t - DELAY * this.pace.speed;
    this.latest = { t, at: now };

    this.state = msg.state;
    this.stateAt = now;
    if (msg.gold) this.gold = msg.gold;

    for (const [id, type, x, y, hp, flags] of msg.creeps) {
      let c = this.creeps.get(id);
      if (!c) {
        const wave = this.data.wave(type);
        // Creeps of one spawn share a single position, so they are fanned out for display only.
        const reach = Math.sqrt(((id * 0.618) % 1)) * (wave?.boss ? 0 : wave?.air ? FAN.air : FAN.ground);
        const fan = { x: Math.cos(id * GOLDEN_ANGLE) * reach, y: Math.sin(id * GOLDEN_ANGLE) * reach };
        c = {
          id, type, x: x + fan.x, y: y + fan.y, fan, wave, maxHp: wave?.hp ?? hp, z: wave?.air ? FLY_HEIGHT : 0, samples: [],
          walked: (id * 0.37) % 1, hx: 0, hy: 1, facing: 'down', flip: false, sprite: sprite('creep', wave?.id), bornAt: t,
        };
        if (wave?.boss) c.lane = this.laneOf(c, msg.creeps);
        this.creeps.set(id, c);
      }
      c.samples.push({ t, x, y, hp, flags });
      if (c.samples.length > 8) c.samples.shift();
      c.endAt = Infinity;
      c.seen = msg.tick;
    }
    for (const c of this.creeps.values()) if (c.seen !== msg.tick && c.endAt === Infinity) c.endAt = t;

    for (const e of msg.ev ?? []) {
      if (VISUAL.has(e[0])) this.queue.push({ t, e }); else this.apply(e);
    }
  }

  /** Seat whose lane a boss came from: by spawn order while all live, else by where it is; null if that is unclear. */
  laneOf({ id, x, y, wave }, creeps) {
    const seats = this.players.map((p) => p.seat).sort((a, b) => a - b);
    if (creeps.length === seats.length * wave.bossesPerLane) {
      const order = creeps.map((c) => c[0]).sort((a, b) => a - b).indexOf(id);
      return seats[Math.floor(order / wave.bossesPerLane)];
    }
    return seats.find((seat) => { const [x0, , x1, y1] = this.data.map.seats[seat].zone; return x >= x0 && x <= x1 && y <= y1; }) ?? null;
  }

  /** Living bosses, the player's own lane first. */
  get bosses() {
    return [...this.creeps.values()].filter((c) => c.wave?.boss && c.visible)
      .sort((a, b) => (b.lane === this.seat) - (a.lane === this.seat) || a.id - b.id);
  }

  apply([kind, a, b]) {
    if (kind === EV.BUILT || kind === EV.UPGRADED) this.addTower(a);
    else if (kind === EV.READY || kind === EV.SELLING) {
      const t = this.towers.get(a);
      if (t) { t.status = kind; t.progress = kind === EV.READY ? 1 : 0; }
    } else if (kind === EV.REMOVED) {
      const t = this.towers.get(a);
      if (t) {
        const c = towerCenter(t);
        this.effect(b === 'sold' ? 'sold' : 'rubble', c.x, c.y, 0, 0.6);
        if (b === 'sold' && t.seat === this.seat) this.effect('gold', c.x, c.y, 24, 1.1, { amount: t.def?.sell });
        this.towers.delete(a);
      }
    }
    this.listeners.event(kind, a, b);
  }

  effect(kind, x, y, z, duration, extra) {
    this.effects.push({ kind, x, y, z, at: this.time, duration, ...extra });
  }

  show([kind, a, b, c, d, bounty]) {
    if (kind === EV.SHOT) {
      const tower = this.towers.get(a);
      const creep = this.creeps.get(b);
      if (!tower || !creep) return;
      const from = towerCenter(tower);
      const look = sprite('tower', tower.type);
      const shot = sprite('projectile', tower.type);
      tower.aim = Math.atan2(creep.y - from.y, creep.x - from.x);
      tower.firedAt = this.time;
      this.projectiles.push({
        sprite: shot, creep, at: this.time, flight: Math.max(0.05, c ?? 0.3), linger: shot.linger ?? 0,
        sx: from.x, sy: from.y, sz: look.muzzle, x: from.x, y: from.y, z: look.muzzle, tx: creep.x, ty: creep.y, tz: creep.z + creep.sprite.height * 0.4,
      });
    } else if (kind === EV.HIT) {
      const tower = this.data.towers.get(c);
      const wave = this.data.wave(this.state.wave);
      const z = wave?.air ? FLY_HEIGHT : wave?.boss ? sprite('creep', wave.id).height * 0.4 : 6;
      this.effect('impact', a, b, z, 0.32, { element: tower?.element, radius: tower?.attack.splash?.full ?? 0 });
    } else if (kind === EV.KILL) {
      const creep = this.creeps.get(a);
      this.effect('death', creep?.x ?? b, creep?.y ?? c, creep?.z ?? 0, creep?.wave?.boss ? 1 : 0.5, { size: creep?.wave?.boss ? 3.4 : 1 });
      if (d === this.seat) this.effect('gold', creep?.x ?? b, creep?.y ?? c, (creep?.z ?? 0) + (creep?.wave?.boss ? 60 : 20), creep?.wave?.boss ? 1.8 : 0.9, { amount: bounty });
      if (creep) creep.endAt = Math.min(creep.endAt, this.time);
    } else if (kind === EV.LEAK) {
      const creep = this.creeps.get(a);
      if (creep) { this.effect('leak', creep.x, creep.y, 0, 0.9); creep.endAt = this.time; }
      this.listeners.event(EV.LEAK, a);
    }
  }

  update(now, dt) {
    if (!this.active || !this.latest) return;
    const { speed } = this.pace;
    const goal = this.latest.t + Math.min(now - this.latest.at, 0.5) * speed - DELAY * speed;
    const drift = goal - this.time - dt * speed;
    this.time += Math.max(0, dt * speed + drift * Math.min(1, dt * CATCH_UP));
    const T = this.time;

    for (const c of this.creeps.values()) this.moveCreep(c, T, dt);

    let done = 0;
    while (done < this.queue.length && this.queue[done].t <= T) {
      const { t, e } = this.queue[done++];
      if (T - t < STALE_EVENT * speed) this.show(e);
    }
    if (done) this.queue.splice(0, done);

    for (const c of this.creeps.values()) if (T >= c.endAt) { c.gone = true; this.creeps.delete(c.id); }

    for (const t of this.towers.values()) {
      if (t.status === 'building') t.progress = Math.min(0.99, t.progress + dt * speed / (t.def?.buildTime ?? 5));
      else if (t.status === 'selling') t.progress = Math.min(1, t.progress + dt * speed / this.data.rules.sellTime);
    }

    for (const p of this.projectiles) {
      if (!p.creep.gone) { p.tx = p.creep.x; p.ty = p.creep.y; }
      const k = Math.min(1, (T - p.at) / p.flight);
      p.k = k;
      p.x = p.sx + (p.tx - p.sx) * k;
      p.y = p.sy + (p.ty - p.sy) * k;
      p.z = p.sz + (p.tz - p.sz) * k + (p.sprite.arc ?? 0) * 4 * k * (1 - k);
    }
    this.projectiles = this.projectiles.filter((p) => T < p.at + Math.max(p.flight, p.linger));
    this.effects = this.effects.filter((e) => T < e.at + e.duration);
  }

  moveCreep(c, T, dt) {
    const s = c.samples;
    while (s.length > 2 && s[1].t <= T) s.shift();
    const a = s[0];
    const b = s[1] ?? a;
    const span = b.t - a.t;
    const k = span > 0 ? Math.max(0, Math.min((T - a.t) / span, 1 + MAX_EXTRAPOLATION * this.pace.speed / span)) : 0;
    const x = a.x + (b.x - a.x) * k + c.fan.x;
    const y = a.y + (b.y - a.y) * k + c.fan.y;
    const dx = x - c.x;
    const dy = y - c.y;
    const step = Math.hypot(dx, dy);
    if (step > 0.002) {
      c.walked += step;
      const turn = Math.min(1, dt * TURN_RATE);
      c.hx += (dx / step - c.hx) * turn;
      c.hy += (dy / step - c.hy) * turn;
      if (Math.abs(c.hx) > Math.abs(c.hy) * 1.25) { c.facing = 'side'; c.flip = c.hx < 0; }
      else if (Math.abs(c.hy) > Math.abs(c.hx) * 1.25) { c.facing = c.hy < 0 ? 'up' : 'down'; c.flip = false; }
    }
    c.x = x; c.y = y;
    const now = T >= b.t ? b : a;
    c.hp = now.hp;
    c.slowed = (now.flags & (CREEP_FLAG.SLOWED | CREEP_FLAG.STUNNED)) !== 0;
    c.stunned = (now.flags & CREEP_FLAG.STUNNED) !== 0;
    c.attacking = (now.flags & CREEP_FLAG.ATTACKING) !== 0;
    c.visible = T >= c.bornAt;
  }
}
