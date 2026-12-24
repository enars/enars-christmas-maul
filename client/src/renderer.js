import { towerCenter, footprintCells, isBuildable } from '/shared/grid.js';
import { toX, toY, traceRect, traceCircle, ROW } from './projection.js';
import { sprite } from './sprites/index.js';
import { cached, stamp, dot } from './sprites/toolkit.js';
import { drawSpawn, drawCheckpoint, drawExit, banner, ship } from './sprites/props.js';

const TOWER_BOX = { w: 76, h: 124, ox: 38, oy: 92 };
const PAD_FOOT = ROW + 3;
const RECOIL = 0.28;
const DETAIL_ZOOM = 0.3;
const DOT_ZOOM = 0.17;
const SHIP_AT = { x: 92.2, y: 178 };
const BAR = { w: 28, h: 5 };
const BOSS_BAR = { w: 104, h: 9 };
const NEUTRAL = '#aab4c6';

export function towerBase(type, color, scale) {
  const look = sprite('tower', type);
  return cached(`tower/${type}/${color}`, scale, TOWER_BOX, (g) => look.base(g, color));
}

/** Draws a tower icon fitted into a size x size (CSS px) canvas. */
export function paintIcon(canvas, type, color, size, dpr) {
  const look = sprite('tower', type);
  canvas.width = size * dpr; canvas.height = size * dpr;
  const g = canvas.getContext('2d');
  const k = Math.min(size / 68, size / (look.height + PAD_FOOT + 4));
  g.setTransform(k * dpr, 0, 0, k * dpr, size * dpr / 2, size * dpr - (PAD_FOOT + 1) * k * dpr);
  g.lineJoin = 'round'; g.lineCap = 'round';
  look.base(g, color);
  look.live?.(g, { t: 1, aim: -0.5, recoil: 0 });
}

export class Renderer {
  constructor(canvas, data, terrain, camera) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d', { alpha: false });
    this.data = data; this.terrain = terrain; this.camera = camera;
    this.items = [];
    this.seatColor = (seat) => data.map.seats[seat]?.color ?? NEUTRAL;
  }

  resize(width, height, dpr) {
    this.camera.resize(width, height, dpr);
    this.canvas.width = Math.round(width * this.camera.dpr);
    this.canvas.height = Math.round(height * this.camera.dpr);
  }

  visible(wx, wy, pad) {
    const c = this.camera;
    return Math.abs(wx - c.x) < c.width / 2 / c.zoom + pad && Math.abs(wy - c.y) < c.height / 2 / c.zoom + pad;
  }

  draw(world, view, t) {
    const { g, camera } = this;
    this.terrain.draw(g, camera);
    const s = camera.zoom * camera.dpr;
    this.scale = s;
    g.setTransform(s, 0, 0, s, this.canvas.width / 2 - camera.x * s, this.canvas.height / 2 - camera.y * s);
    g.lineJoin = 'round'; g.lineCap = 'round';
    this.drawGround(world, view, t);

    const items = this.items;
    items.length = 0;
    const push = (depth, draw, arg) => items.push({ depth, draw, arg });
    for (const tower of world.towers.values()) {
      const c = towerCenter(tower);
      if (this.visible(toX(c.x), toY(c.y), 110)) push(c.y, this.drawTower, tower);
    }
    for (const creep of world.creeps.values()) {
      if (creep.visible && this.visible(toX(creep.x), toY(creep.y), creep.wave?.boss ? 170 : 90)) push(creep.y + (creep.z ? 3 : 0), this.drawCreep, creep);
    }
    for (const p of world.projectiles) push(p.y + 1.5, this.drawProjectile, p);
    for (const c of this.checkpoints ??= this.uniqueCheckpoints()) push(c.target[1], this.drawBanner, c);
    push(SHIP_AT.y, this.drawShip, SHIP_AT);
    items.sort((a, b) => a.depth - b.depth);
    for (const item of items) item.draw.call(this, item.arg, world, t);

    if (camera.zoom > DETAIL_ZOOM) {
      for (const e of world.effects) {
        const x = toX(e.x); const y = toY(e.y, e.z);
        if (e.kind !== 'gold' && this.visible(x, y, 80)) sprite('effect', e.kind)(g, { k: this.progress(e, world), x, y, e });
      }
    }
    if (camera.zoom > DOT_ZOOM) for (const c of world.creeps.values()) if (c.visible) this.drawHealth(c);
    for (const e of world.effects) {
      if (e.kind === 'gold') sprite('effect', 'gold')(g, { k: this.progress(e, world), x: toX(e.x), y: toY(e.y, e.z), e });
    }
  }

  progress(e, world) { return Math.max(0, Math.min(1, (world.time - e.at) / e.duration)); }

  uniqueCheckpoints() {
    const seen = new Map();
    for (const c of Object.values(this.data.map.checkpoints)) if (c.id !== 'load') seen.set(c.target.join(), c);
    return [...seen.values()];
  }

  drawGround(world, view, t) {
    const { g } = this;
    const { map } = this.data;
    const seated = new Set(world.players.map((p) => p.seat));
    map.seats.forEach((seat, i) => {
      for (const spawn of seat.spawns) drawSpawn(g, spawn, seat.color, seated.has(i), t);
    });
    for (const c of this.uniqueCheckpoints()) drawCheckpoint(g, c, t);
    drawExit(g, map.checkpoints.load, t);

    for (const ghost of view.pending) this.drawFootprint(ghost.x, ghost.y, true, t, map, world);
    if (view.spot) this.drawFootprint(view.spot.x, view.spot.y, view.spot.valid, t, map, world);
    const selected = world.towers.get(view.towerId);
    const centre = selected ? towerCenter(selected) : view.spot && towerCenter(view.spot);
    if (selected) {
      traceRect(g, selected.x - 0.1, selected.y - 0.1, 2.2, 2.2);
      g.strokeStyle = '#ffffff'; g.lineWidth = 2.5; g.stroke();
    }
    if (centre && view.range) {
      traceCircle(g, centre.x, centre.y, view.range);
      g.fillStyle = 'rgba(70,150,255,0.13)'; g.fill();
      g.strokeStyle = 'rgba(22,92,200,0.85)'; g.lineWidth = 2 / Math.min(1, this.camera.zoom);
      g.setLineDash([9, 6]); g.lineDashOffset = -t * 14; g.stroke(); g.setLineDash([]);
    }
  }

  drawFootprint(x, y, valid, t, map, world) {
    const { g } = this;
    for (const [cx, cy] of footprintCells(x, y)) {
      const free = valid || (isBuildable(map, cx, cy) && isFree(world, cx, cy));
      traceRect(g, cx + 0.05, cy + 0.05, 0.9, 0.9);
      g.fillStyle = free ? 'rgba(52,200,104,0.55)' : 'rgba(230,60,56,0.6)';
      g.fill();
    }
    traceRect(g, x, y, 2, 2);
    g.strokeStyle = valid ? '#12b354' : '#ff5148';
    g.lineWidth = 2.4 + Math.sin(t * 6) * 0.5;
    g.stroke();
  }

  drawTower(tower, world, t) {
    const { g } = this;
    const c = towerCenter(tower);
    const x = toX(c.x); const y = toY(c.y);
    const look = sprite('tower', tower.type);
    const base = towerBase(tower.type, this.seatColor(tower.seat), this.scale);
    if (tower.status === 'ready') {
      stamp(g, base, x, y);
      if (this.camera.zoom > DETAIL_ZOOM && look.live) {
        const recoil = Math.max(0, 1 - (world.time - tower.firedAt) / RECOIL);
        g.translate(x, y);
        look.live(g, { t: t + tower.id * 0.7, aim: tower.aim, recoil });
        g.translate(-x, -y);
      }
      return;
    }
    const k = tower.status === 'selling' ? 1 - tower.progress : tower.progress;
    traceRect(g, tower.x + 0.08, tower.y + 0.08, 1.84, 1.84);
    g.fillStyle = 'rgba(60,72,96,0.55)'; g.fill();
    g.strokeStyle = this.seatColor(tower.seat); g.lineWidth = 2; g.stroke();
    g.globalAlpha = 0.28;
    stamp(g, base, x, y);
    g.globalAlpha = 1;
    const full = look.height + PAD_FOOT;
    const shown = full * k;
    const top = y + PAD_FOOT - shown;
    g.save();
    g.beginPath(); g.rect(x - 38, top, 76, shown + 2); g.clip();
    stamp(g, base, x, y);
    g.restore();
    const by = y - Math.min(look.height, 34) - 6;
    g.fillStyle = '#141a29'; g.fillRect(x - 25, by, 50, 8);
    g.fillStyle = tower.status === 'selling' ? '#ff9a3c' : '#5ad1ff'; g.fillRect(x - 24, by + 1, 48 * k, 6);
  }

  drawCreep(c, world, t) {
    const { g } = this;
    const x = toX(c.x); const y = toY(c.y, c.z);
    if (this.camera.zoom < DOT_ZOOM) {
      dot(g, c.wave?.boss ? '#ff8a1f' : '#e2352f', x, y, (c.wave?.boss ? 6 : 2.6) / this.camera.zoom);
      return;
    }
    const look = c.sprite;
    const rate = look.tempo ? t * look.tempo + c.id * 0.13 : c.walked * (look.stride ?? 0.62);
    const phase = c.stunned && !look.tempo ? 0 : rate % 1;
    const frame = Math.floor(phase * look.frames) % look.frames;
    const key = `creep/${c.wave?.id}/${frame}${c.facing}${c.flip ? 'l' : 'r'}${c.slowed ? 's' : ''}`;
    const s = cached(key, this.scale, look.box, (q) => {
      q.save();
      if (c.flip) q.scale(-1, 1);
      look.draw(q, { phase: frame / look.frames, facing: c.facing });
      q.restore();
      if (c.slowed) {
        q.globalCompositeOperation = 'source-atop';
        q.fillStyle = 'rgba(70,170,255,0.45)';
        q.fillRect(-look.box.ox, -look.box.oy, look.box.w, look.box.h);
      }
    });
    if (c.z) dot(g, 'rgba(16,26,48,0.32)', x, y + c.z, ...(look.shadow ?? [15, 10]));
    const lunge = c.attacking ? Math.max(0, Math.sin(t * 9 + c.id)) * 3 : 0;
    stamp(g, s, x + c.hx * lunge, y + c.hy * lunge);
  }

  drawHealth(c) {
    const { g } = this;
    const x = toX(c.x); const y = toY(c.y, c.z) - c.sprite.height - 8;
    const { w, h } = c.wave?.boss ? BOSS_BAR : BAR;
    if (!this.visible(x, y, w)) return;
    const k = Math.max(0, Math.min(1, c.hp / c.maxHp));
    g.fillStyle = '#101624'; g.fillRect(x - w / 2 - 1, y - 1, w + 2, h + 2);
    g.fillStyle = k > 0.6 ? '#4fd64a' : k > 0.3 ? '#f5c02e' : '#ef4136';
    g.fillRect(x - w / 2, y, w * k, h);
  }

  drawProjectile(p, world, t) {
    if (this.camera.zoom < DOT_ZOOM) return;
    const { g } = this;
    const x = toX(p.x); const y = toY(p.y, p.z);
    const fromX = toX(p.sx); const fromY = toY(p.sy, p.sz);
    const endX = toX(p.tx); const endY = toY(p.ty, p.tz);
    if (p.linger) {
      p.sprite.draw(g, { fromX, fromY, x: endX, y: endY, k: p.k, t, fade: Math.min(1, (world.time - p.at) / p.linger) });
      return;
    }
    if (!this.visible(x, y, 60)) return;
    const vx = endX - fromX;
    const vy = endY - fromY - (p.sprite.arc ?? 0) * 4 * (1 - 2 * p.k);
    const len = Math.hypot(vx, vy) || 1;
    p.sprite.draw(g, { x, y, fromX, fromY, k: p.k, t, dx: vx / len, dy: vy / len });
  }

  drawBanner(c, world, t) {
    const { g } = this;
    const x = toX(c.target[0]); const y = toY(c.target[1]);
    g.translate(x, y); banner.draw(g, t); g.translate(-x, -y);
  }

  drawShip({ x, y }) {
    const wx = toX(x); const wy = toY(y);
    if (this.visible(wx, wy, 320)) stamp(this.g, cached('ship', Math.min(this.scale, 2), ship.box, ship.draw), wx, wy);
  }
}

const isFree = (world, x, y) => {
  for (const t of world.towers.values()) if (x >= t.x && x < t.x + 2 && y >= t.y && y < t.y + 2) return false;
  return true;
};
