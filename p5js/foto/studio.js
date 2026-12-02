// Foto-Seite: ein Foto laden, gemeinsames Format + Vorverarbeitung, darunter je
// Stil (stile.js) ein Bereich mit Reglern, Vorschau, Längen-Schätzung und SVG-Export.
// Alle Einstellungen, die vom Standard abweichen, stehen in der URL (<bereich>.<key>=…).

// Zeichenfläche des Cricut Maker 4: ca. 11,5" auf der 12×12-Matte, 11,5" × 23,5" auf 12×24
const MAT = { w: 292, long: 597 };

const FORMAT = {
  id: 'fmt',
  params: [
    { key: 'paper', label: 'Papier', type: 'select', value: 'a4', options: [['a6', 'A6 (105×148)'], ['a5', 'A5 (148×210)'], ['a4', 'A4 (210×297)'], ['q20', 'Quadrat 20×20 cm'], ['matte', 'ganze 12×12-Matte (290×290)'], ['frei', 'frei (Größe nach Foto)']] },
    { key: 'orient', label: 'Ausrichtung', type: 'select', value: 'auto', options: [['auto', 'wie das Foto'], ['hoch', 'Hochformat'], ['quer', 'Querformat']], showIf: (f) => f.paper !== 'frei' },
    { key: 'fit', label: 'Foto einpassen', type: 'select', value: 'cover', options: [['cover', 'Seite füllen (beschneiden)'], ['contain', 'ganzes Foto zeigen']], showIf: (f) => f.paper !== 'frei' },
    { key: 'size', label: 'längere Seite', type: 'range', min: 80, max: 590, step: 5, value: 240, unit: 'mm', showIf: (f) => f.paper === 'frei' },
    { key: 'margin', label: 'Rand', type: 'range', min: 0, max: 30, step: 1, value: 12, unit: 'mm' },
  ],
};

const STIFT = {
  id: 'stift',
  params: [
    { key: 'typ', label: 'Vorlage', type: 'select', value: 'cricut-f', options: STIFTE.map((t) => [t[0], t[1]]) },
    { key: 'breite', label: 'Strichbreite', type: 'range', min: 0.05, max: 3, step: 0.05, value: 0.4, unit: 'mm', showIf: (s) => s.typ === 'eigen' },
  ],
};

// Strichbreite des gewählten Stifts in mm (gilt für alle Stile)
function penWidth() {
  const t = STIFTE.find((x) => x[0] === state.stift.typ);
  return t && t[2] !== null ? t[2] : state.stift.breite;
}

function penName() {
  const t = STIFTE.find((x) => x[0] === state.stift.typ);
  return t && t[2] !== null ? t[1] : `eigener Stift (${String(state.stift.breite).replace('.', ',')})`;
}

const SECTIONS = [FORMAT, STIFT, VOR, ...STILE];
const state = {}; // bereich -> { key: wert }

let foto = null; // Canvas mit dem Foto
let dims = null; // { width, height, clip }
let rawImg = null; // PlotImage ohne Vorverarbeitung
let preImg = null; // PlotImage mit Vorverarbeitung
const results = {}; // stil -> { plot, img }
const views = {}; // stil -> DOM-Elemente

// ---------------------------------------------------------------------------
// Einstellungen <-> URL

function initState() {
  const q = new URLSearchParams(location.search);
  for (const sec of SECTIONS) {
    state[sec.id] = {};
    for (const def of sec.params) {
      const s = q.get(`${sec.id}.${def.key}`);
      state[sec.id][def.key] = s === null ? def.value : parseValue(def, s);
    }
  }
}

function writeUrl() {
  const q = new URLSearchParams();
  for (const sec of SECTIONS) {
    for (const def of sec.params) {
      const v = state[sec.id][def.key];
      if (v !== def.value) q.set(`${sec.id}.${def.key}`, def.type === 'check' ? (v ? 1 : 0) : v);
    }
  }
  const s = q.toString();
  history.replaceState(null, '', s ? `?${s}` : location.pathname);
}

// ---------------------------------------------------------------------------
// Regler

const buildControls = createParameterControls(state, writeUrl);

// ---------------------------------------------------------------------------
// Rechnen (entprellt, damit Regler flüssig bleiben)

const timers = {};
function schedule(id, fn, ms = 60) {
  clearTimeout(timers[id]);
  timers[id] = setTimeout(fn, ms);
}

function updateBase() {
  if (!foto) return;
  const f = state.fmt;
  const a = foto.width / foto.height;
  let width;
  let height;
  let name;
  if (f.paper === 'frei' || !PAPER[f.paper]) {
    width = Math.round(a >= 1 ? f.size : f.size * a);
    height = Math.round(a >= 1 ? f.size / a : f.size);
    name = 'frei';
  } else {
    const [short, long, label] = PAPER[f.paper];
    const quer = f.orient === 'quer' || (f.orient === 'auto' && a >= 1);
    width = quer ? long : short;
    height = quer ? short : long;
    name = short === long ? label : `${label} ${quer ? 'quer' : 'hoch'}`;
  }
  const m = Math.min(f.margin, width / 2 - 5, height / 2 - 5);
  dims = { width, height, margin: m, name };
  dims.clip = photoClip(foto, dims, f.paper === 'frei' ? 'cover' : f.fit);
  rawImg = new PlotImage(foto, dims.clip);
  updateFormatInfo();
  updatePre();
}

// Hinweis unter den Format-Reglern: Größe und welche Matte nötig ist
function updateFormatInfo() {
  const el = document.getElementById('fmt-info');
  const lo = Math.min(dims.width, dims.height);
  const hi = Math.max(dims.width, dims.height);
  const mat = hi <= MAT.w ? 'passt auf die 12×12-Matte' : lo <= MAT.w && hi <= MAT.long ? 'braucht die 12×24-Matte' : '⚠ größer als die Zeichenfläche des Cricut';
  el.textContent = `${dims.name}: ${dims.width} × ${dims.height} mm, Zeichenbereich ${Math.round(dims.clip.x1 - dims.clip.x0)} × ${Math.round(dims.clip.y1 - dims.clip.y0)} mm – ${mat}`;
}

function updatePre() {
  if (!rawImg) return;
  const v = state.vor;
  preImg = preprocessImage(rawImg, { ...v, levels: Number(v.levels) });
  drawPrePreview();
  for (const st of STILE) updateStil(st);
}

function updateStil(st) {
  if (!dims) return;
  const p = { ...state[st.id], pen: penWidth() };
  const img = p.pre === false ? rawImg : preImg;
  const t0 = performance.now();
  const plot = generatePhotoStyle(st, img, dims, p);
  results[st.id] = { plot, img, ms: performance.now() - t0 };
  drawStil(st);
}

// ---------------------------------------------------------------------------
// Anzeige

function fitCanvas(canvas, w, h) {
  const dpr = window.devicePixelRatio || 1;
  // Breite der Spalte, aber nie höher als ~85 % des Fensters (Hochformat-Fotos)
  const maxH = Math.max(300, window.innerHeight * 0.85);
  const cssW = Math.min(canvas.parentElement.clientWidth, (maxH * w) / h);
  const scale = (cssW * dpr) / w;
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  canvas.style.width = cssW + 'px';
  canvas.style.height = (cssW * h) / w + 'px';
  return scale;
}

function drawPrePreview() {
  const c = document.getElementById('vor-preview');
  const scale = fitCanvas(c, dims.width, dims.height);
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, c.width, c.height);
  const r = dims.clip;
  g.drawImage(preImg.toCanvas(), r.x0 * scale, r.y0 * scale, (r.x1 - r.x0) * scale, (r.y1 - r.y0) * scale);
}

function fmtLen(mm) {
  return mm >= 1000 ? (mm / 1000).toFixed(1).replace('.', ',') + ' m' : Math.round(mm) + ' mm';
}

function drawStil(st) {
  const res = results[st.id];
  const v = views[st.id];
  if (!res) return;
  const p = state[st.id];
  const scale = fitCanvas(v.canvas, dims.width, dims.height);
  const showFoto = v.foto.checked;
  res.plot.drawTo(v.canvas.getContext('2d'), scale, penWidth(), (g) => {
    if (!showFoto) return;
    const r = dims.clip;
    g.globalAlpha = 0.35;
    g.drawImage(res.img.toCanvas(), r.x0 * scale, r.y0 * scale, (r.x1 - r.x0) * scale, (r.y1 - r.y0) * scale);
    g.globalAlpha = 1;
  });

  const { length, paths, layers } = res.plot.stats();
  const rows = layers.map((l) => `<span class="pen"><i style="background:${l.color}"></i>${l.name}: ${fmtLen(l.length)}</span>`);
  v.stats.innerHTML =
    `<div class="big">≈ ${fmtLen(length)} Stift · ${paths.toLocaleString('de-DE')} Pfade</div>` +
    `<div>${rows.join(' ')}</div>` +
    `<div class="small">${dims.name}, ${dims.width}×${dims.height} mm · ${penName()} · ${Math.round(res.ms)} ms</div>`;
}

function saveStil(st) {
  const res = results[st.id];
  if (!res) return;
  const p = state[st.id];
  const name = (fotoName.replace(/\.[^.]*$/, '') || 'foto') + `-${st.id}` + (p.seed !== undefined ? `-${p.seed}` : '');
  res.plot.saveSVG(`${name}.svg`, penWidth());
}

// ---------------------------------------------------------------------------
// Aufbau

let fotoName = '';

function setFoto(c, name) {
  foto = c;
  fotoName = name;
  document.getElementById('foto-name').textContent = name;
  document.body.classList.add('has-foto');
  updateBase();
}

function buildStilSection(st) {
  const sec = document.createElement('section');
  sec.className = 'stil';
  sec.innerHTML = `
    <div class="controls">
      <h2>${st.title}</h2>
      <p class="info">${st.info}</p>
      <div class="params"></div>
    </div>
    <div class="view">
      <div class="canvas-wrap"><canvas></canvas></div>
      <div class="bar">
        <label><input type="checkbox" class="foto-cb"> Foto einblenden</label>
        <button type="button" class="save">SVG speichern</button>
      </div>
      <div class="stats"></div>
    </div>`;
  document.getElementById('stile').appendChild(sec);
  views[st.id] = {
    canvas: sec.querySelector('canvas'),
    stats: sec.querySelector('.stats'),
    foto: sec.querySelector('.foto-cb'),
  };
  views[st.id].foto.addEventListener('change', () => drawStil(st));
  sec.querySelector('.save').addEventListener('click', () => saveStil(st));
  buildControls(st, sec.querySelector('.params'), () => schedule(st.id, () => updateStil(st)));
}

function init() {
  initState();
  buildControls(FORMAT, document.getElementById('fmt-params'), () => schedule('base', updateBase, 120));
  buildControls(STIFT, document.getElementById('stift-params'), () =>
    schedule('stift', () => {
      for (const st of STILE) updateStil(st);
    }, 120)
  );
  buildControls(VOR, document.getElementById('vor-params'), () => schedule('pre', updatePre, 120));
  for (const st of STILE) buildStilSection(st);

  document.getElementById('foto-input').addEventListener('change', (e) => {
    if (e.target.files[0]) loadImageFile(e.target.files[0], setFoto);
  });
  document.addEventListener('dragover', (e) => e.preventDefault());
  document.addEventListener('drop', (e) => {
    e.preventDefault();
    const f = [...e.dataTransfer.files].find((x) => x.type.startsWith('image/'));
    if (f) loadImageFile(f, setFoto);
  });
  window.addEventListener('resize', () =>
    schedule('resize', () => {
      if (!dims) return;
      drawPrePreview();
      for (const st of STILE) drawStil(st);
    }, 150)
  );
  loadStoredImage(setFoto);
}

init();
