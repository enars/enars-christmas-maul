import { footprintCells } from '../grid.js';

const ORTHOGONAL = 70;
const DIAGONAL = 99;
const UNREACHED = 0x7fffffff;
const BUCKETS = 4096;
const MAX_LOOKAHEAD = 48;
const MAX_HIDDEN = 6;
const CORNER_EPSILON = 1e-7;

/** True when a straight segment touches only free cells. Passing exactly through a corner needs both side cells free. */
export function segmentClear(blocked, width, x0, y0, x1, y1) {
  let cx = Math.floor(x0);
  let cy = Math.floor(y0);
  const ex = Math.floor(x1);
  const ey = Math.floor(y1);
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x1 > x0 ? 1 : -1;
  const sy = y1 > y0 ? 1 : -1;
  let tx = cx === ex ? Infinity : (sx > 0 ? cx + 1 - x0 : x0 - cx) / dx;
  let ty = cy === ey ? Infinity : (sy > 0 ? cy + 1 - y0 : y0 - cy) / dy;
  if (blocked[cy * width + cx]) return false;
  while (cx !== ex || cy !== ey) {
    const corner = Math.abs(tx - ty) < CORNER_EPSILON;
    if (corner && (blocked[cy * width + cx + sx] || blocked[(cy + sy) * width + cx])) return false;
    const moveX = corner || tx < ty;
    const moveY = corner || !moveX;
    if (moveX) { cx += sx; tx = cx === ex ? Infinity : tx + 1 / dx; }
    if (moveY) { cy += sy; ty = cy === ey ? Infinity : ty + 1 / dy; }
    if (blocked[cy * width + cx]) return false;
  }
  return true;
}

export function createPathing(map) {
  const { width, height } = map;
  const size = width * height;
  const walls = new Uint8Array(size);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      // The search does no bounds checks, so the outermost ring must be solid.
      const edge = x === 0 || y === 0 || x === width - 1 || y === height - 1;
      walls[y * width + x] = edge || map.rows[y][x] === '#' ? 1 : 0;
    }
  }
  const blocked = walls.slice();
  const occupant = new Int32Array(size);
  const head = new Int32Array(BUCKETS).fill(-1);
  const poolCell = new Int32Array(size * 9);
  const poolCost = new Int32Array(size * 9);
  const poolNext = new Int32Array(size * 9);
  const deltas = [1, -1, width, -width, width + 1, width - 1, -width + 1, -width - 1];
  const real = new Map();
  const ghost = new Map();
  let version = 1;

  const cellAt = (x, y) => Math.floor(y) * width + Math.floor(x);

  function compute(field, checkpoint, solid) {
    const { cost, next } = field;
    cost.fill(UNREACHED);
    next.fill(-1);
    let used = 0;
    let pending = 0;
    let lowest = UNREACHED;
    const push = (cell, c) => {
      const b = c % BUCKETS;
      poolCell[used] = cell;
      poolCost[used] = c;
      poolNext[used] = head[b];
      head[b] = used++;
      pending++;
    };
    // Only cells wholly inside the trigger are goals, so reaching one always fires it.
    const [x0, y0, x1, y1] = checkpoint.trigger;
    const [tx, ty] = checkpoint.target;
    for (let y = Math.ceil(y0); y + 1 <= y1; y++) {
      for (let x = Math.ceil(x0); x + 1 <= x1; x++) {
        const cell = y * width + x;
        if (solid[cell]) continue;
        cost[cell] = Math.round(ORTHOGONAL * Math.hypot(x + 0.5 - tx, y + 0.5 - ty));
        lowest = Math.min(lowest, cost[cell]);
        push(cell, cost[cell]);
      }
    }
    for (let c = lowest; pending > 0; c++) {
      const b = c % BUCKETS;
      let entry = head[b];
      head[b] = -1;
      while (entry !== -1) {
        const cell = poolCell[entry];
        const entryCost = poolCost[entry];
        entry = poolNext[entry];
        pending--;
        if (entryCost !== cost[cell]) continue;
        for (let i = 0; i < 8; i++) {
          const n = cell + deltas[i];
          if (solid[n]) continue;
          const nc = c + (i < 4 ? ORTHOGONAL : DIAGONAL);
          if (nc >= cost[n]) continue;
          if (i >= 4 && (solid[cell + (i < 6 ? width : -width)] || solid[cell + (i % 2 ? -1 : 1)])) continue;
          cost[n] = nc;
          next[n] = cell;
          push(n, nc);
        }
      }
    }
  }

  function lookup(cache, checkpoint, solid, wanted) {
    const key = checkpoint.trigger.join() + checkpoint.target.join();
    let field = cache.get(key);
    if (!field) {
      field = { cost: new Int32Array(size), next: new Int32Array(size), version: 0 };
      cache.set(key, field);
    }
    if (field.version !== wanted) {
      compute(field, checkpoint, solid);
      field.version = wanted;
    }
    return field;
  }
  const fieldTo = (checkpoint) => lookup(real, checkpoint, blocked, version);
  const ghostFieldTo = (checkpoint) => lookup(ghost, checkpoint, walls, 1);

  const stepClear = (from, to) => {
    if (blocked[to]) return false;
    const dx = (to % width) - (from % width);
    const dy = to - from - dx;
    return dx === 0 || dy === 0 || !(blocked[from + dx] || blocked[from + dy]);
  };
  const blockerOf = (from, to) => {
    if (occupant[to]) return occupant[to];
    const dx = (to % width) - (from % width);
    return occupant[from + dx] || occupant[to - dx];
  };

  /**
   * Where a ground creep should walk next: the farthest point along its path it can reach in a straight line.
   * With no open path it follows the path that ignores towers, and `blocker` is set once a tower is directly ahead.
   */
  function steer(x, y, offsetX, offsetY, checkpoint) {
    const start = cellAt(x, y);
    if (blocked[start]) return { x, y, blocker: occupant[start] };
    let field = fieldTo(checkpoint);
    if (field.cost[start] === UNREACHED) field = ghostFieldTo(checkpoint);
    let best = start;
    let cell = start;
    let hidden = 0;
    for (let i = 0; i < MAX_LOOKAHEAD; i++) {
      const to = field.next[cell];
      if (to === -1) break;
      if (!stepClear(cell, to)) {
        if (cell === start) return { x, y, blocker: blockerOf(cell, to) };
        break;
      }
      if (cell === start) best = to;
      cell = to;
      const px = (cell % width) + 0.5 + offsetX;
      const py = Math.floor(cell / width) + 0.5 + offsetY;
      if (segmentClear(blocked, width, x, y, px, py)) {
        best = cell;
        hidden = 0;
      } else if (++hidden > MAX_HIDDEN) break;
    }
    return { x: (best % width) + 0.5 + offsetX, y: Math.floor(best / width) + 0.5 + offsetY, blocker: 0 };
  }

  const setTower = (tower, id) => {
    for (const [cx, cy] of footprintCells(tower.x, tower.y)) {
      const cell = cy * width + cx;
      occupant[cell] = id;
      blocked[cell] = id ? 1 : walls[cell];
    }
    version++;
  };

  return {
    steer,
    addTower: (tower) => setTower(tower, tower.id),
    removeTower: (tower) => setTower(tower, 0),
    isBlocked: (x, y) => blocked[cellAt(x, y)] === 1,
    /** Path length in cells from a point to a checkpoint, Infinity when blocked. */
    distance(x, y, checkpoint) {
      const cost = fieldTo(checkpoint).cost[cellAt(x, y)];
      return cost === UNREACHED ? Infinity : cost / ORTHOGONAL;
    },
    get version() { return version; },
  };
}
