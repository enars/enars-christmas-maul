const TAP_SLOP = 10;
const FLING_WINDOW = 90;
const MAX_FLING = 3200;

/** Pointer gestures on the canvas: tap, drag with inertia, pinch and wheel zoom. */
export function attachInput(canvas, camera, { tap, dragEnd }) {
  const pointers = new Map();
  let moved = false;
  let trail = [];
  let pinch = null;

  const measure = () => {
    const [a, b] = [...pointers.values()];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)) };
  };

  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button > 1) return;
    document.activeElement?.blur?.();
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY });
    if (pointers.size === 1) { moved = Math.hypot(camera.vx, camera.vy) > 60; trail = []; camera.stop(); }
    if (pointers.size === 2) { moved = true; pinch = measure(); }
  });

  canvas.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x; const dy = e.clientY - p.y;
    if (pointers.size === 1 && !moved) {
      if (Math.hypot(e.clientX - p.x0, e.clientY - p.y0) < TAP_SLOP) return;
      moved = true;
    }
    p.x = e.clientX; p.y = e.clientY;
    if (pointers.size === 1) {
      camera.panBy(dx, dy);
      trail.push({ t: e.timeStamp, x: p.x, y: p.y });
      while (trail.length > 2 && e.timeStamp - trail[0].t > FLING_WINDOW) trail.shift();
    } else if (pointers.size === 2) {
      const next = measure();
      camera.panBy(next.x - pinch.x, next.y - pinch.y);
      camera.zoomAt(next.x, next.y, next.d / pinch.d);
      pinch = next;
    }
  });

  const release = (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    pointers.delete(e.pointerId);
    if (pointers.size === 1) { trail = []; return; }
    if (pointers.size) return;
    if (!moved) { if (e.type === 'pointerup') tap(p.x0, p.y0); return; }
    const first = trail[0]; const last = trail[trail.length - 1];
    if (first && last.t > first.t && e.timeStamp - last.t < 60) {
      const dt = (last.t - first.t) / 1000;
      const vx = (last.x - first.x) / dt; const vy = (last.y - first.y) / dt;
      const speed = Math.hypot(vx, vy);
      const k = speed > MAX_FLING ? MAX_FLING / speed : 1;
      if (speed > 80) camera.fling(vx * k, vy * k);
    }
    dragEnd();
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  // Without this the click synthesised after a tap lands on the menu item that just opened under the finger.
  canvas.addEventListener('touchend', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const unit = e.deltaMode === 1 ? 16 : 1;
    camera.zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * unit * (e.ctrlKey ? 0.01 : 0.0016)));
    dragEnd();
  }, { passive: false });

  for (const type of ['gesturestart', 'gesturechange', 'contextmenu', 'dblclick']) {
    document.addEventListener(type, (e) => e.preventDefault(), { passive: false });
  }
  document.addEventListener('touchmove', (e) => {
    if (!e.target.closest?.('.scroll')) e.preventDefault();
  }, { passive: false });
}
