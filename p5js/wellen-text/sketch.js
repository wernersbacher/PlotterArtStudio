// Wellen + Text als Relief: Die Linien liegen auf einer "Wasserfläche", die
// leicht perspektivisch nach hinten kippt. Ein Text wird als Höhenkarte von unten
// hineingeschoben und hebt die Linien an. Verdeckte Linienteile werden entfernt
// (Horizont-Verfahren: von vorne nach hinten zeichnen, nur was über allen
// vorderen Linien liegt, bleibt sichtbar). Dadurch wirkt der Text plastisch.
//
// Text: ?text=HALLO in der URL (Zeilenumbruch mit |) oder Taste t.

const params = new URLSearchParams(location.search);
let TEXT = params.get('text') || 'PLOT|ART';

plotSketch({
  name: 'wellen-text',
  width: 200,
  height: 200,
  onKey(k) {
    if (k !== 't') return false;
    const t = prompt('Text (Zeilenumbruch mit |):', TEXT);
    if (!t) return false;
    TEXT = t;
    const p = new URLSearchParams(location.search);
    p.set('text', TEXT);
    history.replaceState(null, '', `?${p}`);
    return true;
  },
  generate(plot, { random, floor, createGraphics, BOLD, CENTER, BLUR }, { text = TEXT }) {
    const { x0, y0, x1, y1 } = plot.clip;
    const cx = (x0 + x1) / 2;

    // --- Parameter ---
    const lines = 140; // Anzahl Linien (Tiefe)
    const step = 0.4; // Abtastung entlang der Linie in mm
    const persp = 0.72; // Maßstab der hintersten Linie (1 = keine Perspektive)
    const relief = random(5, 8); // Höhe des Texts in mm (vorne)
    const soft = random(0.6, 1.4); // Weichheit der Kanten (Blur in mm)
    const calm = 0.75; // wie stark der Text die Wellen glättet (0..1)
    const depth = (y1 - y0) * 1.4; // Tiefe der Fläche in mm (für die Wellen)

    // --- Höhenkarte des Texts (Bodenkoordinaten: u in mm, v in 0..1) ---
    const uMin = cx - (cx - x0) / persp; // hinten ist die Fläche breiter sichtbar
    const uMax = cx + (x1 - cx) / persp;
    const res = 2; // Pixel pro mm
    const W = Math.ceil((uMax - uMin) * res);
    const H = Math.ceil(depth * res);
    const g = createGraphics(W, H);
    g.pixelDensity(1);
    g.background(0);
    g.fill(255);
    g.noStroke();
    g.textFont('Arial Black'); // p5 setzt den Namen in Anführungszeichen, daher keine Liste
    g.textStyle(BOLD);
    g.textAlign(CENTER, CENTER);
    const rows = text.split('|');
    g.textSize(100);
    const widest = Math.max(...rows.map((r) => g.textWidth(r)));
    // Breite: ca. 85 % des sichtbaren Bereichs vorne; Höhe: in der Tiefe gestreckt,
    // damit der Text nach der perspektivischen Stauchung normal proportioniert wirkt.
    const targetW = ((x1 - x0) * 0.85 * res) / (persp + (1 - persp) * 0.55); // Perspektive ausgleichen
    const stretch = 2.4;
    let size = (100 * targetW) / widest;
    size = Math.min(size, (H * 0.8) / (rows.length * 1.05 * stretch));
    g.textSize(size);
    g.textLeading(size * 1.05);
    g.push();
    g.translate(W / 2, H * 0.55);
    g.scale(1, stretch);
    g.text(rows.join('\n'), 0, 0);
    g.pop();
    g.filter(BLUR, soft * res);
    g.loadPixels();
    const px = g.pixels;
    g.remove();

    const height = (u, v) => {
      const fx = (u - uMin) * res;
      const fy = v * (H - 1);
      const ix = Math.floor(fx);
      const iy = Math.floor(fy);
      if (ix < 0 || iy < 0 || ix >= W - 1 || iy >= H - 1) return 0;
      const tx = fx - ix;
      const ty = fy - iy;
      const at = (x, y) => px[4 * (y * W + x)] / 255;
      const a = at(ix, iy) * (1 - tx) + at(ix + 1, iy) * tx;
      const b = at(ix, iy + 1) * (1 - tx) + at(ix + 1, iy + 1) * tx;
      const raw = a * (1 - ty) + b * ty;
      // Plateau mit steilen Flanken statt runder Hügel -> wirkt wie extrudiert
      const k = Math.min(1, Math.max(0, (raw - 0.25) / 0.5));
      return k * k * (3 - 2 * k);
    };

    // --- Wellen (wie im Sketch "wellen", aber in Bodenkoordinaten) ---
    const centers = [];
    const n = floor(random(2, 5));
    for (let i = 0; i < n; i++) {
      centers.push({
        u: random(uMin, uMax),
        w: random(0, depth),
        freq: random(0.15, 0.35),
        amp: random(1.2, 2.8),
        fall: random(40, 90),
      });
    }
    const ripple = (u, w) => {
      let d = 0;
      for (const c of centers) {
        const r = Math.hypot(u - c.u, w - c.w);
        d += Math.sin(r * c.freq) * c.amp * Math.exp(-r / c.fall);
      }
      return d;
    };

    // --- Perspektive: v = 0 hinten (oben), v = 1 vorne (unten) ---
    const yBack = y0 + relief * persp + 4; // Platz für das Relief der hintersten Linien
    const yFront = y1 - 4;
    // Bildschirm-y der Grundlinie: hinten dichter, vorne weiter (echte Perspektive ~ 1/z)
    const zFar = 1 / persp;
    const baseY = (v) => {
      const z = zFar + (1 - zFar) * v; // z von zFar (hinten) bis 1 (vorne)
      const s = 1 / z;
      return yBack + ((s - persp) / (1 - persp)) * (yFront - yBack);
    };

    // --- Linien von vorne nach hinten mit Horizont-Puffer ---
    const N = Math.floor((x1 - x0) / step) + 1;
    const horizon = new Float64Array(N).fill(1e9);

    for (let j = lines; j >= 0; j--) {
      const v = j / lines;
      const s = 1 / (zFar + (1 - zFar) * v);
      const by = baseY(v);
      const w = v * depth;
      const ys = new Float64Array(N);
      for (let i = 0; i < N; i++) {
        const xs = x0 + i * step;
        const u = cx + (xs - cx) / s; // Bildschirm-x -> Boden-u
        const h = height(u, v);
        const dz = h * relief + ripple(u, w) * (1 - calm * h);
        ys[i] = by - dz * s;
      }

      // sichtbare Teilstücke: y oberhalb (kleiner) als der Horizont
      let cur = null;
      const flush = () => {
        if (cur && cur.length >= 2) plot.polyline(cur);
        cur = null;
      };
      for (let i = 0; i < N; i++) {
        const xs = x0 + i * step;
        const vis = ys[i] < horizon[i] - 0.05;
        if (i > 0) {
          const prevVis = ys[i - 1] < horizon[i - 1] - 0.05;
          if (vis !== prevVis) {
            // Schnittpunkt mit dem Horizont interpolieren
            const d0 = ys[i - 1] - horizon[i - 1];
            const d1 = ys[i] - horizon[i];
            const t = d0 === d1 ? 0.5 : d0 / (d0 - d1);
            const cxp = xs - step + t * step;
            const cyp = ys[i - 1] + t * (ys[i] - ys[i - 1]);
            if (vis) cur = [[cxp, cyp]];
            else {
              cur.push([cxp, cyp]);
              flush();
            }
          }
        }
        if (vis) {
          if (!cur) cur = [];
          cur.push([xs, ys[i]]);
        }
      }
      flush();
      for (let i = 0; i < N; i++) horizon[i] = Math.min(horizon[i], ys[i]);
    }
  },
});
