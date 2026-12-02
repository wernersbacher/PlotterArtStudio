const PCB_EPSILON = 1e-8;

function pcbMask(points) {
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  return { points, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
}

// Rectangles around pen strokes approximate the area that a second line should avoid.
function pcbStrokeMasks(paths, clearance) {
  const masks = [];
  for (const path of paths) {
    for (let i = 1; i < path.length; i++) {
      const [[x, y], [u, v]] = [path[i - 1], path[i]];
      const length = Math.hypot(u - x, v - y);
      if (length < PCB_EPSILON) continue;
      const dx = (u - x) * clearance / length;
      const dy = (v - y) * clearance / length;
      masks.push(pcbMask([
        [x - dx - dy, y - dy + dx], [x - dx + dy, y - dy - dx],
        [u + dx + dy, v + dy - dx], [u + dx - dy, v + dy + dx],
      ]));
    }
  }
  return masks;
}

function pcbPointInPolygon(x, y, points) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [u, v] = points[i];
    const [p, q] = points[j];
    if ((v > y) !== (q > y) && x < u + (p - u) * (y - v) / (q - v)) inside = !inside;
  }
  return inside;
}

function pcbBlockedRanges([x, y], [u, v], masks) {
  const dx = u - x;
  const dy = v - y;
  const left = Math.min(x, u);
  const right = Math.max(x, u);
  const top = Math.min(y, v);
  const bottom = Math.max(y, v);
  const blocked = [];
  for (const { points, x0, x1, y0, y1 } of masks) {
    if (left > x1 || right < x0 || top > y1 || bottom < y0) continue;
    const cuts = [0, 1];
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const [a, b] = points[j];
      const [c, d] = points[i];
      const sx = c - a;
      const sy = d - b;
      const det = dx * sy - dy * sx;
      if (Math.abs(det) < PCB_EPSILON) continue;
      const t = ((a - x) * sy - (b - y) * sx) / det;
      const edge = ((a - x) * dy - (b - y) * dx) / det;
      if (t > 0 && t < 1 && edge >= -PCB_EPSILON && edge <= 1 + PCB_EPSILON) cuts.push(t);
    }
    cuts.sort((a, b) => a - b);
    for (let i = 1; i < cuts.length; i++) {
      const start = cuts[i - 1];
      const end = cuts[i];
      const mid = (start + end) / 2;
      if (end - start > PCB_EPSILON && pcbPointInPolygon(x + mid * dx, y + mid * dy, points)) {
        blocked.push([start, end]);
      }
    }
  }
  return blocked;
}

function pcbCutPaths(paths, masks, minLength = 0) {
  const visible = [];
  for (const path of paths) {
    if (path.length < 2) continue;
    const runs = [];
    let run = [];
    let length = 0;
    function finish() {
      if (run.length > 1) runs.push({ points: run, length });
      run = [];
      length = 0;
    }
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1];
      const b = path[i];
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const distance = Math.hypot(dx, dy);
      if (distance < PCB_EPSILON) continue;
      const blocked = pcbBlockedRanges(a, b, masks).sort((a, b) => a[0] - b[0]);
      const point = (t) => t === 0 ? a : t === 1 ? b : [a[0] + t * dx, a[1] + t * dy];
      const append = (from, to) => {
        if (!run.length) run.push(point(from));
        run.push(point(to));
        length += (to - from) * distance;
      };
      let start = 0;
      for (const [low, high] of blocked) {
        if (low > start + PCB_EPSILON) append(start, low);
        finish();
        start = Math.max(start, high);
      }
      if (start < 1 - PCB_EPSILON) append(start, 1);
    }
    finish();
    // Keep an unblocked corner of a closed outline in one stroke across the path seam.
    const first = runs[0];
    const last = runs.at(-1);
    const [x, y] = path[0];
    if (runs.length > 1 && first.points[0][0] === x && first.points[0][1] === y &&
        last.points.at(-1)[0] === x && last.points.at(-1)[1] === y) {
      first.points = [...last.points, ...first.points.slice(1)];
      first.length += last.length;
      runs.pop();
    }
    visible.push(...runs.filter((run) => run.length >= minLength).map((run) => run.points));
  }
  return visible;
}

function pcbClearLabels(labels, masks, nib) {
  const visible = [];
  for (const paths of labels) {
    const bounds = pcbMask(paths.flat());
    const collision = masks.some(({ x0, x1, y0, y1 }) =>
      x0 < bounds.x1 && x1 > bounds.x0 && y0 < bounds.y1 && y1 > bounds.y0);
    if (collision) continue;
    visible.push(...paths);
    masks.push(...pcbStrokeMasks(paths, nib));
  }
  return visible;
}
