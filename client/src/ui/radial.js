import { el, setText } from './dom.js';

const RADIUS = 124;
const ITEM_W = 74;
const ITEM_H = 84;
const ICON = 56;
const MAX_STEP = 45;
const TILT_COST = 0.8;
const SHIFT_COST = 3;
const rad = (deg) => deg * Math.PI / 180;

const itemAngles = (count, tilt) => {
  const step = Math.min(MAX_STEP, 180 / Math.max(1, count - 1));
  return Array.from({ length: count }, (_, i) => -90 + tilt + (i - (count - 1) / 2) * step);
};

/**
 * Finds the arc (tilt in degrees from "above", plus a shift) that keeps every item inside bounds
 * and off the anchor, staying as close to an upright arc as possible.
 */
export function layoutArc(count, anchor, bounds) {
  let best = null;
  for (let tilt = -180; tilt < 180; tilt += 15) {
    const pts = itemAngles(count, tilt).map((a) => ({ x: Math.cos(rad(a)) * RADIUS, y: Math.sin(rad(a)) * RADIUS }));
    const xs = pts.map((p) => p.x + anchor.x); const ys = pts.map((p) => p.y + anchor.y);
    const shift = (values, half, lo, hi) => {
      const under = lo + half - Math.min(...values); const over = Math.max(...values) + half - hi;
      return under > 0 ? under : over > 0 ? -over : 0;
    };
    const dx = shift(xs, ITEM_W / 2, bounds.left, bounds.right);
    const dy = shift(ys, ITEM_H / 2, bounds.top, bounds.bottom);
    const covers = pts.filter((p) => Math.abs(p.x + dx) < ITEM_W / 2 + 22 && Math.abs(p.y + dy) < ITEM_H / 2 + 18).length;
    const cost = Math.hypot(dx, dy) * SHIFT_COST + Math.abs(tilt) * TILT_COST + covers * 1000;
    if (!best || cost < best.cost) best = { cost, tilt, dx, dy, pts: pts.map((p) => ({ x: p.x + dx, y: p.y + dy })) };
  }
  const first = best.pts[0]; const last = best.pts[count - 1];
  const across = Math.abs(first.x - last.x) > Math.abs(first.y - last.y);
  if (across ? first.x > last.x : first.y > last.y) best.pts.reverse();
  return best;
}

export class Radial {
  constructor(host) {
    this.root = el('div.radial', { hidden: true });
    host.append(this.root);
  }

  get open() { return !this.root.hidden; }

  /** items: [{icon: Node, label, note, disabled, onpick}] */
  show(items, anchor, bounds) {
    this.items = items;
    this.root.replaceChildren();
    this.band = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    this.band.append(this.path);
    this.root.append(this.band);
    this.nodes = items.map((item, i) => {
      const name = el('span.name', {}, item.label);
      const node = el('button.ritem', { type: 'button', onclick: () => item.onpick(i) }, el('span.disc', {}, item.icon), name, el('span.note', {}, item.note));
      node.style.transitionDelay = `${i * 18}ms`;
      this.root.append(node);
      return { node, name };
    });
    this.root.hidden = false;
    this.root.classList.remove('settled');
    this.move(anchor);
    this.root.getBoundingClientRect();
    this.root.classList.add('settled');
    this.place(anchor, bounds);
  }

  place(anchor, bounds) {
    if (!this.open) return;
    const { pts, tilt, dx, dy } = layoutArc(this.items.length, anchor, bounds);
    this.nodes.forEach(({ node }, i) => { node.style.transform = `translate(${pts[i].x}px, ${pts[i].y}px) scale(1)`; });
    const angles = itemAngles(this.items.length, tilt);
    const at = (deg) => `${200 + dx + Math.cos(rad(deg)) * RADIUS} ${200 + dy + Math.sin(rad(deg)) * RADIUS}`;
    this.path.setAttribute('d', `M ${at(angles[0])} A ${RADIUS} ${RADIUS} 0 0 1 ${at(angles[angles.length - 1])}`);
  }

  move(anchor) { this.root.style.transform = `translate(${anchor.x}px, ${anchor.y}px)`; }

  update(i, { dimmed, picked }) {
    const item = this.nodes?.[i];
    if (!item) return;
    item.node.classList.toggle('dimmed', !!dimmed);
    item.node.classList.toggle('picked', !!picked);
  }

  rename(i, label) { if (this.nodes?.[i]) setText(this.nodes[i].name, label); }

  hide() { this.root.hidden = true; this.root.replaceChildren(); this.nodes = null; }
}

export { ICON };
