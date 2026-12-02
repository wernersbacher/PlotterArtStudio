// Gemeinsame Helfer für Plotter-Sketches.
// Alle Koordinaten sind in Millimetern. Die Geometrie wird als Liste von Polylines
// pro Ebene (= Stiftfarbe) gesammelt, auf dem Canvas angezeigt und als SVG mit
// mm-Einheiten exportiert (für Cricut Design Space).

const PX_PER_MM = 3;

class Plot {
  constructor(width, height, margin = 15, metadata = '') {
    this.w = width;
    this.h = height;
    this.margin = margin;
    this.metadata = metadata;
    this.clip = { x0: margin, y0: margin, x1: width - margin, y1: height - margin };
    this.layers = new Map();
    this.layer('schwarz', '#111111');
  }

  // Wechselt auf eine Ebene (legt sie bei Bedarf an). Eine Ebene = ein Stift.
  layer(name, color = '#111111') {
    if (!this.layers.has(name)) this.layers.set(name, { name, color, paths: [] });
    this.current = this.layers.get(name);
    return this;
  }

  polyline(pts, closed = false) {
    if (pts.length < 2) return;
    const p = pts.map((q) => [q[0], q[1]]);
    if (closed) p.push([p[0][0], p[0][1]]);
    const { x0, y0, x1, y1 } = this.clip;
    if (p.every(([x, y]) => x >= x0 && x <= x1 && y >= y0 && y <= y1)) {
      this.current.paths.push(p);
      return;
    }
    for (const part of clipPolyline(p, this.clip)) this.current.paths.push(part);
  }

  line(x1, y1, x2, y2) {
    this.polyline([[x1, y1], [x2, y2]]);
  }

  // Kreisbogen von Winkel a0 bis a1 (Bogenmaß), Segmentlänge ca. 0,5 mm.
  arc(cx, cy, r, a0, a1) {
    this.polyline(arcPoints(cx, cy, r, a0, a1));
  }

  circle(cx, cy, r) {
    this.arc(cx, cy, r, 0, Math.PI * 2);
  }

  // Gefüllter Punkt als Spirale von innen nach außen plus Abschlusskreis.
  // pitch ≈ Strichbreite des Stifts, damit die Fläche dicht wird.
  dot(cx, cy, r, pitch) {
    if (r <= pitch * 0.75) {
      this.circle(cx, cy, Math.max(r, 0.15));
      return;
    }
    const pts = [];
    let a = 0;
    let rr = pitch * 0.4;
    while (rr < r) {
      pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
      const da = Math.min(0.5, 0.4 / rr);
      a += da;
      rr += (pitch * da) / (Math.PI * 2);
    }
    for (let i = 0; i <= 48; i++) {
      const b = a + (Math.PI * 2 * i) / 48;
      pts.push([cx + Math.cos(b) * r, cy + Math.sin(b) * r]);
    }
    this.polyline(pts);
  }

  stats() {
    let paths = 0;
    let length = 0;
    const perLayer = [];
    const layers = [];
    for (const l of this.layers.values()) {
      let len = 0;
      for (const p of l.paths) {
        for (let i = 1; i < p.length; i++) {
          const dx = p[i][0] - p[i - 1][0];
          const dy = p[i][1] - p[i - 1][1];
          len += Math.sqrt(dx * dx + dy * dy);
        }
      }
      paths += l.paths.length;
      length += len;
      if (l.paths.length) {
        perLayer.push(`${l.name}: ${l.paths.length} Pfade, ${(len / 1000).toFixed(1)} m`);
        layers.push({ name: l.name, color: l.color, paths: l.paths.length, length: len });
      }
    }
    return { paths, length, perLayer, layers };
  }

  render(penWidth) {
    background(255);
    push();
    scale(PX_PER_MM);
    noFill();
    strokeCap(ROUND);
    strokeJoin(ROUND);
    strokeWeight(Math.max(penWidth, 1 / PX_PER_MM));
    for (const l of this.layers.values()) {
      stroke(l.color);
      for (const p of l.paths) {
        beginShape();
        for (const q of p) vertex(q[0], q[1]);
        endShape();
      }
    }
    pop();
  }

  // Zeichnet in einen normalen Canvas-2D-Kontext (ohne p5), scale = Pixel pro mm.
  // underlay(ctx) (optional) wird nach dem weißen Hintergrund gezeichnet.
  drawTo(ctx, scale, penWidth, underlay, minPixels = 1) {
    ctx.save();
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, this.w * scale, this.h * scale);
    if (underlay) underlay(ctx);
    ctx.scale(scale, scale);
    ctx.lineWidth = Math.max(penWidth, minPixels / scale);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const l of this.layers.values()) {
      ctx.strokeStyle = l.color;
      ctx.beginPath();
      for (const p of l.paths) {
        ctx.moveTo(p[0][0], p[0][1]);
        for (let i = 1; i < p.length; i++) ctx.lineTo(p[i][0], p[i][1]);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  toSVG(penWidth) {
    const f = (v) => +v.toFixed(2);
    let s = `<?xml version="1.0" encoding="UTF-8"?>\n`;
    s += `<svg xmlns="http://www.w3.org/2000/svg" width="${this.w}mm" height="${this.h}mm" viewBox="0 0 ${this.w} ${this.h}">\n`;
    if (this.metadata) {
      const escaped = this.metadata.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
      s += `<metadata>${escaped}</metadata>\n`;
    }
    for (const l of this.layers.values()) {
      if (!l.paths.length) continue;
      const id = l.name.replace(/[^a-zA-Z0-9_-]/g, '_');
      s += `<g id="${id}" fill="none" stroke="${l.color}" stroke-width="${penWidth}" stroke-linecap="round" stroke-linejoin="round">\n`;
      for (const p of l.paths) {
        s += `<path d="M${p.map((q) => `${f(q[0])} ${f(q[1])}`).join('L')}"/>\n`;
      }
      s += `</g>\n`;
    }
    return s + `</svg>\n`;
  }

  saveSVG(filename, penWidth) {
    downloadPlotFile(filename, new Blob([this.toSVG(penWidth)], { type: 'image/svg+xml' }));
  }
}

function downloadPlotFile(filename, blob) {
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function arcPoints(cx, cy, r, a0, a1) {
  const n = Math.max(4, Math.ceil((Math.abs(a1 - a0) * r) / 0.5));
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return pts;
}

// Liang-Barsky: schneidet eine Strecke auf das Rechteck c zu.
function clipSegment(a, b, c) {
  let t0 = 0;
  let t1 = 1;
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const p = [-dx, dx, -dy, dy];
  const q = [a[0] - c.x0, c.x1 - a[0], a[1] - c.y0, c.y1 - a[1]];
  for (let i = 0; i < 4; i++) {
    if (p[i] === 0) {
      if (q[i] < 0) return null;
    } else {
      const t = q[i] / p[i];
      if (p[i] < 0) {
        if (t > t1) return null;
        if (t > t0) t0 = t;
      } else {
        if (t < t0) return null;
        if (t < t1) t1 = t;
      }
    }
  }
  return { p0: [a[0] + t0 * dx, a[1] + t0 * dy], p1: [a[0] + t1 * dx, a[1] + t1 * dy], t0, t1 };
}

function clipPolyline(pts, c) {
  const out = [];
  let cur = null;
  for (let i = 0; i < pts.length - 1; i++) {
    const r = clipSegment(pts[i], pts[i + 1], c);
    if (!r) {
      if (cur) out.push(cur);
      cur = null;
      continue;
    }
    if (!cur || r.t0 > 0) {
      if (cur) out.push(cur);
      cur = [r.p0];
    }
    cur.push(r.p1);
    if (r.t1 < 1) {
      out.push(cur);
      cur = null;
    }
  }
  if (cur) out.push(cur);
  return out.filter((p) => p.length >= 2);
}

// Verdrahtet einen p5-Sketch (global mode):
//   generate(plot) erzeugt die Geometrie in mm.
//   Tasten: r = neuer Zufalls-Seed, s = SVG speichern.
//   ?seed=123 in der URL reproduziert ein Bild.
//   onKey(key) (optional): eigene Tasten; gibt true zurück, wenn neu gerechnet werden soll.
function plotSketch(sketch) {
  if (window.registerPlotSketch) {
    window.registerPlotSketch(sketch);
    return;
  }
  const { name, width = 200, height = 200, margin = 15, penWidth = 0.4, generate, onKey } = sketch;
  let plot;
  const fromUrl = new URLSearchParams(location.search).get('seed');
  let seed = fromUrl !== null ? parseInt(fromUrl, 10) : Math.floor(Math.random() * 1e6);

  const info = document.createElement('div');
  info.id = 'info';

  function regenerate() {
    randomSeed(seed);
    noiseSeed(seed);
    plot = new Plot(width, height, margin);
    generate(plot, window, { penWidth });
    const params = new URLSearchParams(location.search);
    params.set('seed', seed);
    history.replaceState(null, '', `?${params}`);
    const st = plot.stats();
    info.innerHTML =
      `<b>${name}</b> · Seed ${seed} · ${width}×${height} mm · ${st.paths} Pfade · ${(st.length / 1000).toFixed(1)} m Linie<br>` +
      st.perLayer.join(' · ') +
      `<br><small>r = neu würfeln · s = SVG speichern</small>`;
    redraw();
  }

  window.setup = () => {
    createCanvas(width * PX_PER_MM, height * PX_PER_MM);
    document.body.appendChild(info);
    noLoop();
    regenerate();
  };

  window.draw = () => plot.render(penWidth);

  window.keyPressed = () => {
    if (key === 'r') {
      seed = Math.floor(Math.random() * 1e6);
      regenerate();
    } else if (key === 's') {
      plot.saveSVG(`${name}-${seed}.svg`, penWidth);
    } else if (onKey && onKey(key)) {
      regenerate();
    }
  };
}
