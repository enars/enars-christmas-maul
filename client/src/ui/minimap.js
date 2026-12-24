import { toX, toY, cellOf, TILE, ROW } from '../projection.js';
import { el } from './dom.js';

const VIEW = { x: toX(12), y: toY(14), w: 168 * TILE, h: 172 * ROW };
const WIDTH = 104;
const HEIGHT = Math.round(WIDTH * VIEW.h / VIEW.w);
const INTERVAL = 0.15;

export class Minimap {
  constructor(host, { terrain, camera, seatColor, jump }) {
    Object.assign(this, { terrain, camera, seatColor });
    const dpr = Math.min(2, devicePixelRatio || 1);
    this.dpr = dpr;
    this.canvas = el('canvas.minimap', { width: WIDTH * dpr, height: HEIGHT * dpr, style: `width:${WIDTH}px;height:${HEIGHT}px` });
    this.g = this.canvas.getContext('2d');
    this.k = WIDTH / VIEW.w;
    this.last = -1;
    const go = (e) => {
      const r = this.canvas.getBoundingClientRect();
      const c = cellOf((e.clientX - r.left) / this.k + VIEW.x, (e.clientY - r.top) / this.k + VIEW.y);
      jump(c.x, c.y);
    };
    this.canvas.addEventListener('pointerdown', (e) => { this.canvas.setPointerCapture(e.pointerId); go(e); });
    this.canvas.addEventListener('pointermove', (e) => { if (this.canvas.hasPointerCapture(e.pointerId)) go(e); });
    host.append(this.canvas);
  }

  draw(world, t) {
    if (t - this.last < INTERVAL) return;
    this.last = t;
    const { g, k, camera, terrain: { overview, bounds } } = this;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const q = overview.width / bounds.w;
    g.drawImage(overview, (VIEW.x - bounds.x) * q, (VIEW.y - bounds.y) * q, VIEW.w * q, VIEW.h * q, 0, 0, WIDTH, HEIGHT);
    const spot = (x, y, color, size) => {
      g.fillStyle = color;
      g.fillRect((toX(x) - VIEW.x) * k - size / 2, (toY(y) - VIEW.y) * k - size / 2, size, size);
    };
    for (const tower of world.towers.values()) spot(tower.x + 1, tower.y + 1, this.seatColor(tower.seat), 2.4);
    for (const c of world.creeps.values()) spot(c.x, c.y, c.wave?.boss ? '#ff8a1f' : '#ff2d20', c.wave?.boss ? 6 : 2);
    g.strokeStyle = '#ffffff'; g.lineWidth = 1.4;
    const w = camera.width / camera.zoom * k; const h = camera.height / camera.zoom * k;
    g.strokeRect((camera.x - VIEW.x) * k - w / 2, (camera.y - VIEW.y) * k - h / 2, w, h);
  }
}
