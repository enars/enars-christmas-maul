import { isWalkable, isBuildable } from '/shared/grid.js';
import { TILE, ROW } from './projection.js';

export const VOID_COLOR = '#141a29';
const CHUNK = 512;
const LEVELS = [0.5, 1, 2, 3];
const OVERVIEW_SCALE = 0.25;
const WALL = 14;
const WALL_LOW = 7;
const BUDGET_MS = 7;
const GRID_MIN_SCALE = 0.5;

const TOP = ['#46546f', '#3a465f', '#2c364c', '#20283b', VOID_COLOR];
const FACE = ['#28314a', '#222a40', '#1c2337', '#181e2f', VOID_COLOR];

const hash = (x, y) => {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
const rgb = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;
const ramp = (a, b) => Array.from({ length: 6 }, (_, i) => rgb(mix(a, b, i / 5)));
const SNOW = ramp([196, 214, 231], [214, 228, 241]);
const ICE = ramp([128, 168, 200], [146, 184, 212]);
const SNOW_FAR = ramp([82, 101, 128], [90, 110, 137]);
const ICE_FAR = ramp([56, 74, 101], [62, 81, 109]);

function analyse(map) {
  const { width: w, height: h } = map;
  const reach = new Uint8Array(w * h);
  const stack = map.seats.flatMap((s) => s.spawns.map((p) => [Math.floor(p.center[0]), Math.floor(p.center[1])]));
  while (stack.length) {
    const [x, y] = stack.pop();
    if (!isWalkable(map, x, y) || reach[y * w + x]) continue;
    reach[y * w + x] = 1;
    stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
  const depth = new Uint8Array(w * h).fill(4);
  const height = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (isWalkable(map, x, y)) { depth[i] = 0; continue; }
      for (let r = 1; r < 5 && depth[i] === 4; r++) {
        for (let k = -r; k <= r; k++) {
          if (isWalkable(map, x + k, y - r) || isWalkable(map, x + k, y + r)
            || isWalkable(map, x - r, y + k) || isWalkable(map, x + r, y + k)) { depth[i] = r - 1; break; }
        }
      }
      height[i] = isWalkable(map, x, y - 1) ? WALL_LOW : WALL;
    }
  }
  return { reach, depth, height };
}

export class Terrain {
  constructor(map) {
    this.map = map;
    this.info = analyse(map);
    this.tiles = new Map();
    this.frame = 0;
    this.bounds = { x: 0, y: -WALL, w: map.width * TILE, h: map.height * ROW + WALL };
    this.overview = document.createElement('canvas');
    this.overview.width = this.bounds.w * OVERVIEW_SCALE;
    this.overview.height = this.bounds.h * OVERVIEW_SCALE;
    this.paint(this.overview, this.bounds.x, this.bounds.y, OVERVIEW_SCALE);
  }

  paint(canvas, wx, wy, scale) {
    const g = canvas.getContext('2d', { alpha: false });
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = VOID_COLOR;
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.setTransform(scale, 0, 0, scale, -wx * scale, -wy * scale);
    const w = canvas.width / scale;
    const h = canvas.height / scale;
    const x0 = Math.max(0, Math.floor(wx / TILE)); const x1 = Math.min(this.map.width - 1, Math.floor((wx + w) / TILE));
    const y0 = Math.max(0, Math.floor(wy / ROW) - 1); const y1 = Math.min(this.map.height - 1, Math.floor((wy + h + WALL) / ROW));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.paintCell(g, x, y, scale);
  }

  paintCell(g, x, y, scale) {
    const { map, info } = this;
    const i = y * map.width + x;
    const sx = x * TILE;
    const sy = y * ROW;
    const bleed = 0.6 / scale;
    const n = hash(x, y);
    const drift = 0.55 * hash(x >> 1, y >> 1) + 0.45 * n;
    const fill = (color, left, top, w, h) => { g.fillStyle = color; g.fillRect(left, top, w, h); };
    const walled = (dx, dy) => !isWalkable(map, x + dx, y + dy);

    const height = info.height[i];
    if (!height) {
      const build = isBuildable(map, x, y);
      const near = info.reach[i];
      const colors = near ? (build ? SNOW : ICE) : (build ? SNOW_FAR : ICE_FAR);
      fill(colors[Math.floor((n * 0.45 + hash(x >> 2, y >> 2) * 0.55) * 6)], sx, sy, TILE + bleed, ROW + bleed);
      if (scale >= GRID_MIN_SCALE) {
        if (build) {
          const grid = near ? 'rgba(52,84,124,0.22)' : 'rgba(180,205,235,0.10)';
          fill(grid, sx, sy, TILE, 1);
          fill(grid, sx, sy, 1, ROW);
        } else if (near && n > 0.88) {
          g.strokeStyle = 'rgba(232,246,255,0.5)';
          g.lineWidth = 1.1;
          g.beginPath();
          g.moveTo(sx + 4, sy + 16); g.lineTo(sx + 13, sy + 11); g.lineTo(sx + 18, sy + 16); g.lineTo(sx + 27, sy + 12);
          g.stroke();
        }
      }
      if (walled(0, -1)) fill('rgba(24,38,66,0.26)', sx, sy, TILE + bleed, 7);
      if (walled(-1, 0)) fill('rgba(24,38,66,0.24)', sx, sy, 9, ROW + bleed);
      if (walled(1, 0)) fill('rgba(24,38,66,0.12)', sx + TILE - 4, sy, 4, ROW + bleed);
      return;
    }

    const shade = info.depth[i];
    if (shade === 4) return;
    const top = sy - height;
    const south = y + 1 < map.height ? info.height[i + map.width] : 0;
    if (south < height) fill(FACE[shade], sx, top + ROW - bleed, TILE + bleed, height - south + bleed * 2);
    fill(TOP[shade], sx, top, TILE + bleed, ROW + bleed);
    if (shade > 1) return;
    fill(`rgba(206,223,241,${((shade ? 0.02 : 0.06) + drift * (shade ? 0.12 : 0.2)).toFixed(3)})`, sx, top, TILE + bleed, ROW + bleed);
    const ridge = 'rgba(226,238,250,0.62)';
    if (!walled(-1, 0)) fill(ridge, sx, top, 3.5, ROW + bleed);
    if (!walled(1, 0)) fill('rgba(26,34,54,0.55)', sx + TILE - 3.5, top, 3.5 + bleed, ROW + bleed);
    if (!walled(0, 1)) fill(ridge, sx, top + ROW - 4, TILE + bleed, 4);
    if (!walled(0, -1)) fill('rgba(226,238,250,0.35)', sx, top, TILE + bleed, 2.5);
  }

  tile(level, tx, ty, deadline) {
    const key = `${level}/${tx}/${ty}`;
    let tile = this.tiles.get(key);
    if (!tile) {
      if (performance.now() > deadline) return null;
      tile = { canvas: this.recycle() };
      const size = CHUNK / LEVELS[level];
      this.paint(tile.canvas, tx * size, ty * size, LEVELS[level]);
    } else this.tiles.delete(key);
    tile.frame = this.frame;
    this.tiles.set(key, tile);
    return tile.canvas;
  }

  recycle() {
    const limit = this.limit ?? 48;
    if (this.tiles.size >= limit) {
      const [key, oldest] = this.tiles.entries().next().value;
      if (oldest.frame < this.frame) {
        this.tiles.delete(key);
        return oldest.canvas;
      }
    }
    const canvas = document.createElement('canvas');
    canvas.width = CHUNK; canvas.height = CHUNK;
    return canvas;
  }

  draw(g, cam) {
    this.frame++;
    const s = cam.zoom * cam.dpr;
    const ox = cam.width * cam.dpr / 2 - cam.x * s;
    const oy = cam.height * cam.dpr / 2 - cam.y * s;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = VOID_COLOR;
    g.fillRect(0, 0, g.canvas.width, g.canvas.height);
    const b = this.bounds;
    const overview = () => g.drawImage(this.overview, ox + b.x * s, oy + b.y * s, b.w * s, b.h * s);
    if (s <= OVERVIEW_SCALE * 1.2) { overview(); return; }

    let level = LEVELS.findIndex((l) => l >= s * 0.8);
    if (level < 0) level = LEVELS.length - 1;
    const size = CHUNK / LEVELS[level];
    const x0 = Math.floor(-ox / s / size); const x1 = Math.floor((g.canvas.width - ox) / s / size);
    const y0 = Math.floor(-oy / s / size); const y1 = Math.floor((g.canvas.height - oy) / s / size);
    this.limit = Math.max(40, Math.ceil((x1 - x0 + 1) * (y1 - y0 + 1) * 1.5));
    const deadline = performance.now() + BUDGET_MS;
    const ready = [];
    let missing = false;
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const canvas = this.tile(level, tx, ty, deadline);
        if (canvas) ready.push([canvas, tx, ty]); else missing = true;
      }
    }
    if (missing) overview();
    for (const [canvas, tx, ty] of ready) {
      const l = Math.round(ox + tx * size * s); const r = Math.round(ox + (tx + 1) * size * s);
      const t = Math.round(oy + ty * size * s); const bt = Math.round(oy + (ty + 1) * size * s);
      g.drawImage(canvas, l, t, r - l, bt - t);
    }
  }
}
