export const TILE = 32;
/** sin(56 degrees), the Warcraft III default camera pitch */
export const PITCH = 0.83;
export const ROW = TILE * PITCH;

/** cell coordinates -> world pixels (z is a height in world pixels) */
export const toX = (x) => x * TILE;
export const toY = (y, z = 0) => y * ROW - z;

/** world pixels on the ground plane -> continuous cell coordinates */
export const cellOf = (wx, wy) => ({ x: wx / TILE, y: wy / ROW });

/** Traces a w x d cell rectangle whose north-west corner is (x, y). */
export function traceRect(g, x, y, w, d) {
  g.beginPath();
  g.rect(toX(x), toY(y), w * TILE, d * ROW);
}

/** Traces a ground circle of radius r cells. */
export function traceCircle(g, x, y, r) {
  g.beginPath();
  g.ellipse(toX(x), toY(y), r * TILE, r * ROW, 0, 0, Math.PI * 2);
}
