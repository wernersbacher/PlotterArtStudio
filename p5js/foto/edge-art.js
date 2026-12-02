function drawPhotoEdges(plot, img, p) {
  const { x0, y0, x1, y1 } = plot.clip;
  const width = x1 - x0;
  const height = y1 - y0;
  const resolution = Math.min(2.5, 960 / Math.max(width, height));
  const cols = Math.round(width * resolution) + 1;
  const rows = Math.round(height * resolution) + 1;
  if (cols < 3 || rows < 3) return;
  const dx = width / (cols - 1);
  const dy = height / (rows - 1);
  const samples = Float32Array.from({ length: cols * rows }, (_, i) => img.lum(x0 + (i % cols) * dx, y0 + Math.floor(i / cols) * dy));
  const gray = blurPhotoEdges(samples, cols, rows, p.smooth * resolution);
  const { gx, gy, thin, offsets } = photoEdgePeaks(gray, cols, rows);
  const edges = photoEdgeHysteresis(thin, cols, p.sensitivity, p.weak);
  for (const indices of tracePhotoEdges(edges, cols)) {
    const line = indices.map((i) => {
      const max = Math.max(Math.abs(gx[i]), Math.abs(gy[i]));
      const amount = offsets[i] / max;
      return [x0 + (i % cols + gx[i] * amount) * dx, y0 + (Math.floor(i / cols) + gy[i] * amount) * dy];
    });
    if (photoLineLength(line) >= p.minLen) plot.polyline(simplifyPolyline(line, 0.04));
  }
}

function blurPhotoEdges(gray, cols, rows, sigma) {
  const radius = Math.ceil(3 * sigma);
  const weights = Array.from({ length: 2 * radius + 1 }, (_, i) => Math.exp(-0.5 * ((i - radius) / sigma) ** 2));
  const normalization = weights.reduce((sum, weight) => sum + weight, 0);
  const tmp = new Float32Array(gray.length);
  const out = new Float32Array(gray.length);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      let sum = 0;
      for (let k = -radius; k <= radius; k++) {
        const col = Math.min(cols - 1, Math.max(0, x + k));
        sum += gray[y * cols + col] * weights[k + radius];
      }
      tmp[y * cols + x] = sum / normalization;
    }
  }
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      let sum = 0;
      for (let k = -radius; k <= radius; k++) {
        const row = Math.min(rows - 1, Math.max(0, y + k));
        sum += tmp[row * cols + x] * weights[k + radius];
      }
      out[y * cols + x] = sum / normalization;
    }
  }
  return out;
}

function photoEdgePeaks(gray, cols, rows) {
  const gx = new Float32Array(gray.length);
  const gy = new Float32Array(gray.length);
  const magnitude = new Float32Array(gray.length);
  const thin = new Float32Array(gray.length);
  const offsets = new Float32Array(gray.length);
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      const i = y * cols + x;
      const tl = gray[i - cols - 1];
      const tr = gray[i - cols + 1];
      const bl = gray[i + cols - 1];
      const br = gray[i + cols + 1];
      gx[i] = (tr - tl + 2 * (gray[i + 1] - gray[i - 1]) + br - bl) / 4;
      gy[i] = (bl - tl + 2 * (gray[i + cols] - gray[i - cols]) + br - tr) / 4;
      magnitude[i] = Math.sqrt(gx[i] * gx[i] + gy[i] * gy[i]);
    }
  }
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      const i = y * cols + x;
      const value = magnitude[i];
      if (value < 0.003) continue;
      const ax = Math.abs(gx[i]);
      const ay = Math.abs(gy[i]);
      const sx = Math.sign(gx[i]);
      const sy = Math.sign(gy[i]) * cols;
      const along = ax >= ay ? sx : sy;
      const fraction = Math.min(ax, ay) / Math.max(ax, ay);
      const before = magnitude[i - along] * (1 - fraction) + magnitude[i - sx - sy] * fraction;
      const after = magnitude[i + along] * (1 - fraction) + magnitude[i + sx + sy] * fraction;
      if (value <= before || value < after) continue;
      thin[i] = value;
      // Quadratische Interpolation für die Kantenposition zwischen Rasterpunkten.
      offsets[i] = Math.max(-0.5, Math.min(0.5, (before - after) / (2 * (before + after - 2 * value))));
    }
  }
  return { gx, gy, thin, offsets };
}

function photoEdgeHysteresis(thin, cols, sensitivity, weakRatio) {
  const histogram = new Uint32Array(512);
  let candidates = 0;
  let peak = 0;
  for (const value of thin) {
    if (value < 0.008) continue;
    histogram[Math.min(histogram.length - 1, Math.floor(value * 450))]++;
    candidates++;
    peak = Math.max(peak, value);
  }
  const edges = new Uint8Array(thin.length);
  if (!candidates) return edges;
  let bucket = 0;
  let seen = 0;
  while (seen + histogram[bucket] < candidates * 0.85) seen += histogram[bucket++];
  const high = Math.max(0.009, Math.min(peak * 0.94, (bucket + 0.5) / 450 * (1.65 - 1.25 * sensitivity)));
  const low = Math.max(0.004, high * weakRatio);
  const queue = new Int32Array(thin.length);
  const neighbors = [-cols - 1, -cols, -cols + 1, -1, 1, cols - 1, cols, cols + 1];
  let end = 0;
  for (let i = 0; i < thin.length; i++) {
    if (thin[i] < high) continue;
    edges[i] = 1;
    queue[end++] = i;
  }
  for (let start = 0; start < end; start++) {
    for (const offset of neighbors) {
      const next = queue[start] + offset;
      if (edges[next] || !(thin[next] >= low)) continue;
      edges[next] = 1;
      queue[end++] = next;
    }
  }
  return edges;
}

function tracePhotoEdges(edges, cols) {
  const steps = [1, cols + 1, cols, cols - 1, -1, -cols - 1, -cols, -cols + 1];
  const links = new Uint8Array(edges.length);
  const degree = new Uint8Array(edges.length);
  for (let i = 0; i < edges.length; i++) {
    if (!edges[i]) continue;
    for (let d = 0; d < steps.length; d++) {
      if (!edges[i + steps[d]]) continue;
      // An Ecken die orthogonalen Schritte einer diagonalen Abkürzung vorziehen.
      if (d % 2 && (edges[i + steps[d - 1]] || edges[i + steps[(d + 1) % steps.length]])) continue;
      links[i] |= 1 << d;
      degree[i]++;
    }
  }
  const paths = [];
  function walk(start) {
    const path = [start];
    let node = start;
    while (links[node]) {
      const d = 31 - Math.clz32(links[node] & -links[node]);
      const next = node + steps[d];
      links[node] &= ~(1 << d);
      links[next] &= ~(1 << ((d + 4) % steps.length));
      path.push(next);
      if (degree[next] !== 2) break;
      node = next;
    }
    return path;
  }
  for (let i = 0; i < links.length; i++) {
    if (degree[i] === 2) continue;
    while (links[i]) paths.push(walk(i));
  }
  for (let i = 0; i < links.length; i++) if (links[i]) paths.push(walk(i));
  return paths;
}
