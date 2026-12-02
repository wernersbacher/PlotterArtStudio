// Bügelperlen: Perlen auf einer Steckplatte (quadratisch oder sechseckig).
// Jede Perle ist ein Ring mit Loch. Gemeinsame Basis für das generative
// Werkzeug (BEAD_TOOL) und den Foto-Stil „perlen“ in foto/stile.js.

const BEAD_COLORS = ['#e63946', '#f4a261', '#e9c46a', '#2a9d8f', '#457b9d', '#1d3557'];
const BEAD_MAX_COLORS = BEAD_COLORS.length;

const BEAD_SHAPE_PARAMS = [
  { key: 'bead', type: 'select', label: 'Perle', value: 'voll',
    options: [['voll', 'Gefüllt (Spirale)'], ['ring', 'Umriss mit Loch'], ['kreis', 'Ein Kreis (Filzstift)']] },
  { key: 'hole', type: 'range', label: 'Loch', value: 45, min: 0, max: 70, step: 1, unit: '%',
    showIf: ({ bead }) => bead !== 'kreis' },
  { key: 'gap', type: 'range', label: 'Abstand zwischen Perlen', value: 8, min: 0, max: 30, step: 1, unit: '%' },
];

function beadColorParams(showIf = () => true) {
  return BEAD_COLORS.map((value, i) => ({
    key: `color${i + 1}`, type: 'color', label: `Farbe ${i + 1}`, value,
    showIf: (p) => showIf(p) && i < p.colors,
  }));
}

function beadPalette(p) {
  return Array.from({ length: p.colors }, (_, i) => p[`color${i + 1}`]);
}

// Gitter der Steckplatte, mittig im Zeichenbereich.
// count = Perlen über die Breite. hex: jede zweite Reihe um eine halbe Perle versetzt.
function beadGrid(clip, count, hex) {
  const w = clip.x1 - clip.x0;
  const h = clip.y1 - clip.y0;
  const pitch = w / (count + (hex ? 0.5 : 0));
  const rowStep = hex ? pitch * Math.sqrt(3) / 2 : pitch;
  const rows = Math.max(1, Math.floor((h - pitch) / rowStep) + 1);
  const y0 = clip.y0 + (h - (rows - 1) * rowStep) / 2;
  const cells = [];
  for (let row = 0; row < rows; row++) {
    const shift = hex && row % 2 ? pitch / 2 : 0;
    for (let col = 0; col < count; col++) {
      cells.push({ row, col, x: clip.x0 + pitch / 2 + shift + col * pitch, y: y0 + row * rowStep });
    }
  }
  return { pitch, rows, cols: count, cells };
}

// Zeichnet eine Perle. pitch = Rasterabstand, pen = Strichbreite (mm).
// Die Tinte bleibt innerhalb der Perle: Stiftmitte liegt eine halbe Strichbreite innen.
function drawBead(plot, x, y, pitch, pen, { bead, hole, gap }) {
  const outer = pitch * (1 - gap / 100) / 2;
  const inner = bead === 'kreis' ? 0 : outer * hole / 100;
  const co = Math.max(outer - pen / 2, 0.15);
  if (bead === 'kreis') {
    plot.circle(x, y, co);
    return;
  }
  const ci = inner + pen / 2;
  if (bead === 'ring') {
    plot.circle(x, y, co);
    if (inner > pen * 0.5 && co - ci > pen * 0.5) plot.circle(x, y, ci);
    return;
  }
  if (inner < pen * 0.5) {
    plot.dot(x, y, outer, pen);
    return;
  }
  if (co - ci < pen * 0.6) {
    plot.circle(x, y, Math.max((co + ci) / 2, 0.15));
    return;
  }
  // Ring von innen nach außen als Spirale, mit vollem Kreis an beiden Rändern.
  const pts = arcPoints(x, y, ci, 0, Math.PI * 2);
  const step = pen * 0.9;
  let a = 0;
  let r = ci;
  while (r < co) {
    const da = Math.min(0.5, 0.4 / r);
    a += da;
    r += (step * da) / (Math.PI * 2);
    const rr = Math.min(r, co);
    pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]);
  }
  for (const q of arcPoints(x, y, co, a, a + Math.PI * 2)) pts.push(q);
  plot.polyline(pts);
}

// Legt die Perlen farbweise auf Ebenen. beads = [{ x, y, color }], color = Index oder -1.
function plotBeads(plot, grid, beads, colors, pen, shape, background) {
  const layers = colors.map((color, i) => ({ name: `Stift ${i + 1}`, color }));
  if (background) layers.push({ name: 'Hintergrund', color: background });
  plot.layers.delete('schwarz');
  layers.forEach((layer, i) => {
    plot.layer(layer.name, layer.color);
    for (const b of beads) if (b.color === i) drawBead(plot, b.x, b.y, grid.pitch, pen, shape);
  });
  if (!plot.layers.size) plot.layer('schwarz', '#111111');
}

// ---------------------------------------------------------------------------
// Generativ: mathematische Motive, gefüllt mit Farbverläufen.

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

function beadNoise(seed) {
  const hash = (i, j) => {
    let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(seed, 2246822519);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const smooth = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const i = Math.floor(x);
    const j = Math.floor(y);
    const fx = smooth(x - i);
    const fy = smooth(y - j);
    const a = hash(i, j) + (hash(i + 1, j) - hash(i, j)) * fx;
    const b = hash(i, j + 1) + (hash(i + 1, j + 1) - hash(i, j + 1)) * fx;
    return a + (b - a) * fy;
  };
}

// Symmetrisches Zufallsmotiv aus 8×8 Pixeln (links gespiegelt nach rechts).
function beadSprite(rng) {
  const pixels = [];
  for (let y = 0; y < 8; y++) {
    const row = [];
    for (let x = 0; x < 4; x++) {
      const edge = x === 0 || y === 0 || y === 7;
      row.push(rng() < (edge ? 0.3 : 0.6));
    }
    pixels.push([...row, ...row.slice().reverse()]);
  }
  return pixels;
}

// Ein Motiv liefert für Punkte im Einheitskreis (u, v ∈ [-1, 1]) einen Wert 0..1
// oder -1 für „außerhalb“. Formen liefern als Wert den konzentrischen Abstand
// zur Mitte (0 = Mitte, 1 = Rand der Form).
function beadMotif(p, rng) {
  const n = p.points;
  const starAt = (u, v) => {
    const k = p.inner / 100;
    const alpha = Math.PI / n;
    let phi = Math.atan2(v, u) - p.rotate * Math.PI / 180 + Math.PI / 2;
    phi = ((phi % (2 * alpha)) + 2 * alpha) % (2 * alpha);
    if (phi > alpha) phi = 2 * alpha - phi;
    const bx = k * Math.cos(alpha) - 1;
    const by = k * Math.sin(alpha);
    const cross = Math.cos(phi) * by - Math.sin(phi) * bx;
    return by / cross;
  };
  const turn = (u, v) => {
    const a = -p.rotate * Math.PI / 180;
    return [u * Math.cos(a) - v * Math.sin(a), u * Math.sin(a) + v * Math.cos(a)];
  };
  const shapes = {
    stern: (u, v) => Math.hypot(u, v) <= starAt(u, v),
    herz: (u, v) => {
      [u, v] = turn(u, v);
      const x = u * 1.15;
      const y = -v * 1.15 + 0.12;
      return (x * x + y * y - 1) ** 3 - x * x * y ** 3 <= 0;
    },
    blume: (u, v) => {
      const a = Math.atan2(v, u) - p.rotate * Math.PI / 180;
      return Math.hypot(u, v) <= 0.35 + 0.65 * Math.abs(Math.cos(n * a / 2));
    },
    raute: (u, v) => {
      [u, v] = turn(u, v);
      return Math.abs(u) * 1.25 + Math.abs(v) <= 1.1;
    },
  };
  if (shapes[p.motif]) {
    const inside = shapes[p.motif];
    // Kleinster Maßstab s, bei dem der Punkt noch in der Form liegt.
    return (u, v) => {
      if (!inside(u, v)) return -1;
      let lo = 0;
      let hi = 1;
      for (let i = 0; i < 12; i++) {
        const s = (lo + hi) / 2;
        if (inside(u / s, v / s)) hi = s;
        else lo = s;
      }
      return hi;
    };
  }
  if (p.motif === 'mandala') {
    return (u, v) => {
      const r = Math.hypot(u, v);
      if (r > 1) return -1;
      const a = Math.atan2(v, u) - p.rotate * Math.PI / 180;
      return 0.5 + 0.5 * Math.cos(2 * Math.PI * r * 3 + 1.4 * Math.cos(n * a) * Math.min(1, r * 3));
    };
  }
  if (p.motif === 'spirale') {
    return (u, v) => {
      const r = Math.hypot(u, v);
      if (r > 1) return -1;
      const a = Math.atan2(v, u) / (2 * Math.PI) + 0.5;
      const f = a * n + r * 3;
      return f - Math.floor(f);
    };
  }
  // Pixelmotiv
  const sprite = beadSprite(rng);
  return (u, v) => {
    const x = Math.floor((u + 1) * 4);
    const y = Math.floor((v + 1) * 4);
    if (x < 0 || x > 7 || y < 0 || y > 7 || !sprite[y][x]) return -1;
    return (v + 1) / 2;
  };
}

const BEAD_TOOL = {
  id: 'perlen',
  title: 'Bügelperlen',
  icon: '◌',
  info: 'Mathematische Motive auf einer Steckplatte, gefüllt mit Farbverläufen. Jede Perle ist ein Ring mit Loch, je Farbe ein Stift.',
  settingsTitle: 'Perlenmotiv',
  usesPenWidth: true,
  params: [
    { key: 'motif', type: 'select', label: 'Motiv', value: 'stern',
      options: [['stern', 'Stern'], ['herz', 'Herz'], ['blume', 'Blume'], ['raute', 'Raute'], ['mandala', 'Mandala'], ['spirale', 'Spirale'], ['sprite', 'Pixelmotiv (Seed)']] },
    { key: 'points', type: 'range', label: 'Zacken', value: 5, min: 3, max: 12, step: 1,
      showIf: ({ motif }) => ['stern', 'blume', 'mandala', 'spirale'].includes(motif) },
    { key: 'inner', type: 'range', label: 'Innenradius', value: 45, min: 15, max: 90, step: 1, unit: '%',
      showIf: ({ motif }) => motif === 'stern' },
    { key: 'rotate', type: 'range', label: 'Drehung', value: 0, min: 0, max: 360, step: 1, unit: '°',
      showIf: ({ motif }) => motif !== 'sprite' },
    { key: 'size', type: 'range', label: 'Motivgröße', value: 92, min: 30, max: 140, step: 1, unit: '%' },
    { key: 'grid', type: 'select', label: 'Steckplatte', value: 'quadrat', options: [['quadrat', 'Quadratisch'], ['hex', 'Sechseckig']] },
    { key: 'count', type: 'range', label: 'Perlen über die Breite', value: 29, min: 8, max: 90, step: 1 },
    { key: 'fill', type: 'select', label: 'Verlauf', value: 'form',
      options: [['form', 'Entlang der Form'], ['radial', 'Radial'], ['linear', 'Linear'], ['winkel', 'Um die Mitte'], ['rauschen', 'Wolkig (Seed)']] },
    { key: 'angle', type: 'range', label: 'Verlaufsrichtung', value: 90, min: 0, max: 180, step: 1, unit: '°',
      showIf: ({ fill }) => fill === 'linear' },
    { key: 'bands', type: 'range', label: 'Wiederholungen', value: 1, min: 1, max: 6, step: 1 },
    { key: 'dither', type: 'select', label: 'Übergänge', value: 'raster',
      options: [['stufen', 'Harte Stufen'], ['raster', 'Gerastert'], ['streuen', 'Gestreut (Seed)']] },
    { key: 'colors', type: 'range', label: 'Anzahl Farben', value: 4, min: 1, max: BEAD_MAX_COLORS, step: 1 },
    ...beadColorParams(),
    { key: 'background', type: 'check', label: 'Hintergrund mit Perlen füllen', value: false },
    { key: 'bgColor', type: 'color', label: 'Hintergrundfarbe', value: '#a8dadc', showIf: ({ background }) => background },
    ...BEAD_SHAPE_PARAMS,
  ],
  filename: ({ motif, count }) => `perlen-${motif}-${count}.svg`,
  render: renderBeadMotif,
};

function renderBeadMotif(page, seed, p) {
  const { width, height, margin, nib } = page;
  const plot = new Plot(width, height, margin);
  const rng = makeRng(seed);
  const grid = beadGrid(plot.clip, p.count, p.grid === 'hex');
  const cx = (plot.clip.x0 + plot.clip.x1) / 2;
  const cy = (plot.clip.y0 + plot.clip.y1) / 2;
  const half = Math.min(plot.clip.x1 - plot.clip.x0, plot.clip.y1 - plot.clip.y0) / 2;
  const scale = half * p.size / 100;
  const motif = beadMotif(p, rng);
  const noise = beadNoise(seed);
  const dir = p.angle * Math.PI / 180;
  const colors = beadPalette(p);
  const beads = [];
  for (const cell of grid.cells) {
    const u = (cell.x - cx) / scale;
    const v = (cell.y - cy) / scale;
    const m = motif(u, v);
    if (m < 0) {
      if (p.background) beads.push({ x: cell.x, y: cell.y, color: colors.length });
      continue;
    }
    const r = Math.min(1, Math.hypot(u, v));
    let t = {
      form: m,
      radial: r,
      linear: 0.5 + 0.5 * Math.max(-1, Math.min(1, (u * Math.cos(dir) + v * Math.sin(dir)) / 1.2)),
      winkel: Math.atan2(v, u) / (2 * Math.PI) + 0.5,
      rauschen: Math.min(1, Math.max(0, (noise(u * 1.6 + 7, v * 1.6 + 3) - 0.2) / 0.6)),
    }[p.fill];
    if (p.fill === 'form' && ['mandala', 'spirale', 'sprite'].includes(p.motif)) t = m;
    // Wiederholungen hin und zurück, damit keine harten Sprünge entstehen.
    const f = t * p.bands;
    t = Math.floor(f) % 2 ? 1 - (f - Math.floor(f)) : f - Math.floor(f);
    const pos = t * (colors.length - 1);
    let index;
    if (p.dither === 'stufen') index = Math.round(pos);
    else if (p.dither === 'raster') index = Math.floor(pos + BAYER4[(cell.row % 4) * 4 + (cell.col % 4)]);
    else index = Math.floor(pos + rng());
    beads.push({ x: cell.x, y: cell.y, color: Math.max(0, Math.min(colors.length - 1, index)) });
  }
  plotBeads(plot, grid, beads, colors, nib, p, p.background ? p.bgColor : null);
  return plot;
}

// ---------------------------------------------------------------------------
// Foto: Zellfarben auf eine Perlenpalette reduzieren.

function beadLab([r, g, b]) {
  const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const R = lin(r);
  const G = lin(g);
  const B = lin(b);
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.9505);
  const y = f(0.2126 * R + 0.7152 * G + 0.0722 * B);
  const z = f((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.089);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

function beadHexRgb(hex) {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
}

function beadRgbHex(rgb) {
  return `#${rgb.map((c) => Math.round(Math.min(1, Math.max(0, c)) * 255).toString(16).padStart(2, '0')).join('')}`;
}

function beadDistance(a, b) {
  return (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
}

// k-means in Lab auf den Zellfarben. fixed = Farben, die feststehen (Papier).
function beadKMeans(samples, k, fixed, rng) {
  const labs = samples.map(beadLab);
  const centers = fixed.map(beadLab);
  const free = [];
  while (free.length < k && free.length < labs.length) {
    const dist = labs.map((l) => Math.min(...[...centers, ...free].map((c) => beadDistance(l, c)), 1e9));
    const total = dist.reduce((a, b) => a + b, 0);
    if (!total) break;
    let pick = rng() * total;
    let i = 0;
    while (i < dist.length - 1 && (pick -= dist[i]) > 0) i++;
    free.push(labs[i].slice());
  }
  const rgbSums = free.map(() => [0, 0, 0, 0]);
  for (let iter = 0; iter < 12; iter++) {
    const sums = free.map(() => [0, 0, 0, 0]);
    rgbSums.forEach((s) => s.fill(0));
    labs.forEach((l, i) => {
      let best = -1;
      let bestD = Infinity;
      centers.forEach((c) => { bestD = Math.min(bestD, beadDistance(l, c)); });
      free.forEach((c, j) => {
        const d = beadDistance(l, c);
        if (d < bestD) { bestD = d; best = j; }
      });
      if (best < 0) return;
      for (let c = 0; c < 3; c++) {
        sums[best][c] += l[c];
        rgbSums[best][c] += samples[i][c];
      }
      sums[best][3]++;
      rgbSums[best][3]++;
    });
    free.forEach((c, j) => {
      if (sums[j][3]) for (let d = 0; d < 3; d++) c[d] = sums[j][d] / sums[j][3];
    });
  }
  return rgbSums.filter((s) => s[3]).map((s) => [s[0] / s[3], s[1] / s[3], s[2] / s[3]]);
}

const BEAD_PHOTO_STYLE = {
  id: 'perlen-foto',
  usesPenWidth: () => true,
  title: 'Bügelperlen',
  info: 'Das Foto wird auf eine Steckplatte gerastert und auf wenige Perlenfarben reduziert. Je Farbe ein Stift; helle Stellen können als Papier frei bleiben.',
  params: [
    { key: 'count', type: 'range', label: 'Perlen über die Breite', value: 40, min: 10, max: 120, step: 1 },
    { key: 'grid', type: 'select', label: 'Steckplatte', value: 'quadrat', options: [['quadrat', 'Quadratisch'], ['hex', 'Sechseckig']] },
    { key: 'colors', type: 'range', label: 'Anzahl Farben', value: 4, min: 1, max: BEAD_MAX_COLORS, step: 1 },
    { key: 'palette', type: 'select', label: 'Palette', value: 'auto', options: [['auto', 'Aus dem Foto'], ['eigen', 'Eigene Stiftfarben']] },
    ...beadColorParams(({ palette }) => palette === 'eigen'),
    { key: 'paper', type: 'check', label: 'Helle Stellen frei lassen (Papier)', value: true },
    { key: 'dither', type: 'select', label: 'Übergänge', value: 'fs', options: [['aus', 'Nächste Farbe'], ['fs', 'Fehlerstreuung']] },
    ...BEAD_SHAPE_PARAMS,
    { key: 'pre', label: 'Vorverarbeitung verwenden', type: 'check', value: false },
    { key: 'seed', label: 'Seed', type: 'seed', value: 1 },
  ],
  generate(plot, img, p, rng) {
    const grid = beadGrid(plot.clip, p.count, p.grid === 'hex');
    const samples = grid.cells.map((cell) => img.rgbAvg(cell.x, cell.y, grid.pitch / 2));
    const paper = p.paper ? [[1, 1, 1]] : [];
    let palette = p.palette === 'eigen'
      ? beadPalette(p).map(beadHexRgb)
      : beadKMeans(samples, p.colors, paper, rng);
    // Hell nach dunkel sortieren; die Ebenen heißen Stift 1, 2, …
    palette.sort((a, b) => beadLab(b)[0] - beadLab(a)[0]);
    const choices = [...palette, ...paper];
    const labs = choices.map(beadLab);
    const nearest = (rgb) => {
      const l = beadLab(rgb);
      let best = 0;
      labs.forEach((c, i) => { if (beadDistance(l, c) < beadDistance(l, labs[best])) best = i; });
      return best;
    };
    const work = samples.map((s) => s.slice());
    const at = (row, col) => (row < grid.rows && col >= 0 && col < grid.cols ? work[row * grid.cols + col] : null);
    const beads = [];
    grid.cells.forEach((cell, i) => {
      const rgb = work[i].map((c) => Math.min(1, Math.max(0, c)));
      const index = nearest(rgb);
      if (p.dither === 'fs') {
        const err = rgb.map((c, j) => c - choices[index][j]);
        for (const [dr, dc, w] of [[0, 1, 7], [1, -1, 3], [1, 0, 5], [1, 1, 1]]) {
          const target = at(cell.row + dr, cell.col + dc);
          if (target) for (let j = 0; j < 3; j++) target[j] += err[j] * w / 16;
        }
      }
      if (index < palette.length) beads.push({ x: cell.x, y: cell.y, color: index });
    });
    plotBeads(plot, grid, beads, palette.map(beadRgbHex), p.pen, p);
  },
};
