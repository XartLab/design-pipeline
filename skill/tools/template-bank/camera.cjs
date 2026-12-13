"use strict";

// The camera that looks at a ground plane. Points are [u, v, z]: u right and v towards the viewer in
// the plane, z above it, all relative to the centre, which lands on screen at (cx, cy). `tilt` is how
// far the plane leans back where the camera looks at the centre (0 = straight down). `fov` is the
// lens angle over the short side of the box: 0 is an orthographic view; with a lens the camera stands
// where the centre keeps its size, so near parts grow, far parts shrink and anything behind the lens
// is cut off. The optical axis runs through the middle of the box, so a centre set off the middle is
// seen off-axis, as a lens would see it.
//
// P.point(p) is the screen point, or null behind the lens. P.path(points, closed) is path data with
// the part behind the lens cut off. P.ring(r, a) is the point of radius r at plane angle a. P.disc(r)
// is the screen box of a circle on the plane. P.ray(x, y) is the line of sight through a screen
// point: { origin, dir } with every point origin + t * dir (t > 0) landing on that screen point and
// t growing away from the camera.

const { f1 } = require("./layout-kit.cjs");

const params = {
  tilt: { min: 0, max: 80, default: 0 },
  fov: { min: 0, max: 110, default: 0 }, // lens angle over the short side, degrees; 0 = orthographic
};

function projector({ cx, cy, tilt, fov = 0, box }) {
  const el = ((90 - tilt) * Math.PI) / 180; // elevation of the ray to the centre over the plane
  const se = Math.sin(el); const ce = Math.cos(el);
  let space; let screen; let near; let ray;
  if (fov > 0) {
    const [bx, by, bw, bh] = box;
    const mx = bx + bw / 2; const my = by + bh / 2;
    const f = Math.min(bw, bh) / 2 / Math.tan((fov * Math.PI) / 360);
    const px = (cx - mx) / f; const py = (cy - my) / f;
    const n = Math.hypot(px, py, 1);
    const distance = f * n; // the centre sits at depth f along the axis, so it keeps its size
    // the smallest turn that takes the optical axis to the ray through the centre's pixel
    const sin = Math.hypot(px, py) / n; const cos = 1 / n;
    const k = sin > 1e-12 ? [-py / n / sin, px / n / sin] : [1, 0];
    space = ([u, v, z]) => {
      const x = u; const y = v * se - z * ce; const w = distance - v * ce - z * se;
      const dot = k[0] * x + k[1] * y;
      return [x * cos + k[1] * w * sin + k[0] * dot * (1 - cos), y * cos - k[0] * w * sin + k[1] * dot * (1 - cos), w * cos + (k[0] * y - k[1] * x) * sin];
    };
    screen = ([x, y, w]) => [mx + (f * x) / w, my + (f * y) / w];
    near = 0.12 * f;
    ray = (sx, sy) => {
      const x = (sx - mx) / f; const y = (sy - my) / f; const w = 1;
      const dot = k[0] * x + k[1] * y; // the turn above, undone
      const x0 = x * cos - k[1] * w * sin + k[0] * dot * (1 - cos);
      const y0 = y * cos + k[0] * w * sin + k[1] * dot * (1 - cos);
      const w0 = w * cos - (k[0] * y - k[1] * x) * sin;
      return { origin: [0, ce * distance, se * distance], dir: [x0, se * y0 - ce * w0, -ce * y0 - se * w0] };
    };
  } else {
    space = ([u, v, z]) => [u, v * se - z * ce, 1];
    screen = ([x, y]) => [cx + x, cy + y];
    near = 0;
    const far = 1e6; // the orthographic eye stands this far back along the line of sight
    ray = (sx, sy) => ({ origin: [sx - cx, (sy - cy) * se + far * ce, -(sy - cy) * ce + far * se], dir: [0, -ce, -se] });
  }
  const P = {};
  P.point = (p) => { const c = space(p); return c[2] > near ? screen(c) : null; };
  P.ray = ray;
  P.path = (points, closed) => {
    const cam = points.map(space);
    if (closed && cam.every((c) => c[2] > near)) return `M${cam.map((c) => { const [x, y] = screen(c); return `${f1(x)} ${f1(y)}`; }).join("L")}Z`;
    if (closed) cam.push(cam[0]);
    const cross = (a, b) => { const t = (near * 1.0001 - a[2]) / (b[2] - a[2]); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, near * 1.0001]; };
    const runs = []; let run = null;
    for (let i = 0; i < cam.length; i += 1) {
      const c = cam[i]; const prev = cam[i - 1];
      if (c[2] > near) {
        if (!run) { run = prev ? [cross(prev, c)] : []; runs.push(run); }
        run.push(c);
      } else if (run) { run.push(cross(prev, c)); run = null; }
    }
    return runs.filter((r) => r.length > 1).map((r) => `M${r.map((c) => { const [x, y] = screen(c); return `${f1(x)} ${f1(y)}`; }).join("L")}`).join("");
  };
  P.ring = (r, a) => [r * Math.cos(a), r * Math.sin(a), 0];
  // screen box of a circle of radius r lying on the plane: { x, y, rx, ry }, or null when none of it shows
  P.disc = (r) => {
    const pts = Array.from({ length: 48 }, (_, i) => P.point([r * Math.cos((i / 24) * Math.PI), r * Math.sin((i / 24) * Math.PI), 0])).filter(Boolean);
    if (pts.length < 8) return null;
    const xs = pts.map((p) => p[0]); const ys = pts.map((p) => p[1]);
    return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2, rx: (Math.max(...xs) - Math.min(...xs)) / 2, ry: (Math.max(...ys) - Math.min(...ys)) / 2 };
  };
  return P;
}

module.exports = { params, projector };
