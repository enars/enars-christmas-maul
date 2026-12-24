import { cellOf, toX, toY, TILE, ROW } from './projection.js';

const MAX_ZOOM = 2.6;
const MAX_DPR = 2;
const FRICTION = 4.5;
/** cells the view may show, plus screen margins that keep the map clear of the HUD and the info card */
const LIMITS = { left: 12, right: 180, top: 15, bottom: 185 };
const MARGIN = { top: 96, bottom: 150 };
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export class Camera {
  constructor() {
    this.x = 0; this.y = 0; this.zoom = 0.9;
    this.vx = 0; this.vy = 0;
    this.width = 1; this.height = 1; this.dpr = 1;
    this.glide = null;
  }

  resize(width, height, dpr) {
    this.width = width; this.height = height;
    this.dpr = Math.min(MAX_DPR, dpr || 1);
    this.minZoom = Math.min(width / (LIMITS.right - LIMITS.left + 4) / TILE, height / (LIMITS.bottom - LIMITS.top + 10) / ROW);
    this.zoom = clamp(this.zoom, this.minZoom, MAX_ZOOM);
    this.clampCentre();
  }

  toWorld(sx, sy) {
    return { x: (sx - this.width / 2) / this.zoom + this.x, y: (sy - this.height / 2) / this.zoom + this.y };
  }

  toCell(sx, sy) {
    const w = this.toWorld(sx, sy);
    return cellOf(w.x, w.y);
  }

  toScreen(cx, cy, z = 0) {
    return {
      x: (toX(cx) - this.x) * this.zoom + this.width / 2,
      y: (toY(cy, z) - this.y) * this.zoom + this.height / 2,
    };
  }

  lookAt(cx, cy, zoom = this.zoom) {
    this.stop();
    this.zoom = clamp(zoom, this.minZoom, MAX_ZOOM);
    this.x = toX(cx); this.y = toY(cy);
    this.clampCentre();
  }

  glideBy(dx, dy) {
    this.stop();
    this.glide = { dx: dx / this.zoom, dy: dy / this.zoom };
  }

  panBy(dx, dy) {
    this.glide = null;
    this.x -= dx / this.zoom; this.y -= dy / this.zoom;
    this.clampCentre();
  }

  fling(vx, vy) { this.vx = vx; this.vy = vy; }

  stop() { this.vx = 0; this.vy = 0; this.glide = null; }

  zoomAt(sx, sy, factor) {
    this.glide = null;
    const before = this.toWorld(sx, sy);
    this.zoom = clamp(this.zoom * factor, this.minZoom, MAX_ZOOM);
    const after = this.toWorld(sx, sy);
    this.x += before.x - after.x; this.y += before.y - after.y;
    this.clampCentre();
  }

  /** Fits a strip of width cells centred on cx, with row top just below the HUD. */
  frame(cx, top, width, rows) {
    this.stop();
    this.zoom = clamp(Math.min(this.width / (width * TILE), this.height / (rows * ROW)), this.minZoom, MAX_ZOOM);
    this.x = toX(cx);
    this.y = toY(top) + (this.height / 2 - MARGIN.top) / this.zoom;
    this.clampCentre();
  }

  clampCentre() {
    const w = this.width / 2 / this.zoom; const h = this.height / 2 / this.zoom;
    const within = (v, lo, hi) => (lo > hi ? (lo + hi) / 2 : clamp(v, lo, hi));
    this.x = within(this.x, toX(LIMITS.left) + w, toX(LIMITS.right) - w);
    this.y = within(this.y, toY(LIMITS.top) - MARGIN.top / this.zoom + h, toY(LIMITS.bottom) + MARGIN.bottom / this.zoom - h);
  }

  update(dt) {
    if (this.glide) {
      const k = 1 - Math.exp(-dt * 14);
      const { dx, dy } = this.glide;
      this.x += dx * k; this.y += dy * k;
      this.glide.dx -= dx * k; this.glide.dy -= dy * k;
      if (Math.hypot(this.glide.dx, this.glide.dy) * this.zoom < 0.5) this.glide = null;
      this.clampCentre();
      return;
    }
    if (!this.vx && !this.vy) return;
    this.panBy(this.vx * dt, this.vy * dt);
    const f = Math.exp(-FRICTION * dt);
    this.vx *= f; this.vy *= f;
    if (Math.hypot(this.vx, this.vy) < 12) this.stop();
  }
}
