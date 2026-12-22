type Point = { x: number; y: number };
export type MapRect = Point & { width: number; height: number };
export type MapLayout = MapRect & { fitWidth: number; fitHeight: number };

/** Keep positions in map coordinates so resizing never stretches the artwork. */
export function mapViewport(
  surface: HTMLElement,
  layout: () => MapLayout,
  draw: (rect: MapRect) => void,
  player?: { u: number; v: number },
) {
  let scale = 1, u = 0.5, v = 0.5;
  let following = !!player;
  const fingers = new Map<number, Point>();
  let dragged = false;
  const clampZoom = (value: number) => Math.max(1, Math.min(8, value));
  const bound = (value: number, fraction: number) => {
    const inset = Math.min(0.5, fraction / 2);
    return Math.max(inset, Math.min(1 - inset, value));
  };
  function refresh() {
    if (!surface.clientWidth || !surface.clientHeight) return;
    const box = layout();
    if (following && player) {
      scale = clampZoom(Math.max(780, box.width * 1.2) / box.fitWidth);
      ({ u, v } = player);
    }
    const width = box.fitWidth * scale, height = box.fitHeight * scale;
    u = bound(u, box.width / width);
    v = bound(v, box.height / height);
    draw({ x: box.x + box.width / 2 - u * width, y: box.y + box.height / 2 - v * height, width, height });
  }
  function zoom(factor: number, from?: Point, to = from) {
    following = false;
    const next = clampZoom(scale * factor);
    if (from && to) {
      // Move the point under the old centroid to the new one, including simultaneous drag.
      const box = layout();
      const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
      u += ((from.x - cx) / scale - (to.x - cx) / next) / box.fitWidth;
      v += ((from.y - cy) / scale - (to.y - cy) / next) / box.fitHeight;
    }
    scale = next;
    refresh();
  }
  function point(e: MouseEvent): Point {
    const rect = surface.getBoundingClientRect();
    return { x: e.clientX - rect.left - surface.clientLeft, y: e.clientY - rect.top - surface.clientTop };
  }
  function gesture() {
    const [a, b] = [...fingers.values()];
    if (!a || !b) return { center: a, span: 1 };
    return { center: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, span: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)) };
  }
  surface.addEventListener("pointerdown", e => {
    if (e.button !== 0 || fingers.size >= 2) return;
    dragged = fingers.size > 0;
    fingers.set(e.pointerId, point(e));
    // Capture on the button itself so a stationary tap still selects a region.
    const pin = (e.target as Element).closest("button");
    (pin ?? surface).setPointerCapture(e.pointerId);
  });
  surface.addEventListener("pointermove", e => {
    const start = fingers.get(e.pointerId);
    if (!start) return;
    const p = point(e);
    if (!dragged && Math.hypot(p.x - start.x, p.y - start.y) < 5) return;
    dragged = true;
    const prev = gesture();
    fingers.set(e.pointerId, p);
    const next = gesture();
    zoom(next.span / prev.span, prev.center, next.center);
  });
  const release = (e: PointerEvent) => fingers.delete(e.pointerId);
  surface.addEventListener("pointerup", release);
  surface.addEventListener("pointercancel", release);
  surface.addEventListener("lostpointercapture", release);
  surface.addEventListener("click", e => {
    if (dragged && e.detail) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, true);
  surface.addEventListener("dblclick", e => {
    if (!dragged && !(e.target as Element).closest("button")) zoom(2, point(e));
  });
  surface.addEventListener("wheel", e => {
    e.preventDefault();
    const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? surface.clientHeight : 1);
    zoom(Math.exp(Math.max(-0.7, Math.min(0.7, -delta * 0.0025))), point(e));
  }, { passive: false });
  return {
    refresh, zoom,
    cancel: () => fingers.clear(),
    fit: () => { following = false; scale = 1; refresh(); },
    locate: () => { following = true; refresh(); },
  };
}
