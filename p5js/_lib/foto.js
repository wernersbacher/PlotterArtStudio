// Fotos als Vorlage für Plotter-Bilder (unabhängig von p5).
//
// Unter file:// darf eine Seite keine Bilddateien per Pfad auslesen (Canvas wird
// "tainted"). Deshalb wird das Foto per Drag & Drop oder Dateiauswahl geladen und
// verkleinert im localStorage gemerkt.

const FOTO_KEY = 'plot-foto';

function downscaleImage(src, maxSide) {
  const s = Math.min(1, maxSide / Math.max(src.width, src.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(src.width * s));
  c.height = Math.max(1, Math.round(src.height * s));
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

// Lädt eine Bilddatei, merkt sie sich und ruft done(canvas, dateiname) auf.
function loadImageFile(file, done, failed, latest = () => true) {
  const url = URL.createObjectURL(file);
  const im = new Image();
  im.onload = () => {
    URL.revokeObjectURL(url);
    if (!latest()) return;
    const c = downscaleImage(im, 1600);
    try {
      const data = downscaleImage(c, 1200).toDataURL('image/jpeg', 0.9);
      localStorage.setItem(FOTO_KEY, JSON.stringify({ name: file.name, data }));
    } catch (e) {
      console.warn('Foto konnte nicht gemerkt werden', e);
    }
    done(c, file.name);
  };
  im.onerror = () => {
    URL.revokeObjectURL(url);
    failed?.();
  };
  im.src = url;
}

function loadStoredImage(done) {
  let stored = null;
  try {
    stored = JSON.parse(localStorage.getItem(FOTO_KEY));
  } catch (e) {
    return;
  }
  if (!stored) return;
  const im = new Image();
  im.onload = () => done(downscaleImage(im, 1600), stored.name);
  im.src = stored.data;
}

// Abtaster für ein Foto, das "cover" (mittig beschnitten) in das Rechteck rect
// (in mm) eingepasst wird. Alle Abfragen in mm-Koordinaten, Werte 0..1.
class PlotImage {
  constructor(src, rect, pxPerMm = 4) {
    const w = Math.max(2, Math.round((rect.x1 - rect.x0) * pxPerMm));
    const h = Math.max(2, Math.round((rect.y1 - rect.y0) * pxPerMm));
    this.w = w;
    this.h = h;
    this.rect = rect;
    this.k = pxPerMm;
    if (!src) return; // leere Hülle, siehe withPixels()
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    const s = Math.max(w / src.width, h / src.height);
    g.drawImage(src, (w - src.width * s) / 2, (h - src.height * s) / 2, src.width * s, src.height * s);
    const d = g.getImageData(0, 0, w, h).data;
    this.px = new Float32Array(w * h * 3);
    for (let i = 0, j = 0; i < d.length; i += 4, j += 3) {
      this.px[j] = d[i] / 255;
      this.px[j + 1] = d[i + 1] / 255;
      this.px[j + 2] = d[i + 2] / 255;
    }
  }

  // Gleiches Format, andere Pixel.
  withPixels(px) {
    const o = new PlotImage(null, this.rect, this.k);
    o.px = px;
    return o;
  }

  // Als Canvas (für Vorschau / Einblenden), wird zwischengespeichert.
  toCanvas() {
    if (this._canvas) return this._canvas;
    const c = document.createElement('canvas');
    c.width = this.w;
    c.height = this.h;
    const g = c.getContext('2d');
    const id = g.createImageData(this.w, this.h);
    for (let i = 0, j = 0; j < this.px.length; i += 4, j += 3) {
      id.data[i] = this.px[j] * 255;
      id.data[i + 1] = this.px[j + 1] * 255;
      id.data[i + 2] = this.px[j + 2] * 255;
      id.data[i + 3] = 255;
    }
    g.putImageData(id, 0, 0);
    return (this._canvas = c);
  }

  // Farbe an (x, y), bilinear interpoliert -> [r, g, b]
  rgb(x, y, out = [0, 0, 0]) {
    const fx = Math.min(Math.max((x - this.rect.x0) * this.k - 0.5, 0), this.w - 1);
    const fy = Math.min(Math.max((y - this.rect.y0) * this.k - 0.5, 0), this.h - 1);
    const ix = Math.min(Math.floor(fx), this.w - 2);
    const iy = Math.min(Math.floor(fy), this.h - 2);
    const tx = fx - ix;
    const ty = fy - iy;
    const i00 = (iy * this.w + ix) * 3;
    const i01 = i00 + 3;
    const i10 = i00 + this.w * 3;
    const i11 = i10 + 3;
    const px = this.px;
    for (let c = 0; c < 3; c++) {
      out[c] = (px[i00 + c] * (1 - tx) + px[i01 + c] * tx) * (1 - ty) + (px[i10 + c] * (1 - tx) + px[i11 + c] * tx) * ty;
    }
    return out;
  }

  // Mittelwert über ein Quadrat mit halber Kantenlänge r um (x, y) – für Rasterzellen.
  rgbAvg(x, y, r) {
    const n = Math.max(1, Math.min(8, Math.round(r * this.k)));
    const out = [0, 0, 0];
    const sample = [0, 0, 0];
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        this.rgb(x - r + ((i + 0.5) * 2 * r) / n, y - r + ((j + 0.5) * 2 * r) / n, sample);
        out[0] += sample[0];
        out[1] += sample[1];
        out[2] += sample[2];
      }
    }
    return out.map((v) => v / (n * n));
  }

  // Helligkeit 0 (schwarz) .. 1 (weiß); mit r > 0 über eine Zelle gemittelt.
  lum(x, y, r = 0) {
    const [R, G, B] = r > 0 ? this.rgbAvg(x, y, r) : this.rgb(x, y);
    return 0.299 * R + 0.587 * G + 0.114 * B;
  }

  // Einfache CMYK-Separation -> [c, m, y, k]; black = Anteil des Schwarzaufbaus (0..1).
  cmyk(x, y, r = 0, black = 1) {
    const [R, G, B] = r > 0 ? this.rgbAvg(x, y, r) : this.rgb(x, y);
    const k = (1 - Math.max(R, G, B)) * black;
    if (k >= 0.999) return [0, 0, 0, 1];
    const f = (v) => Math.min(Math.max((1 - v - k) / (1 - k), 0), 1);
    return [f(R), f(G), f(B), k];
  }
}

// Vorverarbeitung, gibt ein neues PlotImage zurück. Reihenfolge:
// Weichzeichnen -> Graustufen -> Helligkeit/Kontrast/Gamma -> Posterisieren.
//   o.blur     Radius in mm (0 = aus)
//   o.gray     true = Graustufen
//   o.bright   -1..1, o.contrast Faktor (1 = neutral), o.gamma (> 1 hellt auf)
//   o.levels   Anzahl Tonstufen (0 = stufenlos, 2 = Schwarz/Weiß)
function preprocessImage(img, o) {
  const rpx = Math.round(o.blur * img.k);
  const lv = o.levels >= 2 ? o.levels - 1 : 0;
  if (!rpx && !o.gray && !o.bright && o.contrast === 1 && o.gamma === 1 && !lv) return img;
  let px = Float32Array.from(img.px);
  if (rpx > 0) {
    for (let pass = 0; pass < 2; pass++) {
      px = boxBlur(px, img.w, img.h, rpx, true);
      px = boxBlur(px, img.w, img.h, rpx, false);
    }
  }
  const inv = 1 / o.gamma;
  const tone = (v) => {
    v = (v - 0.5) * o.contrast + 0.5 + o.bright;
    v = Math.min(Math.max(v, 0), 1);
    if (inv !== 1) v = Math.pow(v, inv);
    return lv ? Math.round(v * lv) / lv : v;
  };
  for (let j = 0; j < px.length; j += 3) {
    if (o.gray) {
      const l = tone(0.299 * px[j] + 0.587 * px[j + 1] + 0.114 * px[j + 2]);
      px[j] = px[j + 1] = px[j + 2] = l;
    } else {
      px[j] = tone(px[j]);
      px[j + 1] = tone(px[j + 1]);
      px[j + 2] = tone(px[j + 2]);
    }
  }
  return img.withPixels(px);
}

// Kastenfilter in x- oder y-Richtung (Radius r Pixel).
function boxBlur(src, w, h, r, horizontal, channels = 3) {
  const out = new Float32Array(src.length);
  const len = horizontal ? w : h;
  const lines = horizontal ? h : w;
  const step = horizontal ? channels : w * channels;
  for (let l = 0; l < lines; l++) {
    const base = horizontal ? l * w * channels : l * channels;
    for (let c = 0; c < channels; c++) {
      let sum = 0;
      const at = (i) => src[base + Math.min(Math.max(i, 0), len - 1) * step + c];
      for (let i = -r; i <= r; i++) sum += at(i);
      for (let i = 0; i < len; i++) {
        out[base + i * step + c] = sum / (2 * r + 1);
        sum += at(i + r + 1) - at(i - r);
      }
    }
  }
  return out;
}

// Zerlegt RGB-Dunkelheit in nichtnegative Farbanteile für die gewählten Stifte.
function createPhotoInkSeparator(colors) {
  const absorption = colors.map((hex) => [1, 3, 5].map((i) => 1 - parseInt(hex.slice(i, i + 2), 16) / 255));
  const powers = absorption.map(([r, g, b]) => r * r + g * g + b * b);
  return (r, g, b, amounts) => {
    amounts.fill(0);
    for (let pass = 0; pass < 6; pass++) {
      for (let ink = 0; ink < absorption.length; ink++) {
        if (powers[ink] < 0.001) continue;
        const [ar, ag, ab] = absorption[ink];
        const step = (r * ar + g * ag + b * ab) / powers[ink];
        const delta = Math.min(1 - amounts[ink], Math.max(-amounts[ink], step));
        amounts[ink] += delta;
        r -= delta * ar;
        g -= delta * ag;
        b -= delta * ab;
      }
    }
  };
}

// Kleiner reproduzierbarer Zufallsgenerator (mulberry32) -> Funktion, die 0..1 liefert.
function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
