// Stile für die Foto-Seite. Jeder Stil beschreibt seine Einstellungen (daraus
// werden Regler und URL-Parameter) und erzeugt mit generate() die Geometrie.
//
//   generate(plot, img, p, rng)
//     plot  Plot (mm), Zeichenbereich = plot.clip
//     img   PlotImage (bei p.pre mit Vorverarbeitung)
//     p     aktuelle Einstellungen { key: wert }
//     rng   reproduzierbarer Zufall (0..1), aus p.seed
//
// Parameter-Typen: range {min, max, step, unit}, select {options: [[wert, text]]},
// check, seed. p.pen = Strichbreite des global gewählten Stifts (mm).

const RAD = Math.PI / 180;

const PRE_PARAM = { key: 'pre', label: 'Vorverarbeitung verwenden', type: 'check', value: true };

const STILE = [
  // -------------------------------------------------------------------------
  {
    id: 'sieb',
    usesPenWidth: () => true,
    title: 'Siebdruck / Halbton',
    info: 'Farbauszüge als Punktraster mit gedrehtem Rasterwinkel je Farbe. Punktfläche ~ Farbanteil.',
    params: [
      { key: 'mode', label: 'Farben', type: 'select', value: 'cmyk', options: [['cmyk', 'CMYK (4 Stifte)'], ['cmy', 'CMY (3 Stifte)'], ['k', 'nur Schwarz']] },
      { key: 'spacing', label: 'Rasterweite', type: 'range', min: 1.5, max: 10, step: 0.25, value: 3.5, unit: 'mm' },
      { key: 'dotMax', label: 'max. Punktgröße', type: 'range', min: 0.3, max: 0.8, step: 0.01, value: 0.5, unit: '× Raster' },
      { key: 'fill', label: 'Punkt', type: 'select', value: 'spirale', options: [['spirale', 'Spirale (gefüllt)'], ['kreis', 'ein Kreis (dicker Filzstift)']] },
      { key: 'gamma', label: 'Gamma (höher = heller)', type: 'range', min: 0.3, max: 3, step: 0.05, value: 1.5 },
      { key: 'black', label: 'Schwarzaufbau', type: 'range', min: 0, max: 1, step: 0.05, value: 0.9 },
      { key: 'angle', label: 'Raster drehen', type: 'range', min: 0, max: 90, step: 1, value: 0, unit: '°' },
      { ...PRE_PARAM, value: false },
      { key: 'seed', label: 'Seed', type: 'seed', value: 1 },
    ],
    generate(plot, img, p, rng) {
      const { x0, y0, x1, y1 } = plot.clip;
      const cx = (x0 + x1) / 2;
      const cy = (y0 + y1) / 2;
      const maxR = p.spacing * p.dotMax;
      // Klassische Rasterwinkel: Gelb 0°, Cyan 15°, Schwarz 45°, Magenta 75°.
      let inks = [
        { name: 'gelb', color: '#f2c200', angle: 0, ch: 2 },
        { name: 'cyan', color: '#0098d8', angle: 15, ch: 0 },
        { name: 'magenta', color: '#d6246e', angle: 75, ch: 1 },
        { name: 'schwarz', color: '#111111', angle: 45, ch: 3 },
      ];
      if (p.mode === 'cmy') inks = inks.filter((i) => i.ch !== 3);
      if (p.mode === 'k') inks = inks.filter((i) => i.ch === 3);
      const black = p.mode === 'cmyk' ? p.black : p.mode === 'cmy' ? 0 : 1;

      for (const ink of inks) {
        plot.layer(ink.name, ink.color);
        const a = (ink.angle + p.angle) * RAD;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 2 / p.spacing) + 1;
        for (let i = -n; i <= n; i++) {
          for (let j = -n; j <= n; j++) {
            const u = i * p.spacing;
            const v = j * p.spacing;
            const x = cx + u * ca - v * sa;
            const y = cy + u * sa + v * ca;
            if (x < x0 || x > x1 || y < y0 || y > y1) continue;

            const t = p.mode === 'k' ? 1 - img.lum(x, y, p.spacing / 2) : img.cmyk(x, y, p.spacing / 2, black)[ink.ch];
            const r = maxR * Math.sqrt(Math.pow(t, p.gamma));

            if (p.fill === 'spirale') {
              if (r >= p.pen * 0.6) plot.dot(x, y, r, p.pen);
            } else {
              // Filzstift: Antippen ergibt Durchmesser ≈ Strichbreite, ein Kreis mit
              // Radius rc ergibt ≈ 2·rc + Strichbreite. Kleinere Töne durch Weglassen.
              const minR = p.pen / 2;
              if (r < minR) {
                if (rng() < (r / minR) ** 2) plot.circle(x, y, 0.15);
              } else {
                plot.circle(x, y, Math.max(r - minR, 0.15));
              }
            }
          }
        }
      }
      // Schwarz zuletzt (wird vom Plot sonst als erste Ebene angelegt)
      const k = plot.layers.get('schwarz');
      plot.layers.delete('schwarz');
      plot.layers.set('schwarz', k);
    },
  },

  // -------------------------------------------------------------------------
  {
    id: 'wellen',
    title: 'Wellenlinien',
    info: 'Parallele Linien, die in dunklen Bereichen stärker und dichter schwingen. Eine Linie pro Zeile – sehr wenige Pfade.',
    params: [
      { key: 'gap', label: 'Zeilenabstand', type: 'range', min: 0.6, max: 6, step: 0.1, value: 1.6, unit: 'mm' },
      { key: 'amp', label: 'Amplitude', type: 'range', min: 0.1, max: 1, step: 0.01, value: 0.48, unit: '× Abstand' },
      { key: 'fmin', label: 'Frequenz hell', type: 'range', min: 0, max: 2, step: 0.05, value: 0.3, unit: '/mm' },
      { key: 'fmax', label: 'Frequenz dunkel', type: 'range', min: 0.1, max: 3, step: 0.05, value: 1.4, unit: '/mm' },
      { key: 'gamma', label: 'Gamma (höher = ruhiger)', type: 'range', min: 0.3, max: 3, step: 0.05, value: 1.3 },
      { key: 'form', label: 'Wellenform', type: 'select', value: 'sin', options: [['sin', 'Sinus'], ['zz', 'Zickzack'], ['rect', 'Rechteck']] },
      { key: 'angle', label: 'Richtung', type: 'range', min: 0, max: 180, step: 1, value: 0, unit: '°' },
      PRE_PARAM,
      { key: 'seed', label: 'Seed', type: 'seed', value: 1 },
    ],
    generate(plot, img, p, rng) {
      const c = plot.clip;
      const cx = (c.x0 + c.x1) / 2;
      const cy = (c.y0 + c.y1) / 2;
      const amp = p.gap * p.amp;
      const step = 0.15;
      const dx = Math.cos(p.angle * RAD);
      const dy = Math.sin(p.angle * RAD);
      const half = Math.hypot(c.x1 - c.x0, c.y1 - c.y0) / 2;
      // Zeilen dürfen nur so weit an den Rand, dass die Welle nicht abgeschnitten wird
      const inner = { x0: c.x0 + amp, y0: c.y0 + amp, x1: c.x1 - amp, y1: c.y1 - amp };
      const n = Math.ceil(half / p.gap);

      for (let r = -n; r <= n; r++) {
        const o = r * p.gap;
        const bx = cx - dy * o;
        const by = cy + dx * o;
        const seg = clipSegment([bx - dx * half, by - dy * half], [bx + dx * half, by + dy * half], inner);
        if (!seg) continue;
        const len = (seg.t1 - seg.t0) * 2 * half;
        const pts = [];
        let phase = rng() * Math.PI * 2;
        for (let t = 0; t <= len; t += step) {
          const x = seg.p0[0] + dx * t;
          const y = seg.p0[1] + dy * t;
          const d = Math.pow(1 - img.lum(x, y, p.gap / 2), p.gamma);
          phase += Math.PI * 2 * step * (p.fmin + d * (p.fmax - p.fmin));
          const s = Math.sin(phase);
          const w = p.form === 'zz' ? (2 / Math.PI) * Math.asin(s) : p.form === 'rect' ? Math.tanh(s * 4) : s;
          pts.push([x - dy * w * amp * d, y + dx * w * amp * d]);
        }
        if (pts.length >= 2) plot.polyline(simplifyPolyline(pts, 0.03));
      }
    },
  },

  // -------------------------------------------------------------------------
  {
    id: 'schraffur',
    title: 'Kreuzschraffur',
    info: 'Mehrere Schraffur-Lagen in verschiedenen Winkeln; jede Lage nur dort, wo das Bild dunkler als ihre Schwelle ist. Mit posterisiertem Foto entstehen klare Flächen.',
    params: [
      { key: 'gap', label: 'Linienabstand', type: 'range', min: 0.5, max: 5, step: 0.1, value: 1.4, unit: 'mm' },
      { key: 'layers', label: 'Lagen', type: 'range', min: 1, max: 6, step: 1, value: 4 },
      { key: 'lo', label: 'Schwelle erste Lage', type: 'range', min: 0, max: 0.9, step: 0.01, value: 0.18, unit: 'Dunkel' },
      { key: 'hi', label: 'Schwelle letzte Lage', type: 'range', min: 0.1, max: 1, step: 0.01, value: 0.76, unit: 'Dunkel' },
      { key: 'angle', label: 'Winkel erste Lage', type: 'range', min: 0, max: 180, step: 1, value: 45, unit: '°' },
      { key: 'minLen', label: 'min. Strichlänge', type: 'range', min: 0.2, max: 10, step: 0.1, value: 1, unit: 'mm' },
      { key: 'two', label: 'dunkle Lagen mit 2. Stift', type: 'check', value: false },
      PRE_PARAM,
    ],
    generate(plot, img, p) {
      const { x0, y0, x1, y1 } = plot.clip;
      const cx = (x0 + x1) / 2;
      const cy = (y0 + y1) / 2;
      const half = Math.hypot(x1 - x0, y1 - y0) / 2;
      const step = Math.min(0.4, p.gap / 2);
      const n = Math.ceil(half / p.gap);

      for (let li = 0; li < p.layers; li++) {
        const th = p.layers === 1 ? p.lo : p.lo + ((p.hi - p.lo) * li) / (p.layers - 1);
        if (p.two && li >= p.layers / 2) plot.layer('dunkel', '#1d3557');
        else plot.layer('schwarz', '#111111');

        const a = (p.angle + (li * 180) / p.layers) * RAD;
        const dx = Math.cos(a);
        const dy = Math.sin(a);
        const off = (li * p.gap) / p.layers; // Lagen versetzen
        for (let i = -n; i <= n; i++) {
          const o = i * p.gap + off;
          const bx = cx - dy * o;
          const by = cy + dx * o;
          let start = null;
          let last = null;
          const flush = () => {
            if (start && Math.hypot(last[0] - start[0], last[1] - start[1]) >= p.minLen) plot.polyline([start, last]);
            start = null;
          };
          for (let t = -half; t <= half; t += step) {
            const x = bx + dx * t;
            const y = by + dy * t;
            const inside = x >= x0 && x <= x1 && y >= y0 && y <= y1;
            if (inside && 1 - img.lum(x, y) > th) {
              if (!start) start = [x, y];
              last = [x, y];
            } else flush();
          }
          flush();
        }
      }
    },
  },

  // -------------------------------------------------------------------------
  {
    id: 'stroem',
    exportId: ({ field }) => field === 'bluete' ? 'stroem' : `stroem-${field}`,
    title: 'Strömungslinien / Blütenringe',
    info: 'Dunkle Bildbereiche bekommen engere Linien. Die Richtung folgt den Bildkonturen. Wo klare Konturen fehlen, übernehmen Blütenringe, ein Noise-Feld, Wirbel oder parallele Wellen.',
    params: [
      { key: 'field', label: 'Grundfeld', type: 'select', value: 'bluete', options: [['bluete', 'Blütenringe'], ['noise', 'Noise-Feld'], ['wirbel', 'Wirbel'], ['wellen', 'Parallele Wellen']] },
      { key: 'dMin', label: 'Abstand dunkel', type: 'range', min: 0.3, max: 3, step: 0.05, value: 0.5, unit: 'mm' },
      { key: 'dMax', label: 'Abstand hell', type: 'range', min: 0.8, max: 10, step: 0.1, value: 4.5, unit: 'mm' },
      { key: 'gamma', label: 'Gamma (höher = heller)', type: 'range', min: 0.3, max: 3, step: 0.05, value: 0.7 },
      { key: 'test', label: 'Annäherung', type: 'range', min: 0.2, max: 1, step: 0.05, value: 0.6, unit: '× Abstand' },
      { key: 'maxLen', label: 'max. Linienlänge', type: 'range', min: 2, max: 300, step: 1, value: 15, unit: 'mm' },
      { key: 'minLen', label: 'min. Linienlänge', type: 'range', min: 0.3, max: 10, step: 0.1, value: 1.5, unit: 'mm' },
      { key: 'infl', label: 'Bildkonturen', type: 'range', min: 0, max: 1, step: 0.05, value: 0.85, unit: '(0 = nur Grundfeld)' },
      { key: 'smooth', label: 'Konturen glätten', type: 'range', min: 0.5, max: 10, step: 0.25, value: 1, unit: 'mm' },
      { key: 'petals', label: 'Blütenblätter', type: 'range', min: 0, max: 16, step: 1, value: 6, showIf: ({ field }) => field === 'bluete' },
      { key: 'depth', label: 'Blütentiefe', type: 'range', min: 0, max: 0.9, step: 0.01, value: 0.35, showIf: ({ field }) => field === 'bluete' },
      { key: 'fieldScale', label: 'Größe des Grundfelds', type: 'range', min: 8, max: 90, step: 1, value: 28, unit: 'mm', showIf: ({ field }) => field !== 'bluete' },
      { key: 'rot', label: 'Grundfeld drehen', type: 'range', min: 0, max: 360, step: 1, value: 0, unit: '°' },
      { key: 'cx', label: 'Zentrum x', type: 'range', min: 0, max: 1, step: 0.01, value: 0.5, showIf: ({ field }) => field === 'bluete' || field === 'wirbel' },
      { key: 'cy', label: 'Zentrum y', type: 'range', min: 0, max: 1, step: 0.01, value: 0.5, showIf: ({ field }) => field === 'bluete' || field === 'wirbel' },
      PRE_PARAM,
      { key: 'seed', label: 'Seed', type: 'seed', value: 1 },
    ],
    generate(plot, img, p, rng) {
      const c = plot.clip;
      const cw = c.x1 - c.x0;
      const ch = c.y1 - c.y0;
      const dMin = Math.min(p.dMin, p.dMax);
      const dMax = Math.max(p.dMin, p.dMax);

      // --- Felder auf einem Raster mit R Zellen pro mm ---
      const R = 2;
      const W = Math.ceil(cw * R) + 1;
      const H = Math.ceil(ch * R) + 1;
      const lum = new Float32Array(W * H);
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) lum[j * W + i] = img.lum(c.x0 + i / R, c.y0 + j / R);

      // Strukturtensor: Gradienten-Produkte, weichgezeichnet -> stabile Konturrichtung
      let T = new Float32Array(W * H * 3);
      for (let j = 1; j < H - 1; j++) {
        for (let i = 1; i < W - 1; i++) {
          const k = j * W + i;
          const gx = (lum[k + 1] - lum[k - 1]) * R * 0.5;
          const gy = (lum[k + W] - lum[k - W]) * R * 0.5;
          T[k * 3] = gx * gx;
          T[k * 3 + 1] = gx * gy;
          T[k * 3 + 2] = gy * gy;
        }
      }
      const rs = Math.max(1, Math.round(p.smooth * R));
      for (let pass = 0; pass < 2; pass++) {
        T = boxBlur(T, W, H, rs, true);
        T = boxBlur(T, W, H, rs, false);
      }
      const coh = new Float32Array(W * H);
      let cohMean = 0;
      for (let k = 0; k < W * H; k++) {
        const e = T[k * 3] - T[k * 3 + 2];
        coh[k] = Math.sqrt(e * e + 4 * T[k * 3 + 1] ** 2);
        cohMean += coh[k] / (W * H);
      }

      // Richtungsfeld als "doppelter Winkel" (cos 2θ, sin 2θ): Linien haben keine
      // Pfeilrichtung, so lassen sich Richtungen sauber mitteln.
      const fx = new Float32Array(W * H);
      const fy = new Float32Array(W * H);
      const baseDirection = photoFlowDirection(p, c);
      for (let j = 0; j < H; j++) {
        for (let i = 0; i < W; i++) {
          const k = j * W + i;
          const x = c.x0 + i / R;
          const y = c.y0 + j / R;
          let [vx, vy] = baseDirection(x, y);
          // Bildkonturen: Tangente entlang der Kanten (kleinerer Eigenwert)
          if (coh[k] > 0 && p.infl > 0) {
            const w = (p.infl * coh[k]) / (coh[k] + cohMean);
            const ix = -(T[k * 3] - T[k * 3 + 2]) / coh[k];
            const iy = -(2 * T[k * 3 + 1]) / coh[k];
            vx = vx * (1 - w) + ix * w;
            vy = vy * (1 - w) + iy * w;
          }
          fx[k] = vx;
          fy[k] = vy;
        }
      }

      const bilin = (arr, x, y) => {
        const gx = Math.min(Math.max((x - c.x0) * R, 0), W - 1.001);
        const gy = Math.min(Math.max((y - c.y0) * R, 0), H - 1.001);
        const i = Math.floor(gx);
        const j = Math.floor(gy);
        const tx = gx - i;
        const ty = gy - j;
        const k = j * W + i;
        return (arr[k] * (1 - tx) + arr[k + 1] * tx) * (1 - ty) + (arr[k + W] * (1 - tx) + arr[k + W + 1] * tx) * ty;
      };
      const dirAt = (x, y, px, py) => {
        const a = 0.5 * Math.atan2(bilin(fy, x, y), bilin(fx, x, y));
        let dx = Math.cos(a);
        let dy = Math.sin(a);
        if (dx * px + dy * py < 0) {
          dx = -dx;
          dy = -dy;
        }
        return [dx, dy];
      };
      const sepAt = (x, y) => dMax - (dMax - dMin) * Math.pow(1 - bilin(lum, x, y), p.gamma);

      // --- Punktraster für Abstandsprüfungen ---
      const cs = Math.max(dMin, 0.4);
      const GW = Math.ceil(cw / cs) + 1;
      const GH = Math.ceil(ch / cs) + 1;
      const cells = new Array(GW * GH);
      const PX = [];
      const PY = [];
      const PL = [];
      const PI = [];
      const cellOf = (x, y) => Math.min(GH - 1, Math.max(0, Math.floor((y - c.y0) / cs))) * GW + Math.min(GW - 1, Math.max(0, Math.floor((x - c.x0) / cs)));
      const addPt = (x, y, line, idx) => {
        const n = PX.length;
        PX.push(x);
        PY.push(y);
        PL.push(line);
        PI.push(idx);
        const ci = cellOf(x, y);
        (cells[ci] || (cells[ci] = [])).push(n);
      };
      // Liegt ein Punkt (außer den eigenen Nachbarn auf derselben Linie) näher als r?
      const near = (x, y, r, line, idx, skip) => {
        const r2 = r * r;
        const i0 = Math.max(0, Math.floor((x - r - c.x0) / cs));
        const i1 = Math.min(GW - 1, Math.floor((x + r - c.x0) / cs));
        const j0 = Math.max(0, Math.floor((y - r - c.y0) / cs));
        const j1 = Math.min(GH - 1, Math.floor((y + r - c.y0) / cs));
        for (let j = j0; j <= j1; j++) {
          for (let i = i0; i <= i1; i++) {
            const cell = cells[j * GW + i];
            if (!cell) continue;
            for (const n of cell) {
              if (PL[n] === line && Math.abs(PI[n] - idx) < skip) continue;
              const dx = PX[n] - x;
              const dy = PY[n] - y;
              if (dx * dx + dy * dy < r2) return true;
            }
          }
        }
        return false;
      };
      const inside = (x, y) => x >= c.x0 && x <= c.x1 && y >= c.y0 && y <= c.y1;

      // --- Linien verfolgen ---
      const step = Math.min(0.3, dMin / 2);
      let lineId = 0;
      const queue = [];

      const walk = (x0, y0, d0x, d0y, sign, line, maxLen) => {
        const out = [];
        let x = x0;
        let y = y0;
        let px = d0x * sign;
        let py = d0y * sign;
        let idx = 0;
        let len = 0;
        while (len < maxLen) {
          const [ax, ay] = dirAt(x, y, px, py);
          const [bx, by] = dirAt(x + (ax * step) / 2, y + (ay * step) / 2, ax, ay);
          const nx = x + bx * step;
          const ny = y + by * step;
          if (!inside(nx, ny)) break;
          const r = sepAt(nx, ny) * p.test;
          idx += sign;
          if (near(nx, ny, r, line, idx, Math.ceil(r / step) + 3)) break;
          addPt(nx, ny, line, idx);
          out.push([nx, ny]);
          x = nx;
          y = ny;
          px = bx;
          py = by;
          len += step;
        }
        return { out, len };
      };

      const trySeed = (x, y) => {
        if (!inside(x, y)) return;
        const s = sepAt(x, y);
        if (near(x, y, s, -1, 0, 0)) return;
        const line = lineId++;
        const before = PX.length;
        const [dx, dy] = dirAt(x, y, 1, 0);
        addPt(x, y, line, 0);
        const f = walk(x, y, dx, dy, 1, line, p.maxLen);
        const b = walk(x, y, dx, dy, -1, line, p.maxLen - f.len);
        if (f.len + b.len < p.minLen) {
          // verwerfen: Punkte dieser Linie liegen jeweils am Ende ihrer Zelle
          for (let n = PX.length - 1; n >= before; n--) cells[cellOf(PX[n], PY[n])].pop();
          PX.length = PY.length = PL.length = PI.length = before;
          return;
        }
        const pts = b.out.reverse().concat([[x, y]], f.out);
        plot.polyline(simplifyPolyline(pts, 0.02));
        // Neue Startpunkte seitlich im passenden Abstand (Jobard–Lefer)
        const every = Math.max(1, Math.round(dMin / step));
        for (let i = 1; i < pts.length; i += every) {
          const q = pts[i];
          const dx2 = q[0] - pts[i - 1][0];
          const dy2 = q[1] - pts[i - 1][1];
          const l = Math.hypot(dx2, dy2) || 1;
          const sp = sepAt(q[0], q[1]) * 1.05;
          queue.push([q[0] - (dy2 / l) * sp, q[1] + (dx2 / l) * sp]);
          queue.push([q[0] + (dy2 / l) * sp, q[1] - (dx2 / l) * sp]);
        }
      };

      // Zufällige Startkandidaten (gejittertes Raster, gemischt); dazwischen
      // immer erst die Warteschlange abarbeiten, damit die Linien flächig wachsen.
      const cands = [];
      for (let y = c.y0; y < c.y1; y += dMin) for (let x = c.x0; x < c.x1; x += dMin) cands.push([x + rng() * dMin, y + rng() * dMin]);
      for (let i = cands.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [cands[i], cands[j]] = [cands[j], cands[i]];
      }
      for (const cand of cands) {
        trySeed(cand[0], cand[1]);
        while (queue.length) {
          const q = queue.pop();
          trySeed(q[0], q[1]);
        }
      }
    },
  },

  // -------------------------------------------------------------------------
  {
    id: 'flaechen',
    exportId: ({ muster }) => muster === 'truchet' ? 'foto-truchet' : 'flaechen',
    usesPenWidth: ({ muster }) => ['mix', 'punkte', 'truchet'].includes(muster),
    title: 'Flächen-Muster',
    info: 'Das Foto wird in Tonstufen zerlegt; jede Stufe wird mit einem Muster gefüllt, dunklere Stufen dichter. Optional mit Umrissen. Glätten/Weichzeichnen ergibt ruhigere Flächen.',
    params: [
      { key: 'levels', label: 'Tonstufen', type: 'range', min: 2, max: 7, step: 1, value: 4 },
      { key: 'muster', label: 'Muster', type: 'select', value: 'mix', options: [['mix', 'gemischt je Stufe'], ['schraffur', 'Schraffur'], ['kreuz', 'Kreuzschraffur'], ['zickzack', 'Zickzack'], ['wellen', 'Wellen'], ['ringe', 'konzentrische Ringe'], ['spirale', 'Spirale'], ['punkte', 'Punkte'], ['truchet', 'Truchet-Kacheln']] },
      { key: 'gapDark', label: 'Abstand dunkelste', type: 'range', min: 0.4, max: 5, step: 0.1, value: 1, unit: 'mm', showIf: ({ muster }) => muster !== 'truchet' },
      { key: 'gapLight', label: 'Abstand hellste', type: 'range', min: 0.8, max: 12, step: 0.1, value: 3.5, unit: 'mm', showIf: ({ muster }) => muster !== 'truchet' },
      { key: 'tile', label: 'Kachelgröße', type: 'range', min: 3, max: 20, step: 0.5, value: 6, unit: 'mm', showIf: ({ muster }) => muster === 'truchet' },
      { key: 'tileEdges', label: 'Bögen an Bildkanten ausrichten', type: 'check', value: true, showIf: ({ muster }) => muster === 'truchet' },
      { key: 'angle', label: 'Winkel', type: 'range', min: 0, max: 180, step: 1, value: 45, unit: '°', showIf: ({ muster }) => muster !== 'truchet' },
      { key: 'angleStep', label: 'Winkel je Stufe', type: 'range', min: 0, max: 90, step: 1, value: 30, unit: '°', showIf: ({ muster }) => muster !== 'truchet' },
      { key: 'gamma', label: 'Gamma (höher = heller)', type: 'range', min: 0.3, max: 3, step: 0.05, value: 1 },
      { key: 'smooth', label: 'Flächen glätten', type: 'range', min: 0, max: 5, step: 0.25, value: 1, unit: 'mm' },
      { key: 'empty', label: 'hellste Stufe frei lassen', type: 'check', value: true },
      { key: 'outline', label: 'Umrisse zeichnen', type: 'check', value: true },
      { key: 'minLen', label: 'min. Strichlänge', type: 'range', min: 0.2, max: 5, step: 0.1, value: 0.8, unit: 'mm' },
      PRE_PARAM,
    ],
    generate(plot, img, p, rng) {
      const c = plot.clip;
      const n = p.levels;

      // Dunkelheit auf einem Raster (R Punkte pro mm), optional geglättet
      const R = 2;
      const W = Math.ceil((c.x1 - c.x0) * R) + 1;
      const H = Math.ceil((c.y1 - c.y0) * R) + 1;
      let dark = new Float32Array(W * H);
      for (let j = 0; j < H; j++) {
        for (let i = 0; i < W; i++) {
          dark[j * W + i] = Math.pow(1 - img.lum(c.x0 + i / R, c.y0 + j / R), p.gamma);
        }
      }
      const rs = Math.round(p.smooth * R);
      if (rs > 0) {
        for (let pass = 0; pass < 2; pass++) {
          dark = boxBlur(dark, W, H, rs, true, 1);
          dark = boxBlur(dark, W, H, rs, false, 1);
        }
      }
      const darkAt = (x, y) => {
        const gx = Math.min(Math.max((x - c.x0) * R, 0), W - 1.001);
        const gy = Math.min(Math.max((y - c.y0) * R, 0), H - 1.001);
        const i = Math.floor(gx);
        const j = Math.floor(gy);
        const tx = gx - i;
        const ty = gy - j;
        const k = j * W + i;
        return (dark[k] * (1 - tx) + dark[k + 1] * tx) * (1 - ty) + (dark[k + W] * (1 - tx) + dark[k + W + 1] * tx) * ty;
      };
      const levelAt = (x, y) => Math.min(n - 1, Math.floor(darkAt(x, y) * n));

      // Muster von hell nach dunkel für "gemischt"
      const MIX = ['punkte', 'wellen', 'schraffur', 'zickzack', 'kreuz'];
      const first = p.empty ? 1 : 0;
      if (p.muster === 'truchet') {
        drawPhotoTruchet(plot, p, rng, darkAt, first);
      } else {
        for (let L = first; L < n; L++) {
          const f = n - 1 === first ? 1 : (L - first) / (n - 1 - first); // 0 = hellste gezeichnete, 1 = dunkelste
          const gap = p.gapLight + (p.gapDark - p.gapLight) * f;
          const angle = p.angle + p.angleStep * L;
          const kind = p.muster === 'mix' ? MIX[Math.round(f * (MIX.length - 1))] : p.muster;
          const inLevel = (q) => levelAt(q[0], q[1]) === L;

          if (kind === 'punkte') {
            const r = Math.max(p.pen / 2, gap * 0.15);
            for (const q of patDots(c, gap, angle)) if (inLevel(q)) plot.circle(q[0], q[1], r);
            continue;
          }
          for (const line of patternLines(kind, c, gap, angle)) {
            for (const run of maskSplit(line, inLevel, p.minLen)) plot.polyline(simplifyPolyline(run, 0.02));
          }
        }
      }

      if (p.outline) {
        for (let k = 1; k < n; k++) {
          for (const line of contourLines(dark, W, H, k / n, (i, j) => [c.x0 + i / R, c.y0 + j / R])) {
            if (line.length >= 2) plot.polyline(simplifyPolyline(line, 0.02));
          }
        }
      }
    },
  },
  {
    id: 'stippling',
    exportId: ({ mode }) => mode === 'tsp' ? 'tsp' : 'stippling',
    usesPenWidth: () => true,
    title: 'Stippling / TSP-Linie',
    info: 'Dunkle Bildbereiche bekommen mehr Punkte. Zeichne sie als kleine Markierungen oder verbinde dieselben Punkte zu einer durchgehenden Linie.',
    params: [
      { key: 'mode', label: 'Ausgabe', type: 'select', value: 'punkte', options: [['punkte', 'Punkte'], ['tsp', 'TSP-Linie']] },
      { key: 'count', label: 'Punkte bei Vollschwarz', type: 'range', min: 100, max: 5000, step: 50, value: 2200 },
      { key: 'gamma', label: 'Gamma (höher = heller)', type: 'range', min: 0.3, max: 3, step: 0.05, value: 1.1 },
      { key: 'cutoff', label: 'Helle Töne freilassen', type: 'range', min: 0, max: 0.5, step: 0.01, value: 0.1 },
      { key: 'mark', label: 'Punktform', type: 'select', value: 'kreis', options: [['kreis', 'Kleiner Kreis'], ['strich', 'Kurzer Strich']], showIf: ({ mode }) => mode === 'punkte' },
      { key: 'markSize', label: 'Durchmesser / Strichlänge', type: 'range', min: 0.2, max: 2, step: 0.05, value: 0.3, unit: 'mm', showIf: ({ mode }) => mode === 'punkte' },
      PRE_PARAM,
      { key: 'seed', label: 'Seed', type: 'seed', value: 1 },
    ],
    generate: drawPhotoStipple,
  },
  {
    id: 'fadengrafik',
    usesPenWidth: () => true,
    title: 'Fadengrafik',
    info: 'Linien springen zwischen Nägeln und bauen das Motiv durch Überlagerung auf. Bei mehreren Stiften richten sich die Verbindungen nach den Bildfarben.',
    params: [
      { key: 'pins', label: 'Randpunkte', type: 'range', min: 32, max: 200, step: 4, value: 144 },
      { key: 'lines', label: 'Maximale Verbindungen', type: 'range', min: 50, max: 2500, step: 50, value: 700 },
      { key: 'gamma', label: 'Gamma (höher = heller)', type: 'range', min: 0.3, max: 3, step: 0.05, value: 1.15 },
      { key: 'cutoff', label: 'Helle Töne freilassen', type: 'range', min: 0, max: 0.5, step: 0.01, value: 0.12 },
      PRE_PARAM,
    ],
    generate: drawPhotoStringArt,
  },
  {
    id: 'konturwachstum',
    usesPenWidth: () => true,
    title: 'Wachsende Konturen',
    info: 'Tonwertkonturen wachsen durch zusätzliche Kurvenpunkte, vor allem an dunklen Stellen. Die wachsende Linie faltet sich zu organischen Formen.',
    params: [
      { key: 'threshold', label: 'Konturschwelle', type: 'range', min: 0.05, max: 0.95, step: 0.01, value: 0.45 },
      { key: 'steps', label: 'Wachstumsschritte', type: 'range', min: 0, max: 60, step: 1, value: 32 },
      { key: 'spacing', label: 'Abstand der Falten', type: 'range', min: 0.8, max: 6, step: 0.1, value: 2, unit: 'mm' },
      { key: 'count', label: 'Maximale Startkonturen', type: 'range', min: 1, max: 12, step: 1, value: 3 },
      { key: 'strength', label: 'Wachstumsrate', type: 'range', min: 0.1, max: 1, step: 0.05, value: 0.65 },
      { key: 'smooth', label: 'Startkonturen glätten', type: 'range', min: 0, max: 5, step: 0.25, value: 1.25, unit: 'mm' },
      PRE_PARAM,
      { key: 'seed', label: 'Seed', type: 'seed', value: 1 },
    ],
    generate: drawPhotoContourGrowth,
  },
  {
    id: 'kanten',
    title: 'Kantenerkennung',
    info: 'Canny erkennt Helligkeitssprünge. Schwächere Kanten bleiben erhalten, wenn sie an eine starke Kante anschließen. Das Ergebnis sind dünne Linien entlang der Bildkanten.',
    params: [
      { key: 'smooth', label: 'Rauschen glätten', type: 'range', min: 0.15, max: 3, step: 0.05, value: 0.5, unit: 'mm' },
      { key: 'sensitivity', label: 'Empfindlichkeit', type: 'range', min: 0, max: 1, step: 0.05, value: 0.65 },
      { key: 'minLen', label: 'Kürzeste Linie', type: 'range', min: 0.2, max: 20, step: 0.1, value: 2, unit: 'mm' },
      { key: 'weak', label: 'Schwelle für schwache Kanten', type: 'range', min: 0.1, max: 0.9, step: 0.05, value: 0.45 },
      PRE_PARAM,
    ],
    generate: drawPhotoEdges,
  },
  BEAD_PHOTO_STYLE,
];

// ---------------------------------------------------------------------------
// Muster für "Flächen-Muster": liefern dicht abgetastete Polylines (Schritt
// ≤ 0,3 mm) über das ganze Rechteck c; maskSplit schneidet sie auf eine Fläche.

const PAT_STEP = 0.3;

function patternLines(kind, c, gap, angle) {
  const cx = (c.x0 + c.x1) / 2;
  const cy = (c.y0 + c.y1) / 2;
  if (kind === 'kreuz') return patParallel(c, gap, angle).concat(patParallel(c, gap, angle + 90));
  if (kind === 'zickzack') return patParallel(c, gap, angle, (t) => (2 / Math.PI) * Math.asin(Math.sin((t / gap) * Math.PI)), gap * 0.5);
  if (kind === 'wellen') return patParallel(c, gap, angle, (t) => Math.sin((t / (gap * 2)) * Math.PI), gap * 0.35);
  if (kind === 'ringe') return patRings(c, gap, cx, cy);
  if (kind === 'spirale') return patSpiral(c, gap, cx, cy);
  return patParallel(c, gap, angle);
}

// Parallele Linien im Abstand gap; optional mit Welle w(t) (−1..1) der Amplitude amp.
function patParallel(c, gap, angleDeg, w = null, amp = 0) {
  const a = angleDeg * RAD;
  const dx = Math.cos(a);
  const dy = Math.sin(a);
  const cx = (c.x0 + c.x1) / 2;
  const cy = (c.y0 + c.y1) / 2;
  const half = Math.hypot(c.x1 - c.x0, c.y1 - c.y0) / 2;
  const grown = { x0: c.x0 - amp, y0: c.y0 - amp, x1: c.x1 + amp, y1: c.y1 + amp };
  const out = [];
  for (let o = -Math.ceil(half / gap) * gap; o <= half; o += gap) {
    const bx = cx - dy * o;
    const by = cy + dx * o;
    const seg = clipSegment([bx - dx * half, by - dy * half], [bx + dx * half, by + dy * half], grown);
    if (!seg) continue;
    const t0 = -half + seg.t0 * 2 * half;
    const t1 = -half + seg.t1 * 2 * half;
    const pts = [];
    for (let t = t0; t <= t1; t += PAT_STEP) {
      const s = w ? w(t) * amp : 0;
      pts.push([bx + dx * t - dy * s, by + dy * t + dx * s]);
    }
    if (pts.length >= 2) out.push(pts);
  }
  return out;
}

function patRings(c, gap, cx, cy) {
  const maxR = Math.max(Math.hypot(c.x0 - cx, c.y0 - cy), Math.hypot(c.x1 - cx, c.y1 - cy));
  const out = [];
  for (let r = gap / 2; r <= maxR; r += gap) {
    const m = Math.ceil((2 * Math.PI * r) / PAT_STEP);
    const pts = [];
    for (let i = 0; i <= m; i++) pts.push([cx + Math.cos((i / m) * 2 * Math.PI) * r, cy + Math.sin((i / m) * 2 * Math.PI) * r]);
    out.push(pts);
  }
  return out;
}

function patSpiral(c, gap, cx, cy) {
  const maxR = Math.max(Math.hypot(c.x0 - cx, c.y0 - cy), Math.hypot(c.x1 - cx, c.y1 - cy));
  const pts = [];
  let th = 0;
  for (let r = 0; r <= maxR; ) {
    pts.push([cx + Math.cos(th) * r, cy + Math.sin(th) * r]);
    th += PAT_STEP / Math.max(r, gap / 2);
    r = (gap * th) / (2 * Math.PI);
  }
  return [pts];
}

// Punktmittelpunkte im Dreiecksraster (Abstand gap), gedreht.
function patDots(c, gap, angleDeg) {
  const a = angleDeg * RAD;
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const cx = (c.x0 + c.x1) / 2;
  const cy = (c.y0 + c.y1) / 2;
  const half = Math.hypot(c.x1 - c.x0, c.y1 - c.y0) / 2;
  const rowH = (gap * Math.sqrt(3)) / 2;
  const out = [];
  for (let j = -Math.ceil(half / rowH); j * rowH <= half; j++) {
    for (let i = -Math.ceil(half / gap) - 1; i * gap <= half; i++) {
      const u = i * gap + (j & 1 ? gap / 2 : 0);
      const v = j * rowH;
      const x = cx + u * ca - v * sa;
      const y = cy + u * sa + v * ca;
      if (x >= c.x0 && x <= c.x1 && y >= c.y0 && y <= c.y1) out.push([x, y]);
    }
  }
  return out;
}

// Zerlegt eine dicht abgetastete Polyline in die Stücke, deren Punkte test() erfüllen.
function maskSplit(pts, test, minLen) {
  const out = [];
  let run = [];
  let len = 0;
  const flush = () => {
    if (run.length >= 2 && len >= minLen) out.push(run);
    run = [];
    len = 0;
  };
  for (const q of pts) {
    if (test(q)) {
      if (run.length) len += Math.hypot(q[0] - run[run.length - 1][0], q[1] - run[run.length - 1][1]);
      run.push(q);
    } else flush();
  }
  flush();
  return out;
}

// Marching Squares: Höhenlinien des Rasters v (W×H) beim Wert t, zu Polylines verbunden.
// toMm(i, j) rechnet Rasterkoordinaten in mm um.
function contourLines(v, W, H, t, toMm) {
  // Schnittpunkt auf der Kante zwischen zwei Rasterpunkten (immer gleich sortiert,
  // damit Nachbarzellen exakt dieselben Punkte erzeugen)
  const edge = (i0, j0, i1, j1) => {
    const a = v[j0 * W + i0];
    const b = v[j1 * W + i1];
    const s = (t - a) / (b - a);
    return toMm(i0 + (i1 - i0) * s, j0 + (j1 - j0) * s);
  };
  const segs = [];
  for (let j = 0; j < H - 1; j++) {
    for (let i = 0; i < W - 1; i++) {
      const tl = v[j * W + i] > t;
      const tr = v[j * W + i + 1] > t;
      const br = v[(j + 1) * W + i + 1] > t;
      const bl = v[(j + 1) * W + i] > t;
      const cs = (tl ? 8 : 0) | (tr ? 4 : 0) | (br ? 2 : 0) | (bl ? 1 : 0);
      if (cs === 0 || cs === 15) continue;
      const T = () => edge(i, j, i + 1, j);
      const B = () => edge(i, j + 1, i + 1, j + 1);
      const L = () => edge(i, j, i, j + 1);
      const Rt = () => edge(i + 1, j, i + 1, j + 1);
      switch (cs) {
        case 1: case 14: segs.push([L(), B()]); break;
        case 2: case 13: segs.push([B(), Rt()]); break;
        case 3: case 12: segs.push([L(), Rt()]); break;
        case 4: case 11: segs.push([T(), Rt()]); break;
        case 6: case 9: segs.push([T(), B()]); break;
        case 7: case 8: segs.push([L(), T()]); break;
        case 5: segs.push([L(), T()], [B(), Rt()]); break;
        case 10: segs.push([T(), Rt()], [L(), B()]); break;
      }
    }
  }
  return joinPolylines(segs);
}

// Verbindet Pfade mit gemeinsamen Endpunkten zu möglichst langen Polylines.
function joinPolylines(paths) {
  const key = (q) => q[0].toFixed(4) + ',' + q[1].toFixed(4);
  const at = new Map();
  paths.forEach((path, i) => {
    for (const q of [path[0], path.at(-1)]) {
      const k = key(q);
      if (!at.has(k)) at.set(k, []);
      at.get(k).push(i);
    }
  });
  const used = new Uint8Array(paths.length);
  const next = (q) => {
    for (const i of at.get(key(q)) || []) if (!used[i]) return i;
    return -1;
  };
  const out = [];
  for (let s = 0; s < paths.length; s++) {
    if (used[s]) continue;
    used[s] = 1;
    // vom Startsegment aus in beide Richtungen weiterlaufen
    const grow = (line) => {
      for (;;) {
        const end = line[line.length - 1];
        const i = next(end);
        if (i < 0) return line;
        used[i] = 1;
        const path = paths[i];
        if (key(path[0]) === key(end)) {
          for (let j = 1; j < path.length; j++) line.push(path[j]);
        } else {
          for (let j = path.length - 2; j >= 0; j--) line.push(path[j]);
        }
      }
    };
    const fwd = grow(paths[s].slice());
    const back = grow([paths[s][0]]);
    out.push(back.reverse().concat(fwd.slice(1)));
  }
  return out;
}

// Entfernt fast kollineare Zwischenpunkte (glatte Stellen) -> kleinere SVG.
function simplifyPolyline(pts, tol) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = out[out.length - 1];
    const b = pts[i + 1];
    const q = pts[i];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const dist = Math.abs(dy * q[0] - dx * q[1] + b[0] * a[1] - b[1] * a[0]) / (Math.hypot(dx, dy) || 1);
    if (dist > tol) out.push(q);
  }
  out.push(pts[pts.length - 1]);
  return out;
}
