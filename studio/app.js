{
  const $ = (id) => document.getElementById(id);
  const t = I18N.t;
  I18N.translateTree(document.body);
  const generative = [
    { id: 'truchet', title: 'Truchet-Kacheln', icon: '◔', info: 'Gedrehte Viertelkreise bilden ineinanderlaufende Bänder.' },
    { id: 'flowfield', title: 'Strömungsfeld', icon: '≋', info: 'Linien folgen einem Strömungsfeld und halten dabei Abstand voneinander.' },
    { id: 'wellen', title: 'Interferenzwellen', icon: '∿', info: 'Mehrere Wellenzentren lenken horizontale Linien aus.' },
    { id: 'wellen-text', title: 'Textrelief', icon: 'T', info: 'Wellenlinien heben den Text als Relief aus dem Papier.' },
    { id: 'moire', title: 'Moiré', icon: '◎', info: 'Versetzte Kreise in zwei Farben überlagern sich zu einem Moiré-Muster.' },
    PCB_TOOL,
    { id: 'siebdruck', title: 'Siebdruck', icon: '⁙', info: 'Zwei gedrehte Raster aus spiralgefüllten Halbtonpunkten.' },
    { id: 'siebdruck-filz', title: 'Siebdruck · Filzstift', icon: '⠿', info: 'Halbtonpunkte als kleine Kreise. Für volle Punkte eignet sich das Profil „Filzstift dick (1,5)“.' },
    ISLAND_ATLAS,
    BEAD_TOOL,
  ];
  const modes = {
    generativ: { label: 'Generativ', title: 'Muster', icon: '◩', items: generative },
    foto: { label: 'Foto', title: 'Foto-Stile', icon: '▧', items: STILE },
    vintage: { label: 'Vintage', title: 'Motive', icon: '▤', items: posters.map((poster) => ({ ...poster, id: poster.file, info: poster.caption })) },
  };
  const primaryPhotoParams = {
    sieb: ['mode', 'spacing', 'dotMax'],
    wellen: ['form', 'gap', 'amp'],
    schraffur: ['gap', 'layers', 'angle'],
    stroem: ['field', 'dMin', 'dMax', 'infl', 'petals', 'fieldScale'],
    flaechen: ['levels', 'muster', 'gapDark', 'gapLight', 'tile'],
    stippling: ['mode', 'count', 'gamma'],
    fadengrafik: ['pins', 'lines', 'gamma'],
    konturwachstum: ['threshold', 'steps', 'spacing'],
    kanten: ['smooth', 'sensitivity', 'minLen'],
    'perlen-foto': ['count', 'colors', 'palette'],
  };
  const number = new Intl.NumberFormat(I18N.locale, { maximumFractionDigits: 2 });
  const pageDefaults = { format: 'a4', orientation: 'hoch', width: 210, height: 297, margin: 12, pen: 'cricut-f', nib: 0.4 };
  const pageKey = 'plotter-studio-page';
  const query = new URLSearchParams(location.search);
  const posterOrientations = new Map(posters.filter((poster) => poster.orientation).flatMap(({ file }) => {
    const orientation = query.get(`${file}.orientation`);
    return ['hoch', 'quer'].includes(orientation) ? [[file, orientation]] : [];
  }));
  const sections = [VOR, COLOR_OUTPUT, ...STILE, ...generative.filter(({ params }) => params)];
  const styleState = Object.fromEntries(sections.map(({ id, params }) => [id, Object.fromEntries(params.map((def) => {
    const raw = query.get(`${id}.${def.key}`);
    return [def.key, raw === null ? def.value : parseValue(def, raw)];
  }))]));
  const photoLayerOrders = new Map(STILE.flatMap(({ id }) => {
    const order = query.get(`${id}.order`);
    return order ? [[id, order.split(',')]] : [];
  }));
  const styleControls = createParameterControls(styleState, writeUrl, 250);
  const lastTool = Object.fromEntries(Object.entries(modes).map(([id, mode]) => [id, mode.items[0].id]));
  const seeds = Object.fromEntries(generative.filter(({ usesSeed }) => usesSeed !== false)
    .map(({ id }) => [id, Math.round(numberOr(query.get(`seed.${id}`), 2345))]));
  let text = query.get('text') || 'PLOT|ART';
  let photoFit = query.get('fit') === 'contain' ? 'contain' : 'cover';
  let vintagePaper = query.get('paper') === 'white' ? 'white' : 'vintage';
  let inkCount = ['1', '2', '3'].includes(query.get('inks')) ? Number(query.get('inks')) : 2;
  const pageState = readPage();
  let modeId;
  let tool;
  let page;
  let photo;
  let photoName = '';
  let photoRequest = 0;
  let photoError = '';
  let photoBase;
  let showSource = false;
  const underlays = new Set();
  const openPhotoSections = new Set();
  let renderId = 0;
  let timer;
  let result;
  let painted;
  let scale = 1;
  let rulerWidth;
  let rulerHeight;

  function numberOr(value, fallback) {
    return value !== null && value !== '' && Number.isFinite(Number(value)) ? Number(value) : fallback;
  }

  function readPage() {
    let stored;
    try { stored = JSON.parse(localStorage.getItem(pageKey)); } catch {}
    return Object.fromEntries(Object.entries(pageDefaults).map(([key, fallback]) => [
      key, query.get(`page.${key}`) ?? stored?.[key] ?? fallback,
    ]));
  }

  function normalizePage() {
    const format = pageState.format;
    if (format !== 'frei' && !Object.hasOwn(PAPER, format)) pageState.format = 'a4';
    if (pageState.orientation !== 'quer') pageState.orientation = 'hoch';
    if (!STIFTE.some(([id]) => id === pageState.pen)) pageState.pen = pageDefaults.pen;
    for (const key of ['width', 'height', 'margin', 'nib']) {
      const input = $(key);
      const precision = 1 / Number(input.step);
      const value = numberOr(pageState[key], pageDefaults[key]);
      pageState[key] = Math.round(Math.max(Number(input.min), Math.min(Number(input.max), value)) * precision) / precision;
    }
  }

  function getPage(orientation) {
    const preset = PAPER[pageState.format];
    let [width, height] = preset || [pageState.width, pageState.height];
    if (preset && orientation === 'quer') [width, height] = [height, width];
    const nib = STIFTE.find(([id]) => id === pageState.pen)[2] ?? pageState.nib;
    return { width, height, nib, margin: pageState.margin };
  }

  function writeUrl() {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(pageState)) params.set(`page.${key}`, value);
    for (const [id, value] of posterOrientations) params.set(`${id}.orientation`, value);
    for (const [id, seed] of Object.entries(seeds)) {
      if (seed !== 2345) params.set(`seed.${id}`, seed);
    }
    if (text !== 'PLOT|ART') params.set('text', text);
    if (photoFit !== 'cover') params.set('fit', photoFit);
    if (inkCount !== 2) params.set('inks', inkCount);
    if (vintagePaper !== 'vintage') params.set('paper', vintagePaper);
    for (const [id, order] of photoLayerOrders) params.set(`${id}.order`, order.join(','));
    for (const { id, params: defs } of sections) {
      for (const def of defs) {
        const value = styleState[id][def.key];
        if (value !== def.value) params.set(`${id}.${def.key}`, value);
      }
    }
    threadArt.writeUrl(params);
    const url = `?${params}#${modeId}/${tool.id}`;
    if (url !== location.search + location.hash) history.replaceState(null, '', url);
  }

  function link(label, hash, marker, active, isMode) {
    const a = document.createElement('a');
    a.href = hash;
    a.append(marker, document.createTextNode(label));
    if (active) a.setAttribute('aria-current', isMode ? 'true' : 'page');
    return a;
  }

  function icon(symbol, className) {
    const el = document.createElement('span');
    el.className = className;
    el.setAttribute('aria-hidden', 'true');
    el.textContent = symbol;
    return el;
  }

  function showNavigation() {
    const mode = modes[modeId];
    const active = document.activeElement;
    const focusedNav = active.closest('#modes, #tools');
    const focusedHash = active.hash;
    $('modes').replaceChildren(...Object.entries(modes).map(([id, entry]) =>
      link(t(entry.label), `#${id}/${lastTool[id]}`, icon(entry.icon, 'mode-icon'), id === modeId, true)
    ));
    $('tools-label').textContent = t(mode.title);
    $('tools').replaceChildren(...mode.items.map((entry) => {
      let marker = icon(entry.icon || '·', 'tool-icon');
      if (modeId === 'vintage') {
        marker = new Image();
        marker.src = `vintage/svg/${entry.file}.svg`;
        marker.alt = '';
        marker.className = 'tool-thumb';
      }
      return link(t(entry.title), `#${modeId}/${entry.id}`, marker, entry.id === tool.id, false);
    }));
    $('document-mode').textContent = t(mode.label);
    $('document-tool').textContent = t(tool.title);
    $('tool-title').textContent = t(tool.title);
    $('tool-description').hidden = modeId === 'foto';
    $('tool-description').textContent = t(tool.info);
    $('photo-preview').hidden = modeId !== 'foto' || !photo;
    if (focusedNav) [...focusedNav.children].find((item) => item.hash === focusedHash)?.focus();
  }

  function navigate() {
    const [requestedMode, requestedTool] = location.hash.slice(1).split('/');
    const nextMode = Object.hasOwn(modes, requestedMode) ? requestedMode : 'generativ';
    const nextTool = modes[nextMode].items.find(({ id }) => id === requestedTool) || modes[nextMode].items[0];
    if (modeId === nextMode && tool === nextTool) return;
    if (modeId !== nextMode) $('metrics').open = nextMode !== 'foto';
    modeId = nextMode;
    tool = nextTool;
    refreshPage();
    threadArt.activate(tool.id === 'fadengrafik');
    lastTool[modeId] = tool.id;
    showNavigation();
    showControls();
    writeUrl();
    queueRender();
  }

  function refreshPage() {
    const previous = page;
    normalizePage();
    const orientation = posterOrientations.get(tool.id) ?? tool.orientation ?? pageState.orientation;
    page = getPage(orientation);
    for (const key of Object.keys(pageState)) $(key).value = pageState[key];
    $('orientation').value = orientation;
    const custom = pageState.format === 'frei';
    $('width-field').hidden = !custom;
    $('height-field').hidden = !custom;
    $('orientation-field').hidden = custom;
    $('orientation').disabled = page.width === page.height;
    $('nib-field').hidden = pageState.pen !== 'eigen';
    const short = Math.min(page.width, page.height);
    const long = Math.max(page.width, page.height);
    const mat = t(long <= 292 ? 'Matte 12×12' : short <= 292 && long <= 597 ? 'Matte 12×24' : 'Außerhalb der Cricut-Zeichenfläche');
    const status = $('page-status');
    status.textContent = t('{width} × {height} mm · Stift {nib} mm · {mat}', { width: number.format(page.width), height: number.format(page.height), nib: number.format(page.nib), mat });
    status.classList.toggle('mat-note', short > 292 || long > 597);
    if (page.width !== previous?.width || page.height !== previous.height || page.margin !== previous.margin) resizeSheet();
  }

  function changePage() {
    refreshPage();
    try { localStorage.setItem(pageKey, JSON.stringify(pageState)); } catch {}
    writeUrl();
    queueRender();
  }

  function changeSeed(value) {
    seeds[tool.id] = Math.round(numberOr(value, seeds[tool.id]));
    $('seed').value = seeds[tool.id];
    writeUrl();
    queueRender();
  }

  function reroll() {
    changeSeed((seeds[tool.id] + 1 + Math.floor(Math.random() * 999999)) % 1000000);
  }

  function showControls() {
    const host = $('tool-controls');
    if (modeId === 'generativ') {
      host.innerHTML = `
        ${tool.usesSeed === false ? '' : `<section class="inspector-section">
          <h2>${t('Variation')}</h2>
          <label class="field" for="seed">${t('Seed')}</label>
          <div class="seed-row">
            <input id="seed" type="number" step="1" value="${seeds[tool.id]}">
            <button type="button" id="reroll" title="${t('Tastenkürzel R')}">${t('Neu würfeln')}</button>
          </div>
          ${tool.id === 'wellen-text' ? `<label class="field">${t('Relieftext')}<textarea id="relief-text" rows="3"></textarea></label>` : ''}
        </section>`}
        ${tool.params ? `<section class="inspector-section"><h2>${t(tool.settingsTitle ?? 'Musterregler')}</h2><div id="generative-controls"></div>
          ${tool.source ? '<p><a id="generative-source" target="_blank" rel="noopener noreferrer"></a></p>' : ''}</section>` : ''}`;
      $('seed')?.addEventListener('change', (event) => changeSeed(event.target.value));
      $('reroll')?.addEventListener('click', reroll);
      if (tool.params) {
        const controls = $('generative-controls');
        const updateSource = () => {
          if (!tool.source) return;
          const link = $('generative-source');
          const { href, label } = tool.source(styleState[tool.id]);
          link.href = href;
          link.textContent = t(label);
        };
        styleControls(tool, controls, () => {
          updateSource();
          queueRender(60);
        }, ({ presets, rows, reset }) => {
          controls.replaceChildren(...rows.values(), presets, reset);
          updateSource();
        });
      }
      if (tool.id === 'wellen-text') {
        $('relief-text').value = text.replaceAll('|', '\n');
        $('relief-text').addEventListener('input', (event) => {
          text = event.target.value.replace(/\r?\n/g, '|') || 'PLOT|ART';
          writeUrl();
          queueRender(140);
        });
      }
    } else if (modeId === 'foto') {
      host.innerHTML = `
        <div class="inspector-section photo-file">
          <button type="button" id="open-image">${t('Foto öffnen …')}</button>
          <p id="file-name" class="file-name" role="status" hidden></p>
        </div>
        <div id="photo-controls" hidden>
          <section class="inspector-section" id="photo-layer-order" aria-labelledby="photo-layer-order-title" hidden>
            <h2 id="photo-layer-order-title">${t('Druckreihenfolge')}</h2>
            <p>${t('Von oben nach unten plotten.')}</p>
            <ol class="layer-order"></ol>
          </section>
          <details class="inspector-section photo-disclosure" id="preprocessing">
            <summary>${t('Vorverarbeitung')} <span id="pre-status" class="disclosure-status"></span></summary>
            <div id="pre-toggle"></div>
            <div id="pre-controls"></div>
          </details>
          ${tool.id === 'fadengrafik' ? '<section class="inspector-section" id="thread-layout"></section>' : ''}
          <section class="inspector-section">
            <div class="section-heading">
              <h2>${t('Stilregler')}</h2>
              <button type="button" id="compare-styles">${t('Stile vergleichen')}</button>
            </div>
            <div id="style-controls"></div>
            <details class="photo-disclosure style-details" id="style-details">
              <summary>${t('Feineinstellungen')}</summary>
              <p id="style-info"></p>
              <div id="fine-controls"></div>
            </details>
          </section>
          <details class="inspector-section photo-disclosure" id="color-output">
            <summary>${t('Farbauszüge & Versatz').replace('&', '&amp;')} <span id="color-output-status" class="disclosure-status"></span></summary>
            <div id="color-output-controls"></div>
          </details>
          <details class="inspector-section photo-disclosure" id="photo-placement">
            <summary>${t('Bildausschnitt')}</summary>
            <label class="field">${t('Einpassen')}
              <select id="photo-fit">
                <option value="cover">${t('Zeichenfläche füllen')}</option>
                <option value="contain">${t('Ganzes Foto zeigen')}</option>
              </select>
            </label>
            <button type="button" id="match-photo">${t('Seitenformat ans Foto anpassen')}</button>
          </details>
        </div>`;
      $('open-image').addEventListener('click', openImage);
      $('style-info').textContent = t(tool.info);
      $('photo-preview').value = showSource ? 'source' : underlays.has(tool.id) ? 'overlay' : 'plot';
      $('photo-fit').value = photoFit;
      $('photo-fit').addEventListener('change', (event) => {
        photoFit = event.target.value;
        writeUrl();
        queueRender();
      });
      $('match-photo').addEventListener('click', matchPhoto);
      $('compare-styles').addEventListener('click', compareStyles);
      for (const details of host.querySelectorAll('.photo-disclosure')) {
        details.open = openPhotoSections.has(details.id);
        details.addEventListener('toggle', () => {
          if (!details.isConnected) return;
          if (details.open) openPhotoSections.add(details.id);
          else openPhotoSections.delete(details.id);
        });
      }
      const preControls = $('pre-controls');
      styleControls(VOR, preControls, () => {
        if (styleState[tool.id].pre !== false) queueRender(40);
        else if (showSource) paint();
      }, ({ presets, rows, reset }) => {
        preControls.replaceChildren(...rows.values(), presets, reset);
      });
      const updatePreStatus = () => { $('pre-status').textContent = t(styleState[tool.id].pre ? 'An' : 'Aus'); };
      const updateOutputStatus = () => {
        const enabled = styleState.farbversatz.enabled;
        $('color-output-status').textContent = t(enabled ? 'An' : 'Aus');
        if (tool.id === 'sieb') {
          for (const key of ['mode', 'black']) {
            const row = host.querySelector(`#style-controls [data-key="${key}"], #fine-controls [data-key="${key}"]`);
            if (row) row.hidden = enabled;
          }
        }
      };
      const outputControls = $('color-output-controls');
      styleControls(COLOR_OUTPUT, outputControls, () => {
        updateOutputStatus();
        queueRender(60);
      }, ({ presets, rows, reset }) => {
        if (tool.id === 'fadengrafik') {
          for (const key of rows.keys()) if (key === 'count' || key.startsWith('ink')) rows.delete(key);
        }
        outputControls.replaceChildren(...rows.values(), presets, reset);
      });
      const styleHost = $('style-controls');
      const primary = primaryPhotoParams[tool.id] || [];
      styleControls(tool, styleHost, () => {
        updatePreStatus();
        queueRender(40);
      }, ({ presets, rows, reset }) => {
        const preToggle = rows.get('pre');
        $('pre-toggle').replaceChildren(preToggle);
        rows.delete('pre');
        styleHost.replaceChildren(...primary.map((key) => rows.get(key)));
        if (tool.id === 'fadengrafik') rows.get('pins').hidden = threadArt.free;
        $('fine-controls').replaceChildren(...[...rows].filter(([key]) => !primary.includes(key)).map(([, row]) => row), presets, reset);
        updateOutputStatus();
      });
      if (tool.id === 'fadengrafik') threadArt.mount($('thread-layout'));
      updatePreStatus();
      updateOutputStatus();
      showPhotoControls();
    } else {
      host.innerHTML = `
        <section class="inspector-section">
          <h2>${t('Ausgabe')}</h2>
          <label class="field">${t('Stiftfarben')}
            <select id="inks">
              <option value="1">${t('1 Stift')}</option>
              <option value="2">${t('2 Stifte')}</option>
              <option value="3">${t('3 Stifte')}</option>
            </select>
          </label>
          <label class="field">${t('Papiervorschau')}
            <select id="vintage-paper">
              <option value="vintage">${t('Vintage')}</option>
              <option value="white">${t('Weiß')}</option>
            </select>
          </label>
          <p class="plot-note" id="poster-note" hidden>${t('Feine Schrift kann bei dieser Kombination zulaufen.')}</p>
        </section>
        <section class="inspector-section">
          <h2>${t('Quellvorlagen')}</h2>
          <ul id="poster-sources" class="sources"></ul>
        </section>`;
      $('inks').value = inkCount;
      $('inks').addEventListener('change', (event) => {
        inkCount = Number(event.target.value);
        writeUrl();
        queueRender();
      });
      $('vintage-paper').value = vintagePaper;
      $('vintage-paper').addEventListener('change', (event) => {
        vintagePaper = event.target.value;
        writeUrl();
        paint();
      });
      for (const [label, url] of tool.sources) {
        const item = document.createElement('li');
        const anchor = document.createElement('a');
        anchor.textContent = t(label);
        anchor.href = url;
        anchor.target = '_blank';
        anchor.rel = 'noopener noreferrer';
        item.append(anchor);
        $('poster-sources').append(item);
      }
    }
  }

  function showPhotoControls() {
    $('photo-controls').hidden = !photo;
    $('photo-preview').hidden = !photo;
    const fileName = $('file-name');
    fileName.textContent = photoError || photoName;
    fileName.title = fileName.textContent;
    fileName.hidden = !fileName.textContent;
    fileName.classList.toggle('file-error', Boolean(photoError));
  }

  function matchPhoto() {
    const ratio = photo.width / photo.height;
    const long = Math.max(page.width, page.height);
    pageState.format = 'frei';
    pageState.width = long * Math.min(1, ratio);
    pageState.height = long * Math.min(1, 1 / ratio);
    photoFit = 'contain';
    $('photo-fit').value = photoFit;
    changePage();
  }

  function openImage() {
    $('image-file').click();
  }

  function setPhoto(image, name) {
    photo = image;
    photoName = name;
    photoError = '';
    photoBase = undefined;
    if (modeId === 'foto') {
      showPhotoControls();
      queueRender();
    }
  }

  function onImageFile(file) {
    const request = ++photoRequest;
    loadImageFile(file, (image, name) => {
      if (photoRequest === request) setPhoto(image, name);
    }, () => {
      if (photoRequest !== request) return;
      photoError = t('„{name}“ konnte nicht als Bild geöffnet werden.', { name: file.name });
      if (modeId === 'foto') showPhotoControls();
    }, () => photoRequest === request);
  }

  function getPhotoBase() {
    const key = [page.width, page.height, page.margin, photoFit].join('/');
    if (photoBase?.key !== key) {
      const clip = photoClip(photo, page, photoFit);
      photoBase = { key, clip, raw: new PlotImage(photo, clip) };
    }
    return photoBase;
  }

  function getProcessedPhoto(base) {
    const options = styleState.vor;
    const preKey = JSON.stringify(options);
    if (base.preKey !== preKey) {
      base.pre = preprocessImage(base.raw, options);
      base.preKey = preKey;
    }
    return base.pre;
  }

  function applyPhotoLayerOrder(styleId, plot) {
    const order = photoLayerOrders.get(styleId);
    if (!order) return;
    const names = new Set([...order, ...plot.layers.keys()]);
    plot.layers = new Map([...names].filter((name) => plot.layers.has(name)).map((name) => [name, plot.layers.get(name)]));
  }

  function photoPlot(style, page, base, current) {
    const params = styleState[style.id];
    const thread = style.id === 'fadengrafik' ? threadArt.settings() : null;
    const output = colorOutputOptions(styleState.farbversatz, thread?.colors);
    const image = params.pre === false ? base.raw : getProcessedPhoto(base);
    const key = JSON.stringify([style.id, params, style.usesPenWidth?.(params) ? page.nib : null, thread, output]);
    if (current?.base === base && current.key === key && current.image === image) return current;
    const clip = thread?.nails ? photoClip(photo, page, 'cover') : base.clip;
    const settings = { ...params, ...thread, pen: page.nib };
    const plotPage = { ...page, clip };
    const plot = output ? generatePhotoColorOutput(style, image, plotPage, settings, output) : generatePhotoStyle(style, image, plotPage, settings);
    applyPhotoLayerOrder(style.id, plot);
    const filename = photoStyleFilename(style, photoName, params);
    return { key, plot, image, base, filename: output ? filename.replace(/\.svg$/, '-farbversatz.svg') : filename };
  }

  async function compareStyles() {
    const dialog = $('comparison');
    const grid = $('comparison-grid');
    const size = page;
    const base = getPhotoBase();
    const cards = STILE.map((style) => {
      const card = document.createElement('button');
      card.type = 'button';
      const canvas = document.createElement('canvas');
      const ratio = Math.min(290 / size.width, 290 / size.height);
      canvas.width = Math.round(size.width * ratio);
      canvas.height = Math.round(size.height * ratio);
      canvas.setAttribute('aria-hidden', 'true');
      const label = document.createElement('span');
      label.textContent = t(style.title);
      card.append(canvas, label);
      card.addEventListener('click', () => {
        dialog.close();
        location.hash = `foto/${style.id}`;
      });
      return { card, canvas, style, ratio };
    });
    grid.replaceChildren(...cards.map(({ card }) => card));
    dialog.showModal();
    for (const { canvas, style, ratio } of cards) {
      await new Promise((resolve) => setTimeout(resolve, 0));
      if (!dialog.open || !grid.contains(canvas)) return;
      const current = tool === style && !$('export').disabled && result?.plot;
      const plot = current || photoPlot(style, size, base).plot;
      plot.drawTo(canvas.getContext('2d'), ratio, size.nib, undefined, 0);
    }
  }

  function queueRender(delay = 0) {
    clearTimeout(timer);
    const id = ++renderId;
    $('export').disabled = true;
    timer = setTimeout(() => render(id), delay);
  }

  function setResult(next) {
    if (next === result) return;
    if (result?.url) URL.revokeObjectURL(result.url);
    if (next?.url) $('poster').src = next.url;
    else $('poster').removeAttribute('src');
    painted = undefined;
    result = next;
    showStats(result);
  }

  async function render(id) {
    if (modeId === 'foto' && !photo) {
      setResult(undefined);
      showEmpty(t('Foto auf das Blatt ziehen oder eine Datei auswählen.'), t('Foto öffnen …'), openImage);
      return;
    }
    try {
      const { width, height, margin, nib } = page;
      const geometry = [width, height, margin, tool.id];
      if (modeId === 'generativ') {
        const seed = seeds[tool.id];
        const params = tool.params ? styleState[tool.id] : null;
        const usesPenWidth = tool.usesPenWidth || studioSketches.get(tool.id)?.usesPenWidth;
        const key = JSON.stringify([...geometry, seed, params, tool.id === 'wellen-text' ? text : null, usesPenWidth ? nib : null]);
        if (result?.key !== key) {
          let plot;
          if (tool.render) {
            plot = tool.render(page, seed, params);
          } else {
            if (!studioP5) showEmpty(t('Zeichenwerkzeuge werden geladen …'));
            const instance = await getStudioP5();
            if (id !== renderId) return;
            plot = generateSketch(instance, tool.id, page, seed, text);
          }
          setResult({ key, plot, filename: tool.filename?.(params) ?? `${tool.id}-${seed}.svg` });
        }
      } else if (modeId === 'foto') {
        setResult(photoPlot(tool, page, getPhotoBase(), result));
      } else {
        const key = JSON.stringify([...geometry, nib, inkCount]);
        if (result?.key !== key) {
          const poster = svgForPlot(svgFiles[tool.file], width, height, nib, inkCount, margin);
          const url = URL.createObjectURL(new Blob([poster.svg], { type: 'image/svg+xml' }));
          setResult({ key, poster, url, filename: `${tool.file}-${width}x${height}-${nib}mm-${inkCount}-stift.svg` });
        }
        $('poster').alt = t(tool.alt);
        $('poster-note').hidden = nib <= 5.2 * result.poster.scale / 4.5;
      }
      paint();
      $('export').disabled = tool.id === 'fadengrafik' && !threadArt.canExport;
    } catch (error) {
      if (id !== renderId) return;
      console.error(error);
      setResult(undefined);
      showEmpty(error.message, t('Erneut versuchen'), () => queueRender());
    }
  }

  function showEmpty(message, action, callback) {
    threadArt.paint(false);
    $('canvas').hidden = true;
    $('poster').hidden = true;
    $('sheet').dataset.paper = 'white';
    const empty = $('empty');
    const p = document.createElement('p');
    p.textContent = message;
    empty.replaceChildren(p);
    if (action) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = action;
      button.addEventListener('click', callback);
      empty.append(button);
    }
    empty.hidden = false;
  }

  function paint() {
    if (!result) return;
    const canvas = $('canvas');
    $('empty').hidden = true;
    canvas.hidden = !result.plot;
    $('poster').hidden = !result.poster;
    $('sheet').dataset.paper = result.poster ? vintagePaper : 'white';
    const { plot, base } = result;
    threadArt.paint(tool.id === 'fadengrafik' && Boolean(base));
    $('photo-preview').hidden = modeId !== 'foto' || !photo || threadArt.editing;
    if (!plot) return;
    const source = base && showSource && !threadArt.editing ? getProcessedPhoto(base) : null;
    const underlay = base && !source && (threadArt.editing || underlays.has(tool.id)) ? result.image : null;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pixelsPerMm = Math.min(scale * dpr, 2048 / Math.max(plot.w, plot.h));
    const nib = page.nib;
    if (painted?.plot === plot && painted.source === source && painted.underlay === underlay && painted.pixelsPerMm === pixelsPerMm && painted.nib === nib) return;
    painted = { plot, source, underlay, pixelsPerMm, nib };
    const width = Math.max(1, Math.round(plot.w * pixelsPerMm));
    const height = Math.max(1, Math.round(plot.h * pixelsPerMm));
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    canvas.setAttribute('aria-label', t('Plotter-Vorschau · {title}', { title: t(tool.title) }));
    const ctx = canvas.getContext('2d');
    const drawImage = (image) => {
      const { x0, y0, x1, y1 } = base.clip;
      ctx.drawImage(image.toCanvas(), x0 * pixelsPerMm, y0 * pixelsPerMm, (x1 - x0) * pixelsPerMm, (y1 - y0) * pixelsPerMm);
    };
    if (source) {
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      drawImage(source);
      canvas.setAttribute('aria-label', t('Vorschau der Foto-Vorverarbeitung'));
    } else {
      plot.drawTo(ctx, pixelsPerMm, nib, () => {
        if (!underlay) return;
        ctx.globalAlpha = 0.35;
        drawImage(underlay);
        ctx.globalAlpha = 1;
      }, 0);
    }
  }

  function rulerTrack(length, axis) {
    const track = document.createElement('div');
    track.className = 'ruler-track';
    const interval = scale < 1 ? 10 : 5;
    const major = scale < 0.85 ? 100 : scale < 3 ? 50 : 20;
    for (let mm = 0; mm <= length; mm += interval) {
      const tick = document.createElement('i');
      tick.className = 'tick';
      tick.style[axis] = `${mm * scale}px`;
      if (mm % major === 0) {
        const label = document.createElement('span');
        label.textContent = mm;
        tick.classList.add('major');
        tick.append(label);
      }
      track.append(tick);
    }
    return track;
  }

  function alignRulers() {
    const sheet = $('sheet').getBoundingClientRect();
    const x = $('ruler-x');
    const y = $('ruler-y');
    x.firstElementChild.style.transform = `translateX(${sheet.left - x.getBoundingClientRect().left}px)`;
    y.firstElementChild.style.transform = `translateY(${sheet.top - y.getBoundingClientRect().top}px)`;
  }

  function resizeSheet() {
    const stage = $('stage');
    const bed = getComputedStyle(stage.firstElementChild);
    const padding = 2 * parseFloat(bed.paddingLeft);
    const fit = Math.max(0.1, Math.min((stage.clientWidth - padding) / page.width, (stage.clientHeight - padding) / page.height));
    const zoom = $('zoom').value;
    const nextScale = zoom === 'fit' ? fit : Number(zoom) * 96 / 25.4;
    if (rulerWidth !== page.width || rulerHeight !== page.height || nextScale !== scale) {
      scale = nextScale;
      rulerWidth = page.width;
      rulerHeight = page.height;
      $('sheet').style.width = `${page.width * scale}px`;
      $('sheet').style.height = `${page.height * scale}px`;
      $('ruler-x').replaceChildren(rulerTrack(page.width, 'left'));
      $('ruler-y').replaceChildren(rulerTrack(page.height, 'top'));
    }
    $('sheet').style.setProperty('--margin', `${page.margin * scale}px`);
    alignRulers();
  }

  function showStats(current) {
    $('metrics').hidden = !current;
    const orderSection = $('photo-layer-order');
    if (!current) {
      if (orderSection) orderSection.hidden = true;
      return;
    }
    const stats = current.plot?.stats();
    const colors = stats?.layers ?? current.poster.colors.map((color, index) => ({ color, name: `Stift ${index + 1}` }));
    const entries = [
      [t('Pfade und Formen'), number.format(stats?.paths ?? current.poster.paths)],
      [t('Stiftfarben'), number.format(colors.length)],
    ];
    if (stats) entries.push([t('Zeichenlänge'), `${number.format(stats.length / 1000)} m`]);
    $('plot-stats').replaceChildren(...entries.flatMap(([label, value]) => {
      const term = document.createElement('dt');
      term.textContent = label;
      const definition = document.createElement('dd');
      definition.textContent = value;
      return [term, definition];
    }));
    const showOrder = Boolean(orderSection && current.base && colors.length > 1);
    if (orderSection) orderSection.hidden = !showOrder;
    const colorList = $('plot-colors');
    colorList.hidden = showOrder;
    const list = showOrder ? orderSection.querySelector('ol') : colorList;
    list.replaceChildren(...colors.map(({ name, color, length, paths }, index) => {
      const item = document.createElement('li');
      const row = showOrder ? document.createElement('div') : item;
      const swatch = icon('', 'ink-swatch');
      swatch.style.backgroundColor = color;
      const shown = t(name);
      const label = showOrder ? shown.charAt(0).toUpperCase() + shown.slice(1) : shown;
      row.append(swatch, document.createTextNode(label));
      if (length !== undefined) {
        const distance = document.createElement('span');
        distance.className = 'ink-length';
        distance.textContent = `${number.format(length / 1000)} m`;
        item.title = t('{n} Pfade', { n: number.format(paths) });
        row.append(distance);
      }
      if (showOrder) {
        row.className = 'layer-order-row';
        for (const [step, arrow, direction] of [[-1, '↑', '{label} nach oben'], [1, '↓', '{label} nach unten']]) {
          const button = document.createElement('button');
          button.type = 'button';
          button.textContent = arrow;
          button.title = t(direction, { label });
          button.setAttribute('aria-label', button.title);
          const target = index + step;
          button.disabled = target < 0 || target >= colors.length;
          button.addEventListener('click', () => movePhotoLayer(name, colors[target].name, target, step, list));
          row.append(button);
        }
        item.append(row);
      }
      return item;
    }));
  }

  function movePhotoLayer(name, neighbor, target, step, list) {
    const { plot } = result;
    const order = [...new Set([...(photoLayerOrders.get(tool.id) ?? []), ...plot.layers.keys()])];
    const from = order.indexOf(name);
    const to = order.indexOf(neighbor);
    [order[from], order[to]] = [order[to], order[from]];
    photoLayerOrders.set(tool.id, order);
    applyPhotoLayerOrder(tool.id, plot);
    writeUrl();
    showStats(result);
    if (showSource) {
      showSource = false;
      $('photo-preview').value = underlays.has(tool.id) ? 'overlay' : 'plot';
    }
    painted = undefined;
    paint();
    const buttons = [...list.children[target].querySelectorAll('button')];
    const button = buttons[step === -1 ? 0 : 1];
    (button.disabled ? buttons.find((control) => !control.disabled) : button).focus();
  }

  const exportSVG = setupStudioExport(() => {
    if (!result || $('export').disabled) return null;
    return { filename: result.filename, svg: result.plot ? result.plot.toSVG(page.nib) : result.poster.svg };
  });

  const threadArt = createStringArtControls(query, {
    page: () => page,
    area: () => photoStringPinArea(photoClip(photo, page, 'cover'), page.nib),
    circle: () => photoStringCircle(getPhotoBase().clip, page.nib, styleState.fadengrafik.pins).pins,
    redraw: paint,
    change: () => {
      const circleCount = $('style-controls')?.querySelector('[data-key="pins"]');
      if (circleCount) circleCount.hidden = threadArt.free;
      writeUrl();
      queueRender(40);
    },
  });

  for (const [id, [width, height, label]] of Object.entries(PAPER)) {
    $('format').add(new Option(`${t(label)} · ${width} × ${height} mm`, id));
  }
  $('format').add(new Option(t('Freie Größe'), 'frei'));
  for (const [id, label] of STIFTE) $('pen').add(new Option(t(label), id));
  $('language').value = I18N.lang;
  $('language').addEventListener('change', (event) => I18N.setLanguage(event.target.value));
  document.querySelector('.page-settings').addEventListener('submit', (event) => event.preventDefault());
  document.querySelector('.page-settings').addEventListener('change', (event) => {
    const { id, value } = event.target;
    if (!Object.hasOwn(pageState, id)) return;
    if (id === 'orientation' && tool.orientation) posterOrientations.set(tool.id, value);
    else pageState[id] = value;
    changePage();
  });
  $('image-file').addEventListener('change', (event) => {
    if (event.target.files[0]) onImageFile(event.target.files[0]);
    event.target.value = '';
  });
  document.addEventListener('dragover', (event) => {
    if (!event.dataTransfer.types.includes('Files')) return;
    event.preventDefault();
    $('stage').classList.add('dragging');
  });
  document.addEventListener('dragleave', (event) => {
    if (!event.relatedTarget) $('stage').classList.remove('dragging');
  });
  document.addEventListener('drop', (event) => {
    if (!event.dataTransfer.types.includes('Files')) return;
    event.preventDefault();
    $('stage').classList.remove('dragging');
    const file = [...event.dataTransfer.files].find((item) => item.type.startsWith('image/'));
    if (!file) return;
    if (modeId !== 'foto') location.hash = `foto/${lastTool.foto}`;
    onImageFile(file);
  });
  $('export').addEventListener('click', exportSVG);
  $('stage').addEventListener('scroll', alignRulers);
  $('show-guides').addEventListener('change', (event) => {
    $('margin-guides').hidden = !event.target.checked;
  });
  $('photo-preview').addEventListener('change', (event) => {
    const { value } = event.target;
    showSource = value === 'source';
    if (value === 'overlay') underlays.add(tool.id);
    else if (!showSource) underlays.delete(tool.id);
    paint();
  });
  $('zoom').addEventListener('change', () => {
    resizeSheet();
    paint();
  });
  window.addEventListener('hashchange', navigate);
  window.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.target.matches?.('input,textarea,select,button,[contenteditable]')) return;
    if (event.key === 's') exportSVG();
    if (modeId !== 'generativ') return;
    if (event.key === 'r' && tool.usesSeed !== false) reroll();
    if (event.key === 't' && tool.id === 'wellen-text') $('relief-text').focus();
  });
  navigate();
  new ResizeObserver(() => {
    resizeSheet();
    paint();
  }).observe($('stage'));
  loadStoredImage((image, name) => {
    if (!photoRequest) setPhoto(image, name);
  });
}
