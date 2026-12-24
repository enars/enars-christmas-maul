// Grid rules used by both the server (authority) and the client (placement preview).
// One cell is 64 WC3 units. x grows east, y grows south. A tower's (x, y) is its north-west cell.

export const FOOTPRINT = 2;

export const inBounds = (map, x, y) => x >= 0 && y >= 0 && x < map.width && y < map.height;
export const isWalkable = (map, x, y) => inBounds(map, x, y) && map.rows[y][x] !== '#';
export const isBuildable = (map, x, y) => inBounds(map, x, y) && map.rows[y][x] === '.';

export const footprintCells = (x, y) => [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]];

/** North-west cell of the 2x2 footprint whose centre is nearest to a continuous grid point. */
export const footprintAt = (gx, gy) => ({ x: Math.round(gx) - 1, y: Math.round(gy) - 1 });

export const towerCenter = (t) => ({ x: t.x + FOOTPRINT / 2, y: t.y + FOOTPRINT / 2 });

const overlaps = (a, b) => Math.abs(a.x - b.x) < FOOTPRINT && Math.abs(a.y - b.y) < FOOTPRINT;

/** @param {Iterable<{x:number,y:number}>} towers */
export function canPlace(map, towers, x, y) {
  if (!Number.isInteger(x) || !Number.isInteger(y)) return false;
  if (!footprintCells(x, y).every(([cx, cy]) => isBuildable(map, cx, cy))) return false;
  for (const t of towers) if (overlaps(t, { x, y })) return false;
  return true;
}
