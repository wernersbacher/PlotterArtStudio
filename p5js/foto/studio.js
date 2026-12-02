// Foto-Seite: ein Foto laden, gemeinsames Format + Vorverarbeitung, darunter je
// Stil (stile.js) ein Bereich mit Reglern, Vorschau, Längen-Schätzung und SVG-Export.
// Alle Einstellungen, die vom Standard abweichen, stehen in der URL (<bereich>.<key>=…).

// Papierformate (kurze × lange Seite in mm)
const PAPER = {
  a6: [105, 148, 'A6'],
  a5: [148, 210, 'A5'],
  a4: [210, 297, 'A4'],
  q20: [200, 200, '20×20 cm'],
  matte: [290, 290, 'Matte 12×12 (voll)'],
};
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

// Stift-Vorlagen: [id, Name, Strichbreite in mm]. Nennbreiten – die echte
// Strichbreite hängt von Papier und Druck ab; im Zweifel Testlinie messen
// und "eigene Breite" nehmen.
const STIFTE = [
  ['cricut-xf', 'Cricut Extra Fine Point (0,3)', 0.3],
  ['cricut-f', 'Cricut Fine Point (0,4)', 0.4],
  ['cricut-m', 'Cricut Medium Point (1,0)', 1.0],
  ['fl-01', 'Fineliner 0,1', 0.1],
  ['fl-02', 'Fineliner 0,2', 0.2],
  ['fl-03', 'Fineliner 0,3', 0.3],
  ['fl-05', 'Fineliner 0,5', 0.5],
  ['fl-08', 'Fineliner 0,8', 0.8],
  ['gel', 'Gelstift 0,5', 0.5],
  ['filz', 'Filzstift dick (1,5)', 1.5],
  ['eigen', 'eigene Breite', null],
];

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

const VOR = {
  id: 'vor',
  params: [
    { key: 'gray', label: 'Graustufen', type: 'check', value: false },
    { key: 'levels', label: 'Tonstufen', type: 'select', value: 0, options: [[0, 'stufenlos'], [2, '2 (Schwarz/Weiß)'], [3, '3'], [4, '4'], [5, '5'], [6, '6'], [8, '8']] },
    { key: 'blur', label: 'Weichzeichnen', type: 'range', min: 0, max: 4, step: 0.1, value: 0, unit: 'mm' },
    { key: 'bright', label: 'Helligkeit', type: 'range', min: -0.5, max: 0.5, step: 0.01, value: 0 },
    { key: 'contrast', label: 'Kontrast', type: 'range', min: 0.3, max: 3, step: 0.05, value: 1 },
    { key: 'gamma', label: 'Gamma (höher = heller)', type: 'range', min: 0.3, max: 3, step: 0.05, value: 1 },
  ],
};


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

function parseValue(def, s) {
  if (def.type === 'check') return s === '1' || s === 'true';
  if (def.type === 'select') {
    const hit = def.options.find((o) => String(o[0]) === s);
    return hit ? hit[0] : def.value;
  }
  const v = parseFloat(s);
  if (!isFinite(v)) return def.value;
  return def.type === 'seed' ? Math.round(v) : Math.min(Math.max(v, def.min), def.max);
}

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

function fmtNum(v, step) {
  const dec = step < 1 ? Math.min(3, String(step).split('.')[1]?.length || 0) : 0;
  return Number(v).toFixed(dec);
}

// Presets: pro Bereich benannte Einstellungen, im localStorage gespeichert.
const PRESET_KEY = 'plot-foto-presets';
const selectedPreset = {}; // bereich -> zuletzt gewähltes Preset

function loadPresets() {
  try {
    return JSON.parse(localStorage.getItem(PRESET_KEY)) || {};
  } catch (e) {
    return {};
  }
}

function savePresets(all) {
  try {
    localStorage.setItem(PRESET_KEY, JSON.stringify(all));
  } catch (e) {
    alert('Preset konnte nicht gespeichert werden: ' + e.message);
  }
}

function buildPresetBar(sec, el, onChange) {
  const bar = document.createElement('div');
  bar.className = 'presets';
  const presets = loadPresets()[sec.id] || {};
  const names = Object.keys(presets).sort((a, b) => a.localeCompare(b, 'de'));
  const cur = selectedPreset[sec.id];
  bar.innerHTML =
    `<select><option value="">Preset …</option>${names
      .map((n) => `<option${n === cur ? ' selected' : ''}>${n.replace(/</g, '&lt;')}</option>`)
      .join('')}</select>` +
    `<button type="button" class="p-save">speichern</button><button type="button" class="p-del">löschen</button>`;
  const sel = bar.querySelector('select');
  bar.querySelector('.p-del').disabled = !cur || !presets[cur];

  sel.addEventListener('change', () => {
    const name = sel.value;
    selectedPreset[sec.id] = name || undefined;
    if (name && presets[name]) {
      for (const def of sec.params) {
        const s = presets[name][def.key];
        state[sec.id][def.key] = s === undefined ? def.value : parseValue(def, String(s));
      }
      writeUrl();
      onChange(null);
    }
    buildControls(sec, el, onChange);
  });

  bar.querySelector('.p-save').addEventListener('click', () => {
    const name = (prompt('Name für das Preset:', selectedPreset[sec.id] || '') || '').trim();
    if (!name) return;
    const all = loadPresets();
    all[sec.id] = all[sec.id] || {};
    if (all[sec.id][name] && name !== selectedPreset[sec.id] && !confirm(`Preset „${name}“ überschreiben?`)) return;
    all[sec.id][name] = { ...state[sec.id] };
    savePresets(all);
    selectedPreset[sec.id] = name;
    buildControls(sec, el, onChange);
  });

  bar.querySelector('.p-del').addEventListener('click', () => {
    const name = selectedPreset[sec.id];
    if (!name || !confirm(`Preset „${name}“ löschen?`)) return;
    const all = loadPresets();
    if (all[sec.id]) delete all[sec.id][name];
    savePresets(all);
    selectedPreset[sec.id] = undefined;
    buildControls(sec, el, onChange);
  });
  return bar;
}

function buildControls(sec, el, onChange) {
  el.innerHTML = '';
  el.appendChild(buildPresetBar(sec, el, onChange));
  const conditional = [];
  const refresh = () => {
    for (const [r, d] of conditional) r.style.display = d.showIf(state[sec.id]) ? '' : 'none';
  };
  for (const def of sec.params) {
    const row = document.createElement('label');
    row.className = 'ctl ctl-' + def.type;
    const v = state[sec.id][def.key];
    let apply; // setzt die Anzeige auf einen Wert
    const mark = () => row.classList.toggle('changed', state[sec.id][def.key] !== def.value);
    const set = (val) => {
      state[sec.id][def.key] = val;
      mark();
      refresh();
      writeUrl();
      onChange(def.key);
    };

    if (def.type === 'range') {
      row.innerHTML = `<span class="lbl">${def.label}</span><input type="range" min="${def.min}" max="${def.max}" step="${def.step}" value="${v}"><span class="val"></span>`;
      const inp = row.querySelector('input');
      const out = row.querySelector('.val');
      const show = () => (out.textContent = fmtNum(inp.value, def.step) + (def.unit ? ' ' + def.unit : ''));
      show();
      apply = (val) => {
        inp.value = val;
        show();
      };
      inp.addEventListener('input', () => {
        show();
        set(parseFloat(inp.value));
      });
    } else if (def.type === 'select') {
      row.innerHTML = `<span class="lbl">${def.label}</span><select>${def.options
        .map((o) => `<option value="${o[0]}"${o[0] === v ? ' selected' : ''}>${o[1]}</option>`)
        .join('')}</select>`;
      const sel = row.querySelector('select');
      apply = (val) => (sel.value = String(val));
      sel.addEventListener('change', () => set(parseValue(def, sel.value)));
    } else if (def.type === 'check') {
      row.innerHTML = `<input type="checkbox"${v ? ' checked' : ''}><span>${def.label}</span>`;
      const cb = row.querySelector('input');
      apply = (val) => (cb.checked = val);
      cb.addEventListener('change', () => set(cb.checked));
    } else if (def.type === 'seed') {
      row.innerHTML = `<span class="lbl">${def.label}</span><input type="number" value="${v}"><button type="button">würfeln</button>`;
      const inp = row.querySelector('input');
      apply = (val) => (inp.value = val);
      inp.addEventListener('change', () => set(parseValue(def, inp.value)));
      row.querySelector('button').addEventListener('click', (e) => {
        e.preventDefault();
        inp.value = Math.floor(Math.random() * 1e6);
        set(parseInt(inp.value, 10));
      });
    }

    // ↺ setzt nur diesen Regler zurück (sichtbar, wenn vom Standard abweichend)
    const one = document.createElement('button');
    one.type = 'button';
    one.className = 'one';
    one.title = 'Standard: ' + def.value;
    one.textContent = '↺';
    one.addEventListener('click', (e) => {
      e.preventDefault();
      apply(def.value);
      set(def.value);
    });
    row.appendChild(one);
    mark();
    if (def.showIf) conditional.push([row, def]);
    el.appendChild(row);
  }
  refresh();
  const reset = document.createElement('button');
  reset.type = 'button';
  reset.className = 'reset';
  reset.textContent = 'alle zurücksetzen';
  reset.addEventListener('click', () => {
    for (const def of sec.params) state[sec.id][def.key] = def.value;
    selectedPreset[sec.id] = undefined;
    writeUrl();
    buildControls(sec, el, onChange);
    onChange(null);
  });
  el.appendChild(reset);
}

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
  let clip = { x0: m, y0: m, x1: width - m, y1: height - m };
  if (f.paper !== 'frei' && f.fit === 'contain') {
    // Zeichenbereich auf das Seitenverhältnis des Fotos verkleinern (mittig)
    const cw = clip.x1 - clip.x0;
    const ch = clip.y1 - clip.y0;
    const w = Math.min(cw, ch * a);
    const h = w / a;
    clip = { x0: (width - w) / 2, y0: (height - h) / 2, x1: (width + w) / 2, y1: (height + h) / 2 };
  }
  dims = { width, height, margin: m, clip, name };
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
  const plot = new Plot(dims.width, dims.height, dims.margin);
  plot.clip = { ...dims.clip };
  const t0 = performance.now();
  st.generate(plot, img, p, makeRng(p.seed ?? 1));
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

  const layers = [...res.plot.layers.values()].filter((l) => l.paths.length);
  let total = 0;
  let paths = 0;
  const rows = layers.map((l) => {
    let len = 0;
    for (const q of l.paths) for (let i = 1; i < q.length; i++) len += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]);
    total += len;
    paths += l.paths.length;
    return `<span class="pen"><i style="background:${l.color}"></i>${l.name}: ${fmtLen(len)}</span>`;
  });
  v.stats.innerHTML =
    `<div class="big">≈ ${fmtLen(total)} Stift · ${paths.toLocaleString('de-DE')} Pfade</div>` +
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
