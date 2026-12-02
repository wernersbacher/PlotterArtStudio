// Deklarative Regler und benannte Presets für Foto-Stile und Studio.

function parseValue(def, s) {
  if (def.type === 'check') return s === '1' || s === 'true';
  if (def.type === 'color') return /^#[0-9a-f]{6}$/i.test(s) ? s.toLowerCase() : def.value;
  if (def.type === 'select') {
    const hit = def.options.find((o) => String(o[0]) === s);
    return hit ? hit[0] : def.value;
  }
  const v = parseFloat(s);
  if (!isFinite(v)) return def.value;
  return def.type === 'seed' ? Math.round(v) : Math.min(Math.max(v, def.min), def.max);
}

function fmtNum(v, step) {
  const dec = step < 1 ? Math.min(3, String(step).split('.')[1]?.length || 0) : 0;
  return Number(v).toFixed(dec);
}

// Presets: pro Bereich benannte Einstellungen, im localStorage gespeichert.
const PRESET_KEY = 'plot-foto-presets';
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

function createParameterControls(state, writeUrl, rangeInterval = 0) {
  const selectedPreset = {};

  function buildPresetBar(sec, onChange, rebuild) {
    const bar = document.createElement('div');
    bar.className = 'presets';
    const presets = loadPresets()[sec.id] || {};
    const names = Object.keys(presets).sort((a, b) => a.localeCompare(b, 'de'));
    const cur = selectedPreset[sec.id];
    bar.innerHTML =
      '<select aria-label="Preset"><option value="">Preset …</option></select>' +
      '<button type="button" class="p-save">speichern</button><button type="button" class="p-del">löschen</button>';
    const sel = bar.querySelector('select');
    for (const name of names) sel.add(new Option(name, name, false, name === cur));
    bar.querySelector('.p-del').disabled = !cur || !Object.hasOwn(presets, cur);

    sel.addEventListener('change', () => {
      const name = sel.value;
      selectedPreset[sec.id] = name || undefined;
      if (name && Object.hasOwn(presets, name)) {
        for (const def of sec.params) {
          const s = presets[name][def.key];
          state[sec.id][def.key] = s === undefined ? def.value : parseValue(def, String(s));
        }
        writeUrl();
        onChange(null);
      }
      rebuild();
    });

    bar.querySelector('.p-save').addEventListener('click', () => {
      const name = (prompt('Name für das Preset:', selectedPreset[sec.id] || '') || '').trim();
      if (!name) return;
      const all = loadPresets();
      all[sec.id] = all[sec.id] || {};
      if (Object.hasOwn(all[sec.id], name) && name !== selectedPreset[sec.id] && !confirm(`Preset „${name}“ überschreiben?`)) return;
      Object.defineProperty(all[sec.id], name, { value: { ...state[sec.id] }, enumerable: true, configurable: true, writable: true });
      savePresets(all);
      selectedPreset[sec.id] = name;
      rebuild();
    });

    bar.querySelector('.p-del').addEventListener('click', () => {
      const name = selectedPreset[sec.id];
      if (!name || !confirm(`Preset „${name}“ löschen?`)) return;
      const all = loadPresets();
      if (all[sec.id]) delete all[sec.id][name];
      savePresets(all);
      selectedPreset[sec.id] = undefined;
      rebuild();
    });
    return bar;
  }

  function buildControls(sec, el, onChange, layout) {
    const rebuild = () => buildControls(sec, el, onChange, layout);
    const presets = buildPresetBar(sec, onChange, rebuild);
    const rows = new Map();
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
        if (state[sec.id][def.key] === val) return;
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
        let lastUpdate = -Infinity;
        let pendingUpdate;
        const update = () => {
          clearTimeout(pendingUpdate);
          pendingUpdate = undefined;
          const value = Number(inp.value);
          if (!inp.isConnected || state[sec.id][def.key] === value) return;
          lastUpdate = performance.now();
          set(value);
        };
        inp.addEventListener('input', () => {
          show();
          if (pendingUpdate !== undefined) return;
          const wait = rangeInterval - (performance.now() - lastUpdate);
          if (wait <= 0) update();
          else pendingUpdate = setTimeout(update, Math.ceil(wait));
        });
        if (rangeInterval) {
          inp.addEventListener('pointerup', update);
          inp.addEventListener('change', update);
        }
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
      } else if (def.type === 'color') {
        row.innerHTML = `<span class="lbl">${def.label}</span><input type="color" value="${v}">`;
        const input = row.querySelector('input');
        apply = (val) => { input.value = val; };
        input.addEventListener('change', () => set(input.value));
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

      row.querySelector('input, select').setAttribute('aria-label', def.label);
      // ↺ setzt nur diesen Regler zurück (sichtbar, wenn vom Standard abweichend)
      const one = document.createElement('button');
      one.type = 'button';
      one.className = 'one';
      one.title = 'Standard: ' + def.value;
      one.setAttribute('aria-label', def.label + ' zurücksetzen');
      one.textContent = '↺';
      one.addEventListener('click', (e) => {
        e.preventDefault();
        apply(def.value);
        set(def.value);
      });
      row.appendChild(one);
      mark();
      if (def.showIf) conditional.push([row, def]);
      rows.set(def.key, row);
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
      rebuild();
      onChange(null);
    });
    if (layout) layout({ presets, rows, reset });
    else el.replaceChildren(presets, ...rows.values(), reset);
  }

  return buildControls;
}
