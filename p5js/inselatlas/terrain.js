function islandTerrain(size, roughness, rng) {
  const noise = terrainNoise(rng);
  const between = (min, max) => min + rng() * (max - min);
  const side = rng() < 0.5 ? -1 : 1;
  // Ein Rücken mit versetzten Flanken und einer schmalen Landzunge.
  const lobes = [
    terrainLobe(-0.65, between(-0.16, 0.1), between(0.35, 0.55), between(0.19, 0.39), between(-0.45, 0.24)),
    terrainLobe(-0.27, between(-0.2, 0.14), between(0.45, 0.59), between(0.30, 0.53), between(-0.42, 0.35)),
    terrainLobe(0.25, between(-0.13, 0.16), between(0.39, 0.53), between(0.30, 0.57), between(-0.38, 0.38)),
    terrainLobe(0.67, between(-0.18, 0.19), between(0.32, 0.51), between(0.14, 0.33), between(-0.58, 0.35)),
    terrainLobe(between(-0.53, 0.35), side * between(0.24, 0.46), between(0.30, 0.49), between(0.095, 0.21), side * between(0.65, 1.11)),
  ];
  const peaks = lobes.slice(0, 4).map(({ x, y }, i) => ({
    ...terrainLobe(x + between(-0.10, 0.10), y + between(-0.13, 0.13), between(0.15, 0.27), between(0.10, 0.21), between(-0.9, 0.9)),
    height: between(0.20, i % 2 === 0 ? 0.62 : 0.86),
  }));
  const skerries = Array.from({ length: 5 }, (_, i) => terrainLobe(
    (i < 3 ? 1 : -1) * between(0.91, 1.29), between(-0.34, 0.37),
    between(0.045, 0.13), between(0.033, 0.077), between(-0.9, 0.9),
  ));

  const step = 0.56;
  const x0 = -size * 1.57;
  const y0 = -size * 1.16;
  const columns = Math.ceil(-2 * x0 / step) + 1;
  const rows = Math.ceil(-2 * y0 / step) + 1;
  const values = new Float32Array(columns * rows);
  let peak = 0;
  for (let j = 0; j < rows; j++) {
    const v = (y0 + j * step) / size;
    for (let i = 0; i < columns; i++) {
      const u = (x0 + i * step) / size;
      const x = u + (0.12 + 0.17 * roughness) * noise(u * 2.3 + 9, v * 3.1 + 3);
      const y = v + (0.17 + 0.18 * roughness) * noise(u * 3.8 - 7, v * 2.8 + 14);
      let shore = -Infinity;
      for (const lobe of lobes) {
        const slope = 1 - Math.sqrt(lobeDistance(lobe, x, y));
        shore = Math.max(shore, slope) + Math.max(0, 0.32 - Math.abs(shore - slope)) ** 2 / 1.28;
      }
      const channels = noise(u * 9 + 12, v * 12 - 5);
      const crags = noise(u * 25 - 22, v * 31 + 9);
      const coast = shore + (0.12 + 0.33 * roughness) * channels + (0.04 + 0.18 * roughness) * crags;
      let height = coast * 0.22;
      if (coast > 0) {
        let summit = 0;
        for (const ridge of peaks) summit += ridge.height * Math.exp(-1.6 * lobeDistance(ridge, x, y));
        height += Math.min(1, coast * 2.6) * (0.15 * Math.max(0, shore) + 0.68 * summit);
      }
      for (const skerry of skerries) {
        const rock = (0.50 + roughness * 0.60 - lobeDistance(skerry, u + 0.027 * crags, v + 0.024 * channels)) * 0.055;
        height = Math.max(height, rock);
      }
      if (!i || !j || i === columns - 1 || j === rows - 1) height = Math.min(height, -0.01);
      values[j * columns + i] = height * size;
      peak = Math.max(peak, height * size);
    }
  }
  return { values, columns, rows, x0, y0, step, peak };
}

function terrainLobe(x, y, length, width, angle) {
  return { x, y, cos: Math.cos(angle), sin: Math.sin(angle), length, width };
}

function lobeDistance(lobe, x, y) {
  const dx = x - lobe.x;
  const dy = y - lobe.y;
  const u = (dx * lobe.cos + dy * lobe.sin) / lobe.length;
  const v = (dy * lobe.cos - dx * lobe.sin) / lobe.width;
  return u * u + v * v;
}

function terrainNoise(rng) {
  const values = Float32Array.from({ length: 64 * 64 }, () => rng() * 2 - 1);
  const at = (x, y) => values[(y & 63) * 64 + (x & 63)];
  return (x, y) => {
    const i = Math.floor(x);
    const j = Math.floor(y);
    const u = x - i;
    const v = y - j;
    const tx = u * u * (3 - 2 * u);
    const ty = v * v * (3 - 2 * v);
    const lo = at(i, j) * (1 - tx) + at(i + 1, j) * tx;
    const hi = at(i, j + 1) * (1 - tx) + at(i + 1, j + 1) * tx;
    return lo * (1 - ty) + hi * ty;
  };
}

// Marching Squares. Rasterkanten dienen als IDs, damit sich die Segmente zu
// geschlossenen Pfaden verbinden lassen, ohne Koordinaten vergleichen zu müssen.
function terrainContours({ values, columns, rows, x0, y0, step }, level) {
  const edges = new Map();
  const vertex = (index, stride) => {
    const key = index * 2 + Number(stride !== 1);
    if (edges.has(key)) return edges.get(key);
    const fraction = (level - values[index]) / (values[index + stride] - values[index]);
    const node = {
      point: [
        x0 + (index % columns + (stride === 1 ? fraction : 0)) * step,
        y0 + (Math.floor(index / columns) + (stride === 1 ? 0 : fraction)) * step,
      ],
      links: [],
    };
    edges.set(key, node);
    return node;
  };
  const connect = (a, b) => {
    a.links.push(b);
    b.links.push(a);
  };

  for (let y = 0; y < rows - 1; y++) {
    for (let x = 0; x < columns - 1; x++) {
      const i = y * columns + x;
      const a = values[i] - level;
      const b = values[i + 1] - level;
      const c = values[i + columns + 1] - level;
      const d = values[i + columns] - level;
      const top = (a > 0) !== (b > 0);
      const right = (b > 0) !== (c > 0);
      const bottom = (d > 0) !== (c > 0);
      const left = (a > 0) !== (d > 0);
      if (!(top || right || bottom || left)) continue;

      const crossings = [];
      if (top) crossings.push(vertex(i, 1));
      if (right) crossings.push(vertex(i + 1, columns));
      if (bottom) crossings.push(vertex(i + columns, 1));
      if (left) crossings.push(vertex(i, columns));

      if (crossings.length === 2) {
        connect(crossings[0], crossings[1]);
      } else if (a * c >= b * d) {
        connect(crossings[0], crossings[1]);
        connect(crossings[2], crossings[3]);
      } else {
        connect(crossings[0], crossings[3]);
        connect(crossings[1], crossings[2]);
      }
    }
  }

  const contours = [];
  for (const start of edges.values()) {
    if (start.visited) continue;
    const ring = [];
    let node = start;
    while (node && !node.visited) {
      ring.push(node.point);
      node.visited = true;
      node = node.links.find(next => !next.visited);
    }
    if (ring.length >= 5) contours.push(ring);
  }
  return contours;
}

function ringArea(ring) {
  let twice = 0;
  for (const [i, [x, y]] of ring.entries()) {
    const [nextX, nextY] = ring[(i + 1) % ring.length];
    twice += x * nextY - y * nextX;
  }
  return Math.abs(twice) / 2;
}
