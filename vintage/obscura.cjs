const { inflateSync } = require('node:zlib');

// The Commons scan is a non-interlaced, 4-bit indexed PNG. Decode it at a
// smaller size by area averaging so the original engraving survives reduction.
function grayscaleScan(png, crop, width, height) {
  if (png.readUInt32BE(0) !== 0x89504e47 || png.readUIntBE(24, 5) !== 0x0403000000) {
    throw new Error('Expected the indexed Camera obscura PNG from Wikimedia Commons');
  }
  const stride = Math.ceil(png.readUInt32BE(16) / 2);
  const rasterHeight = png.readUInt32BE(20);
  const chunks = [];
  let palette;
  for (let offset = 8; offset < png.length;) {
    const length = png.readUInt32BE(offset);
    const type = png.toString('ascii', offset + 4, offset + 8);
    const data = png.subarray(offset + 8, offset + 8 + length);
    if (type === 'PLTE') palette = Array.from({ length: length / 3 }, (_, i) => data[i * 3] * 0.2126 + data[i * 3 + 1] * 0.7152 + data[i * 3 + 2] * 0.0722);
    if (type === 'IDAT') chunks.push(data);
    offset += length + 12;
  }
  const data = inflateSync(Buffer.concat(chunks));
  const values = new Float64Array(width * height);
  const samples = new Uint16Array(values.length);
  const [left, top, cropWidth, cropHeight] = crop;
  let previous = new Uint8Array(stride);
  let row = new Uint8Array(stride);
  for (let y = 0; y < Math.min(rasterHeight, top + cropHeight); y++) {
    const start = y * (stride + 1);
    const filter = data[start];
    for (let x = 0; x < stride; x++) {
      const a = x ? row[x - 1] : 0;
      const b = previous[x];
      const c = x ? previous[x - 1] : 0;
      let predictor = 0;
      if (filter === 1) predictor = a;
      if (filter === 2) predictor = b;
      if (filter === 3) predictor = (a + b) >> 1;
      if (filter === 4) {
        const pa = Math.abs(b - c);
        const pb = Math.abs(a - c);
        const pc = Math.abs(a + b - 2 * c);
        predictor = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      row[x] = data[start + x + 1] + predictor;
    }
    if (y >= top) {
      const line = Math.floor((y - top) * height / cropHeight) * width;
      for (let x = left; x < left + cropWidth; x++) {
        const i = line + Math.floor((x - left) * width / cropWidth);
        const packed = row[x >> 1];
        values[i] += 255 - palette[x % 2 ? packed & 15 : packed >> 4];
        samples[i]++;
      }
    }
    [previous, row] = [row, previous];
  }
  return Uint8Array.from(values, (value, i) => Math.round(value / samples[i]));
}

// Zhang–Suen thinning gives the pen a centerline for the engraved strokes.
function thinInk(gray, tone, width, height) {
  const ink = Uint8Array.from(gray, (value, i) => {
    const localTone = tone[i];
    return Number(value > 96 && (localTone < 130 || value - localTone > 44));
  });
  const offset = [-width, 1 - width, 1, 1 + width, width, width - 1, -1, -width - 1];
  let changed;
  do {
    changed = false;
    for (let pass = 0; pass < 2; pass++) {
      const remove = [];
      for (let y = 1; y < height - 1; y++) {
        for (let x = 1; x < width - 1; x++) {
          const i = y * width + x;
          if (!ink[i]) continue;
          const p = offset.map((step) => ink[i + step]);
          const neighbors = p.reduce((sum, value) => sum + value, 0);
          if (neighbors < 2 || neighbors > 6) continue;
          const transitions = p.reduce((sum, value, j) => sum + Number(!value && p[(j + 1) % 8]), 0);
          if (transitions !== 1) continue;
          const [n, , e, , s, , w] = p;
          if (pass === 0 ? (n && e && s) || (e && s && w) : (n && e && w) || (n && s && w)) continue;
          remove.push(i);
        }
      }
      for (const i of remove) ink[i] = 0;
      changed ||= remove.length > 0;
    }
  } while (changed);
  return ink;
}

function simplifyStroke(points, tolerance) {
  if (points.length <= 2) return points;
  const [ax, ay] = points[0];
  const [bx, by] = points.at(-1);
  const dx = bx - ax;
  const dy = by - ay;
  const span = dx ** 2 + dy ** 2;
  let max = tolerance ** 2;
  let split = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const [x, y] = points[i];
    const t = span ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / span)) : 0;
    const distance = (x - (ax + t * dx)) ** 2 + (y - (ay + t * dy)) ** 2;
    if (distance > max) {
      max = distance;
      split = i;
    }
  }
  if (!split) return [points[0], points.at(-1)];
  const first = simplifyStroke(points.slice(0, split + 1), tolerance);
  const last = simplifyStroke(points.slice(split), tolerance);
  return first.slice(0, -1).concat(last);
}

function traceInk(ink, width, height) {
  const offsets = [-width, 1 - width, 1, 1 + width, width, width - 1, -1, -width - 1];
  const links = new Uint8Array(ink.length);
  const degree = new Uint8Array(ink.length);
  const visited = new Uint8Array(ink.length);
  for (let i = width + 1; i < width * (height - 1) - 1; i++) {
    if (!ink[i] || i % width === 0 || i % width === width - 1) continue;
    offsets.forEach((offset, direction) => {
      if (!ink[i + offset]) return;
      if (direction % 2 && (ink[i + offsets[direction - 1]] || ink[i + offsets[(direction + 1) % 8]])) return;
      links[i] |= 1 << direction;
      degree[i]++;
    });
  }

  const paths = [];
  const turns = [0, -1, 1, -2, 2, -3, 3, 4];
  // Follow the straightest remaining branch through junctions to keep longer
  // pen strokes. Trace endpoints before taking care of closed loops.
  for (const endpoints of [true, false]) {
    for (let start = 0; start < ink.length; start++) {
      if ((degree[start] === 1) !== endpoints || !links[start]) continue;
      for (let first = 0; first < 8; first++) {
        if (!(links[start] & ~visited[start] & (1 << first))) continue;
        let current = start;
        let direction = first;
        let length = 0;
        const points = [current];
        while (direction >= 0) {
          const next = current + offsets[direction];
          visited[current] |= 1 << direction;
          visited[next] |= 1 << ((direction + 4) % 8);
          length++;
          const open = links[next] & ~visited[next];
          const following = open ? turns.map((turn) => (direction + turn + 8) % 8).find((option) => open & (1 << option)) : -1;
          if (following !== direction) points.push(next);
          current = next;
          direction = following;
        }
        if (length >= 7) {
          const vertices = simplifyStroke(points.map((i) => [i % width, Math.floor(i / width)]), 1.15);
          let pathLength = 0;
          for (let i = 1; i < vertices.length; i++) {
            pathLength += Math.hypot(vertices[i][0] - vertices[i - 1][0], vertices[i][1] - vertices[i - 1][1]);
          }
          paths.push({ d: `M${vertices.map(([x, y]) => `${x} ${y}`).join('L')}`, length: pathLength });
        }
      }
    }
  }
  return paths;
}

function smoothTone(gray, width, height) {
  const output = new Uint8Array(gray.length);
  for (let y = 2; y < height - 2; y++) {
    for (let x = 2; x < width - 2; x++) {
      let sum = 0;
      for (let dy = -2; dy <= 2; dy++) {
        const row = (y + dy) * width + x;
        for (let dx = -2; dx <= 2; dx++) sum += gray[row + dx];
      }
      output[y * width + x] = sum / 25;
    }
  }
  return output;
}

function hatch(tone, width, height, spacing, threshold) {
  // Parallel diagonal runs with a minimum pen move.
  const paths = [];
  for (let offset = -height; offset < width; offset += spacing) {
    const first = Math.max(2, 2 - offset);
    const last = Math.min(height - 3, width - 3 - offset);
    let start = -1;
    for (let y = first; y <= last + 1; y++) {
      const x = offset + y;
      if (y <= last && tone[y * width + x] >= threshold) {
        if (start < 0) start = y;
      } else if (start >= 0) {
        if (y - start >= 7) {
          paths.push({
            d: `M${offset + start} ${start}L${x - 1} ${y - 1}`,
            row: (offset + height) / spacing,
            length: (y - 1 - start) * Math.SQRT2,
          });
        }
        start = -1;
      }
    }
  }
  return paths;
}

function obscura(png) {
  const width = 684;
  const height = 1146;
  const gray = grayscaleScan(png, [185, 136, 3180, 5328], width, height);
  // Mask the engraving's page border and captions. The SVG sheet supplies its own.
  gray.fill(0, 0, 27 * width);
  gray.fill(0, 1072 * width);
  for (let y = 27; y < 1072; y++) {
    const row = y * width;
    gray.fill(0, row, row + 12);
    gray.fill(0, row + 660, row + width);
  }
  const tone = smoothTone(gray, width, height);
  const hatchStep = 8;
  return {
    outlines: traceInk(thinInk(gray, tone, width, height), width, height),
    shading: hatch(tone, width, height, hatchStep, 92),
    hatchSpacing: hatchStep / Math.SQRT2,
  };
}

module.exports = { obscura };
