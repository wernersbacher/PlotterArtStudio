// Flow Field: Linien folgen einem Perlin-Noise-Vektorfeld.
// Linien halten einen Mindestabstand (dSep), damit sich beim Plotten nichts
// übereinanderlegt und die Tinte nicht verläuft.

plotSketch({
  name: 'flowfield',
  width: 200,
  height: 200,
  generate(plot, { random, noise, TWO_PI }) {
    const scale = 0.008; // Zoom des Noise-Feldes
    const turns = random(1.5, 3); // wie stark sich die Richtung dreht
    const step = 0.5; // Schrittweite in mm
    const dSep = 1.4; // Mindestabstand zwischen Linien in mm
    const maxSteps = 500;
    const { x0, y0, x1, y1 } = plot.clip;

    const grid = new Map();
    const cellKey = (cx, cy) => cx * 100000 + cy;

    const tooClose = (x, y, id) => {
      const cx = Math.floor(x / dSep);
      const cy = Math.floor(y / dSep);
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          const cell = grid.get(cellKey(cx + dx, cy + dy));
          if (!cell) continue;
          for (const p of cell) {
            if (p[2] !== id && (p[0] - x) ** 2 + (p[1] - y) ** 2 < dSep * dSep) return true;
          }
        }
      }
      return false;
    };

    const add = (x, y, id) => {
      const k = cellKey(Math.floor(x / dSep), Math.floor(y / dSep));
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push([x, y, id]);
    };

    const trace = (x, y, dir, id) => {
      const pts = [];
      for (let i = 0; i < maxSteps; i++) {
        const a = noise(x * scale, y * scale) * TWO_PI * turns;
        x += Math.cos(a) * step * dir;
        y += Math.sin(a) * step * dir;
        if (x < x0 || x > x1 || y < y0 || y > y1 || tooClose(x, y, id)) break;
        pts.push([x, y]);
      }
      return pts;
    };

    for (let id = 0; id < 6000; id++) {
      const x = random(x0, x1);
      const y = random(y0, y1);
      if (tooClose(x, y, -1)) continue;
      const back = trace(x, y, -1, id).reverse();
      const fwd = trace(x, y, 1, id);
      const pts = [...back, [x, y], ...fwd];
      if (pts.length < 20) continue;
      for (const p of pts) add(p[0], p[1], id);
      plot.polyline(pts);
    }
  },
});
