function drawPhotoTruchet(plot, p, rng, darkAt, firstLevel) {
  const { x0, y0, x1, y1 } = plot.clip;
  const width = x1 - x0;
  const height = y1 - y0;
  const tile = Math.min(p.tile, width, height);
  if (tile <= 0) return;
  const cols = Math.floor(width / tile + 1e-8);
  const rows = Math.floor(height / tile + 1e-8);
  const left = x0 + (width - cols * tile) / 2;
  const top = y0 + (height - rows * tile) / 2;
  const half = tile / 2;
  const spacing = Math.max(p.pen, tile * 0.085);
  const bands = Math.min(2, Math.floor(tile * 0.19 / spacing));
  const arcs = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x = left + col * tile;
      const y = top + row * tile;
      const cx = x + half;
      const cy = y + half;
      const tone = (darkAt(cx, cy) * 2 + darkAt(x + half / 2, cy) + darkAt(cx + half / 2, cy)
        + darkAt(cx, y + half / 2) + darkAt(cx, cy + half / 2)) / 6;
      const level = Math.min(p.levels - 1, Math.floor(tone * p.levels));
      if (level < firstLevel) continue;
      const shade = (level - firstLevel) / Math.max(1, p.levels - 1 - firstLevel);
      const extra = Math.round(bands * (p.levels - 1 === firstLevel ? 1 : shade));
      const gx = darkAt(x + tile, cy) - darkAt(x, cy);
      const gy = darkAt(cx, y + tile) - darkAt(cx, y);
      const flip = p.tileEdges && Math.abs(gx * gy) > 0.005 ? gx * gy > 0 : rng() < 0.5;
      const corners = flip
        ? [[x, y, 0], [x + tile, y + tile, Math.PI]]
        : [[x + tile, y, Math.PI / 2], [x, y + tile, -Math.PI / 2]];
      for (const [ax, ay, start] of corners) {
        for (let band = -extra; band <= extra; band++) {
          arcs.push(arcPoints(ax, ay, half + band * spacing, start, start + Math.PI / 2));
        }
      }
    }
  }
  for (const line of joinPolylines(arcs)) {
    if (photoLineLength(line) >= p.minLen) plot.polyline(simplifyPolyline(line, 0.02));
  }
}

function photoLineLength(line) {
  let length = 0;
  for (let i = 1; i < line.length; i++) {
    const [x, y] = line[i];
    const [prevX, prevY] = line[i - 1];
    length += Math.hypot(x - prevX, y - prevY);
  }
  return length;
}

function photoTone(lum, cutoff, gamma) {
  return Math.pow(Math.max(0, 1 - lum - cutoff) / (1 - cutoff), gamma);
}

function drawPhotoStipple(plot, img, p, rng) {
  const c = plot.clip;
  const inset = (p.markSize + p.pen) / 2;
  const w = c.x1 - c.x0 - 2 * inset;
  const h = c.y1 - c.y0 - 2 * inset;
  if (w <= 0 || h <= 0) return;

  const scale = 165 / Math.max(w, h);
  const cols = Math.max(1, Math.ceil(w * scale));
  const rows = Math.max(1, Math.ceil(h * scale));
  const dx = w / cols;
  const dy = h / rows;
  const samples = [];
  let total = 0;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const x = c.x0 + inset + (i + 0.5) * dx;
      const y = c.y0 + inset + (j + 0.5) * dy;
      const mass = photoTone(img.lum(x, y), p.cutoff, p.gamma);
      if (mass === 0) continue;
      total += mass;
      samples.push({ x, y, mass, total });
    }
  }
  const maxCount = Math.min(p.count, (w * h) / (p.pen + p.markSize) ** 2);
  const count = Math.round(maxCount * total / (cols * rows));
  if (!count) return;

  // Ein Startpunkt je gleich großem Abschnitt der kumulierten Dunkelheit.
  let index = 0;
  const points = Array.from({ length: count }, (_, i) => {
    const mass = (i + rng()) * total / count;
    while (samples[index].total <= mass && index < samples.length - 1) index++;
    const { x, y } = samples[index];
    return [x + (rng() - 0.5) * dx, y + (rng() - 0.5) * dy];
  });
  relaxPhotoStipple(points, samples);
  if (p.mode === 'tsp' && count > 1) {
    plot.polyline(photoPointTour(points));
    return;
  }
  const r = p.markSize / 2;
  for (const [x, y] of points) {
    if (p.mark === 'strich') plot.line(x - r, y, x + r, y);
    else plot.circle(x, y, r);
  }
}

// Gewichtete Lloyd-Relaxation: jede Rasterprobe dem nächsten Punkt zuordnen.
function relaxPhotoStipple(points, samples) {
  const indices = points.map((_, i) => i);
  const buildTree = (ids, axis) => {
    if (!ids.length) return null;
    ids.sort((a, b) => points[a][axis] - points[b][axis]);
    const middle = Math.floor(ids.length / 2);
    return {
      id: ids[middle], axis,
      low: buildTree(ids.slice(0, middle), 1 - axis),
      high: buildTree(ids.slice(middle + 1), 1 - axis),
    };
  };
  for (let pass = 0; pass < 4; pass++) {
    const root = buildTree(indices, 0);
    const sums = new Float64Array(points.length * 3);
    let best;
    let limit;
    const visit = (node, x, y) => {
      if (!node) return;
      const [px, py] = points[node.id];
      const dx = x - px;
      const dy = y - py;
      const distance = dx * dx + dy * dy;
      if (distance < limit) {
        limit = distance;
        best = node.id;
      }
      const delta = node.axis === 0 ? dx : dy;
      visit(delta < 0 ? node.low : node.high, x, y);
      if (delta * delta < limit) visit(delta < 0 ? node.high : node.low, x, y);
    };
    for (const { x, y, mass } of samples) {
      limit = Infinity;
      visit(root, x, y);
      const i = best * 3;
      sums[i] += x * mass;
      sums[i + 1] += y * mass;
      sums[i + 2] += mass;
    }
    for (let i = 0; i < points.length; i++) {
      const mass = sums[i * 3 + 2];
      if (mass > 0) points[i] = [sums[i * 3] / mass, sums[i * 3 + 1] / mass];
    }
  }
}

function photoPointTour(points) {
  const todo = points.slice();
  const tour = [todo.pop()];
  while (todo.length) {
    const [x, y] = tour.at(-1);
    let best = 0;
    let nearest = Infinity;
    for (let i = 0; i < todo.length; i++) {
      const dx = x - todo[i][0];
      const dy = y - todo[i][1];
      const distance = dx * dx + dy * dy;
      if (distance >= nearest) continue;
      nearest = distance;
      best = i;
    }
    tour.push(todo[best]);
    todo[best] = todo.at(-1);
    todo.pop();
  }
  const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  // Lokales 2-opt: zwei Verbindungen tauschen, wenn der offene Pfad kürzer wird.
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < tour.length - 3; i++) {
      for (let j = i + 2; j < Math.min(tour.length - 1, i + 56); j++) {
        const [a, b, c, d] = [tour[i], tour[i + 1], tour[j], tour[j + 1]];
        if (distance(a, c) + distance(b, d) + 1e-8 >= distance(a, b) + distance(c, d)) continue;
        for (let l = i + 1, r = j; l < r; l++, r--) [tour[l], tour[r]] = [tour[r], tour[l]];
      }
    }
  }
  return tour;
}

function photoStringPinArea({ x0, y0, x1, y1 }, pen) {
  const inset = pen / 2;
  return { x0: x0 + inset, y0: y0 + inset, x1: x1 - inset, y1: y1 - inset };
}

function photoStringCircle({ x0, y0, x1, y1 }, pen, count) {
  const nailCount = Math.round(count);
  const radius = (Math.min(x1 - x0, y1 - y0) - pen) / 2;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const unitPins = Array.from({ length: nailCount }, (_, i) => {
    const a = i / nailCount * Math.PI * 2;
    return [Math.cos(a), Math.sin(a)];
  });
  const pins = unitPins.map(([x, y]) => [cx + x * radius, cy + y * radius]);
  return { radius, cx, cy, pins, unitPins };
}

function drawPhotoStringArt(plot, img, p) {
  const free = Array.isArray(p.nails);
  const clip = plot.clip;
  if (free && p.nails.length < 2) return;
  const area = photoStringPinArea(clip, p.pen);
  const width = area.x1 - area.x0;
  const height = area.y1 - area.y0;
  if (width <= 0 || height <= 0) return;
  const circle = free ? null : photoStringCircle(clip, p.pen, p.pins);
  const pins = free ? p.nails.map(([x, y]) => [area.x0 + x * width, area.y0 + y * height]) : circle.pins;
  const size = 144;
  const cols = free ? Math.max(2, Math.round((size - 1) * width / Math.max(width, height)) + 1) : size;
  const rows = free ? Math.max(2, Math.round((size - 1) * height / Math.max(width, height)) + 1) : size;
  const gridRadius = (size - 1) / 2;
  const mm = free ? Math.max(width, height) / (size - 1) : circle.radius / gridRadius;
  const samplePosition = free
    ? (i) => [area.x0 + (i % cols) * width / (cols - 1), area.y0 + Math.floor(i / cols) * height / (rows - 1)]
    : (i) => [circle.cx + (i % cols - gridRadius) * mm, circle.cy + (Math.floor(i / cols) - gridRadius) * mm];
  // Die Rasterprobe misst die Mittellinie. Ein reduzierter Auftrag hält
  // überlagerte, nur teilweise bedeckte Rasterpunkte für weitere Sehnen offen.
  const deposit = Math.min(0.25, Math.max(0.02, 0.18 * p.pen / mm));
  const colors = p.colors ?? ['#111111'];
  const inkMaps = photoStringInkMaps(img, p, colors, cols * rows, samplePosition, free);
  const count = pins.length;
  const gridPins = free ? p.nails.map(([x, y]) => [x * (cols - 1), y * (rows - 1)])
    : circle.unitPins.map((pin) => pin.map((v) => gridRadius * (1 + v)));
  const edges = Array.from({ length: count }, () => []);
  const minGap = free ? 1 : Math.ceil(count * 0.07);

  function getEdge(a, b) {
    const low = Math.min(a, b);
    const high = Math.max(a, b);
    if (edges[low][high]) return edges[low][high];
    const [x, y] = gridPins[low];
    const [endX, endY] = gridPins[high];
    const dx = endX - x;
    const dy = endY - y;
    const span = Math.max(Math.abs(dx), Math.abs(dy));
    const steps = free && span > 0 ? Math.max(2, Math.ceil(span)) : Math.ceil(span);
    const pixels = [];
    for (let i = 1; i < steps; i++) {
      const col = Math.round(x + dx * i / steps);
      const row = Math.round(y + dy * i / steps);
      const index = row * cols + col;
      if (pixels.at(-1) !== index) pixels.push(index);
    }
    const edge = { pixels: Uint16Array.from(pixels), usedBy: -1 };
    edges[low][high] = edge;
    return edge;
  }

  function bestConnection(from, residual, ink) {
    let best = null;
    let bestScore = deposit / 2;
    for (let gap = minGap; gap <= count - minGap; gap++) {
      const to = (from + gap) % count;
      const edge = getEdge(from, to);
      if (edge.usedBy === ink || !edge.pixels.length) continue;
      let sum = 0;
      for (const index of edge.pixels) sum += residual[index];
      // Bei positivem Gewinn sinkt der mittlere quadratische Tonwertfehler.
      const score = sum / edge.pixels.length;
      if (score <= bestScore) continue;
      bestScore = score;
      best = { to, edge, score };
    }
    return best;
  }

  const active = inkMaps.map((residual, ink) => ({ residual, ink, mass: residual.reduce((sum, value) => sum + value, 0) }))
    .filter(({ mass }) => mass > 0);
  const totalMass = active.reduce((sum, { mass }) => sum + mass, 0);
  const budget = Math.floor(p.lines) - active.length;
  let allocated = 0;
  let mass = 0;
  for (const { ink, residual, mass: inkMass } of active) {
    mass += inkMass;
    const next = Math.round(mass / totalMass * budget);
    const limit = 1 + next - allocated;
    allocated = next;
    let start = 0;
    let connection = null;
    const startStep = free ? 1 : Math.max(1, Math.floor(count / 16));
    for (let i = 0; i < count; i += startStep) {
      const candidate = bestConnection(i, residual, ink);
      if (candidate && (!connection || candidate.score > connection.score)) {
        start = i;
        connection = candidate;
      }
    }
    const path = [pins[start]];
    for (let i = 0; i < limit && connection; i++) {
      const { to, edge } = connection;
      path.push(pins[to]);
      edge.usedBy = ink;
      for (const index of edge.pixels) residual[index] -= deposit;
      connection = bestConnection(to, residual, ink);
    }
    if (path.length < 2) continue;
    const name = colors.length === 1 && colors[0] === '#111111' ? 'schwarz' : `Stift ${ink + 1}`;
    plot.layer(name, colors[ink]).polyline(path);
  }
}

function photoStringInkMaps(img, p, colors, sampleCount, samplePosition, free) {
  const maps = colors.map(() => new Float32Array(sampleCount));
  const separate = createPhotoInkSeparator(colors);
  const amounts = new Float32Array(colors.length);
  const rgb = [0, 0, 0];
  const image = img.rect;
  for (let i = 0; i < sampleCount; i++) {
    const [x, y] = samplePosition(i);
    if (free && image && (x < image.x0 || x > image.x1 || y < image.y0 || y > image.y1)) continue;
    if (colors.length === 1) {
      maps[0][i] = photoTone(img.lum(x, y), p.cutoff, p.gamma);
      continue;
    }
    img.rgb(x, y, rgb);
    separate(photoTone(rgb[0], p.cutoff, p.gamma), photoTone(rgb[1], p.cutoff, p.gamma), photoTone(rgb[2], p.cutoff, p.gamma), amounts);
    for (let ink = 0; ink < colors.length; ink++) maps[ink][i] = amounts[ink];
  }
  return maps;
}

function drawPhotoContourGrowth(plot, img, p, rng) {
  const spacing = Math.max(p.spacing, p.pen * 1.15);
  const inset = p.pen / 2;
  const clip = {
    x0: plot.clip.x0 + inset, y0: plot.clip.y0 + inset,
    x1: plot.clip.x1 - inset, y1: plot.clip.y1 - inset,
  };
  const { x0, y0, x1, y1 } = clip;
  const w = x1 - x0;
  const h = y1 - y0;
  if (w <= 0 || h <= 0) return;
  const resolution = Math.min(2, 360 / Math.max(w, h));
  const cols = Math.ceil(w * resolution) + 1;
  const rows = Math.ceil(h * resolution) + 1;
  const toMm = (i, j) => [x0 + i / (cols - 1) * w, y0 + j / (rows - 1) * h];
  let dark = Float32Array.from({ length: cols * rows }, (_, i) => 1 - img.lum(...toMm(i % cols, Math.floor(i / cols))));
  const blur = Math.round(resolution * p.smooth);
  if (blur) {
    for (let pass = 0; pass < 2; pass++) {
      dark = boxBlur(dark, cols, rows, blur, true, 1);
      dark = boxBlur(dark, cols, rows, blur, false, 1);
    }
  }
  const contours = contourLines(dark, cols, rows, p.threshold, toMm)
    .map((line) => ({ line, length: photoLineLength(line) }))
    .filter(({ length }) => length >= spacing * 4)
    .sort((a, b) => b.length - a.length)
    .slice(0, p.count);
  const total = contours.reduce((sum, { length }) => sum + length, 0);
  const sampleGap = Math.max(spacing * 1.15, total / 2300);
  let curves = contours.map(({ line, length }) => {
    const closed = Math.hypot(line[0][0] - line.at(-1)[0], line[0][1] - line.at(-1)[1]) < 0.001;
    return { closed, points: resamplePhotoContour(line, Math.max(closed ? 5 : 2, Math.ceil(length / sampleGap)), length, closed) };
  });
  for (let step = 0; step < p.steps && curves.length; step++) {
    curves = growPhotoCurves(curves, clip, spacing, img, p.strength, rng);
  }
  for (const { points, closed } of curves) {
    const line = closed ? points.concat([points[0]]) : points;
    plot.polyline(simplifyPolyline(line, 0.025));
  }
}

function resamplePhotoContour(line, segments, length, closed) {
  let i = 1;
  let offset = 0;
  const edgeLength = () => Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
  let span = edgeLength();
  return Array.from({ length: segments + (closed ? 0 : 1) }, (_, n) => {
    const target = n / segments * length;
    while (i < line.length - 1 && offset + span <= target) {
      offset += span;
      i++;
      span = edgeLength();
    }
    const weight = span ? Math.min(1, (target - offset) / span) : 0;
    const [x, y] = line[i - 1];
    return [x + (line[i][0] - x) * weight, y + (line[i][1] - y) * weight];
  });
}

function growPhotoCurves(curves, clip, spacing, img, strength, rng) {
  const { x0, y0, x1, y1 } = clip;
  const bounded = (x, y) => [Math.max(x0, Math.min(x, x1)), Math.max(y0, Math.min(y, y1))];
  const cols = Math.ceil((x1 - x0) / spacing) + 3;
  const cells = new Map();
  const colOf = (x) => Math.floor((x - x0) / spacing) + 1;
  const rowOf = (y) => Math.floor((y - y0) / spacing) + 1;
  let budget = 6500;
  curves.forEach(({ points }, curve) => points.forEach(([x, y], i) => {
    const cell = rowOf(y) * cols + colOf(x);
    if (!cells.has(cell)) cells.set(cell, []);
    cells.get(cell).push({ x, y, curve, i });
    budget--;
  }));

  return curves.map(({ points, closed }, curve) => {
    const moved = points.map(([x, y], i) => {
      if (!closed && (i === 0 || i === points.length - 1)) return [x, y];
      const prev = (i - 1 + points.length) % points.length;
      const next = (i + 1) % points.length;
      const [ax, ay] = points[prev];
      const [bx, by] = points[next];
      let dx = ((ax + bx) / 2 - x) * 0.08;
      let dy = ((ay + by) / 2 - y) * 0.08;
      for (const [px, py] of [points[prev], points[next]]) {
        const distance = Math.hypot(px - x, py - y);
        const force = (distance - spacing * 0.98) * 0.28 / (distance || 1);
        dx += (px - x) * force;
        dy += (py - y) * force;
      }
      for (let row = rowOf(y) - 1; row <= rowOf(y) + 1; row++) {
        for (let col = colOf(x) - 1; col <= colOf(x) + 1; col++) {
          for (const other of cells.get(row * cols + col) || []) {
            if (other.curve === curve && (other.i === i || other.i === prev || other.i === next)) continue;
            const vx = x - other.x;
            const vy = y - other.y;
            const squared = vx * vx + vy * vy;
            if (squared >= spacing * spacing || squared === 0) continue;
            const distance = Math.sqrt(squared);
            const force = (spacing - distance) * 0.46 / distance;
            dx += vx * force;
            dy += vy * force;
          }
        }
      }
      const speed = Math.min(1, spacing * 0.27 / (Math.hypot(dx, dy) || 1));
      return bounded(x + dx * speed, y + dy * speed);
    });
    const divided = [];
    for (let i = 0; i < moved.length; i++) {
      const [x, y] = moved[i];
      divided.push(moved[i]);
      if ((!closed && i === moved.length - 1) || budget <= 0) continue;
      const [bx, by] = moved[(i + 1) % moved.length];
      const distance = Math.hypot(bx - x, by - y);
      if (distance < spacing * 0.82) continue;
      const mx = (x + bx) / 2;
      const my = (y + by) / 2;
      const darkness = 1 - img.lum(mx, my);
      if (rng() >= strength * (0.03 + 0.75 * darkness ** 1.5)) continue;
      const nudge = (rng() - 0.5) * spacing * 0.7 / distance;
      divided.push(bounded(mx - (by - y) * nudge, my + (bx - x) * nudge));
      budget--;
    }
    return { closed, points: divided };
  });
}

// Doppelter Winkel, damit entgegengesetzte Tangenten dasselbe Feld ergeben.
function photoFlowDirection(p, { x0, y0, x1, y1 }) {
  const width = x1 - x0;
  const height = y1 - y0;
  const cx = x0 + width * p.cx;
  const cy = y0 + height * p.cy;
  const rot = p.rot * (Math.PI / 180);
  const turn = 2 * Math.PI;
  const tangent = (a) => [Math.cos(2 * a), Math.sin(2 * a)];

  if (p.field === 'wellen') {
    const ca = Math.cos(rot);
    const sa = Math.sin(rot);
    return (x, y) => {
      const u = (x - (x0 + x1) / 2) * ca + (y - (y0 + y1) / 2) * sa;
      return tangent(rot + Math.atan(0.65 * Math.cos(turn * u / p.fieldScale)));
    };
  }
  if (p.field === 'wirbel') {
    return (x, y) => {
      const dx = x - cx;
      const dy = y - cy;
      const spiral = Math.atan2(Math.hypot(dx, dy), p.fieldScale / turn);
      return tangent(rot + Math.atan2(dy, dx) + spiral);
    };
  }
  if (p.field === 'noise') {
    // Ein eigenes Zufallsfeld hält die Startpunkte beim Wechsel des Grundfelds stabil.
    const rng = makeRng(p.seed);
    const cols = Math.ceil(width / p.fieldScale) + 2;
    const rows = Math.ceil(height / p.fieldScale) + 2;
    const values = Float32Array.from({ length: cols * rows }, () => (rng() - 0.5) * turn);
    const blend = (a, b, t) => a + (b - a) * t * t * (3 - 2 * t);
    return (x, y) => {
      const u = (x - x0) / p.fieldScale;
      const v = (y - y0) / p.fieldScale;
      const i = Math.floor(u);
      const j = Math.floor(v);
      const k = j * cols + i;
      const a = blend(values[k], values[k + 1], u - i);
      const b = blend(values[k + cols], values[k + cols + 1], u - i);
      return tangent(rot + blend(a, b, v - j));
    };
  }

  const flower = (x, y) => {
    const r = Math.hypot(x - cx, y - cy);
    const phi = Math.atan2(y - cy, x - cx) - rot;
    return r / (1 + p.depth * Math.cos(p.petals * phi));
  };
  return (x, y) => {
    const h = 0.05;
    const gx = flower(x + h, y) - flower(x - h, y);
    const gy = flower(x, y + h) - flower(x, y - h);
    const squared = gx * gx + gy * gy || 1;
    return [-(gx * gx - gy * gy) / squared, -(2 * gx * gy) / squared];
  };
}
