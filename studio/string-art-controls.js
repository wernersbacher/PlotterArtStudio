function createStringArtControls(query, { page, area, circle, redraw, change }) {
  const t = I18N.t;
  const $ = (id) => document.getElementById(id);
  const palette = $('thread-palette');
  const inkCount = $('thread-ink-count');
  const inkColors = $('thread-ink-colors');
  const actions = $('thread-pin-actions');
  const overlay = $('thread-pins');
  const edit = $('thread-edit');
  const add = $('thread-add');
  const remove = $('thread-remove');
  const defaults = ['#111111', '#bc303e', '#2259a3', '#cc9419', '#1b7157', '#784a9c'];
  const limit = 200;
  const key = (name) => `fadengrafik.${name}`;
  const savedColors = query.get(key('farben'))?.split(',') ?? [];
  const colors = defaults.map((color, i) => /^[\da-f]{6}$/i.test(savedColors[i]) ? `#${savedColors[i].toLowerCase()}` : color);
  let count = Math.min(colors.length, Math.max(1, Number.parseInt(query.get(key('stifte')), 10) || 1));
  let free = query.get(key('anordnung')) === 'frei';
  let pins = (query.get(key('naegel')) ?? '').split(';', limit).filter((entry) => /^\d{1,5},\d{1,5}$/.test(entry))
    .map((entry) => entry.split(',').map((v) => Math.min(1, Number(v) / 10000)));
  let selected = -1;
  let editing = false;
  let active = false;
  let ready = false;
  let drag;
  let host;

  for (let i = 1; i <= colors.length; i++) inkCount.add(new Option(String(i), i));
  inkCount.value = count;
  function showColors() {
    inkColors.replaceChildren(...colors.slice(0, count).map((value, i) => {
      const input = document.createElement('input');
      input.type = 'color';
      input.value = value;
      input.setAttribute('aria-label', t('Farbe für Stift {n}', { n: i + 1 }));
      input.addEventListener('change', () => {
        colors[i] = input.value;
        change();
      });
      return input;
    }));
  }
  inkCount.addEventListener('change', () => {
    count = Number(inkCount.value);
    showColors();
    change();
  });
  showColors();

  function updateControls() {
    actions.hidden = !(active && ready && free);
    edit.textContent = t(editing ? 'Bearbeitung beenden' : 'Nägel bearbeiten');
    edit.setAttribute('aria-pressed', editing);
    add.hidden = remove.hidden = !editing;
    add.disabled = Boolean(drag) || pins.length >= limit;
    remove.disabled = Boolean(drag) || selected < 0;
    if (!host) return;
    host.querySelector('.thread-free-info').hidden = !free;
    const status = host.querySelector('.thread-pin-count');
    const label = pins.length === 1 ? t('1 Nagel') : t('{n} Nägel', { n: pins.length });
    if (status.textContent !== label) status.textContent = label;
    const hint = host.querySelector('.thread-pin-hint');
    hint.hidden = !editing && pins.length >= 2;
    hint.textContent = t(editing ? 'Klicken setzt einen Nagel, Ziehen verschiebt ihn.' : 'Zum Zeichnen sind mindestens zwei Nägel nötig.');
    host.querySelector('.thread-copy-circle').hidden = pins.length > 0;
  }

  function setMarkerPosition(marker, [x, y]) {
    marker.style.left = `${x * 100}%`;
    marker.style.top = `${y * 100}%`;
  }

  function selectPin(index, focus = false) {
    selected = index;
    for (const [i, marker] of Array.from(overlay.children).entries()) {
      marker.tabIndex = i === (selected < 0 ? 0 : selected) ? 0 : -1;
      marker.setAttribute('aria-pressed', i === selected);
    }
    if (focus) overlay.children[index]?.focus({ preventScroll: true });
    updateControls();
  }

  function drawMarkers(focus = false) {
    overlay.replaceChildren(...pins.map((point, i) => {
      const marker = document.createElement('button');
      marker.type = 'button';
      marker.className = 'thread-pin';
      marker.dataset.pin = i;
      marker.setAttribute('aria-label', t('Nagel {n}', { n: i + 1 }));
      setMarkerPosition(marker, point);
      return marker;
    }));
    selectPin(selected, focus);
  }

  function cancelDrag() {
    if (!drag) return;
    if (drag.original) pins[drag.index] = drag.original;
    else pins.pop();
    const { pointer } = drag;
    drag = undefined;
    if (overlay.hasPointerCapture(pointer)) overlay.releasePointerCapture(pointer);
    if (selected >= pins.length) selected = -1;
    drawMarkers();
  }

  function setEditing(value) {
    cancelDrag();
    editing = value;
    if (!editing) selected = -1;
    updateControls();
    redraw();
  }

  function bounded(value) {
    return Math.round(Math.max(0, Math.min(1, value)) * 10000) / 10000;
  }

  function pointerPosition(event) {
    const rect = overlay.getBoundingClientRect();
    return [(event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height];
  }

  function committedPins() {
    if (!drag) return pins;
    if (!drag.original) return pins.slice(0, -1);
    return pins.map((pin, i) => i === drag.index ? drag.original : pin);
  }

  function removePin() {
    if (selected < 0) return;
    pins.splice(selected, 1);
    selected = Math.min(selected, pins.length - 1);
    drawMarkers(true);
    change();
  }

  overlay.addEventListener('pointerdown', (event) => {
    if (!editing || drag || event.button !== 0) return;
    const point = pointerPosition(event);
    const hit = event.target.closest('[data-pin]');
    const index = hit ? Number(hit.dataset.pin) : pins.length;
    if (!hit && pins.length >= limit) return;
    event.preventDefault();
    drag = { index, pointer: event.pointerId, original: pins[index], start: point };
    overlay.setPointerCapture(event.pointerId);
    if (!hit) pins.push(point.map(bounded));
    selected = index;
    drawMarkers(true);
  });
  function movePin(event) {
    const point = pointerPosition(event);
    const origin = drag.original ?? drag.start;
    pins[drag.index] = point.map((v, i) => bounded(origin[i] + v - drag.start[i]));
    setMarkerPosition(overlay.children[drag.index], pins[drag.index]);
  }
  overlay.addEventListener('pointermove', (event) => {
    if (drag?.pointer === event.pointerId) movePin(event);
  });
  overlay.addEventListener('pointerup', (event) => {
    if (drag?.pointer !== event.pointerId) return;
    movePin(event);
    const { original, index } = drag;
    drag = undefined;
    updateControls();
    if (!original || pins[index].some((v, i) => v !== original[i])) change();
  });
  for (const event of ['pointercancel', 'lostpointercapture']) {
    overlay.addEventListener(event, (e) => { if (drag?.pointer === e.pointerId) cancelDrag(); });
  }
  overlay.addEventListener('click', (event) => {
    const marker = event.target.closest('[data-pin]');
    if (marker) selectPin(Number(marker.dataset.pin));
  });
  overlay.addEventListener('keydown', (event) => {
    const marker = event.target.closest('[data-pin]');
    if (!marker || drag) return;
    const index = Number(marker.dataset.pin);
    const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (Object.hasOwn(directions, event.key)) {
      event.preventDefault();
      selectPin(index);
      pins[index] = pins[index].map((v, i) => bounded(v + directions[event.key][i] * (event.shiftKey ? 0.02 : 0.005)));
      setMarkerPosition(marker, pins[index]);
      change();
    } else if (event.key === 'PageUp' || event.key === 'PageDown') {
      event.preventDefault();
      selectPin((index + (event.key === 'PageUp' ? -1 : 1) + pins.length) % pins.length, true);
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      selected = index;
      removePin();
    } else if (event.key === 'Escape') {
      setEditing(false);
      edit.focus();
    }
  });

  edit.addEventListener('click', () => setEditing(!editing));
  remove.addEventListener('click', removePin);
  add.addEventListener('click', () => {
    const row = Math.floor(pins.length / 15);
    pins.push([bounded(0.5 + (pins.length % 15) * 0.018), bounded(0.5 + row * 0.018)]);
    selected = pins.length - 1;
    drawMarkers(true);
    change();
  });

  return {
    get free() { return free; },
    get editing() { return editing; },
    get canExport() { return !free || committedPins().length >= 2; },
    settings: () => ({ nails: free ? committedPins() : null, colors: colors.slice(0, count) }),
    writeUrl(params) {
      if (free) params.set(key('anordnung'), 'frei');
      if (count !== 1) params.set(key('stifte'), count);
      if (colors.some((color, i) => color !== defaults[i])) params.set(key('farben'), colors.map((color) => color.slice(1)).join(','));
      const nails = committedPins();
      if (nails.length) params.set(key('naegel'), nails.map((pin) => pin.map((v) => Math.round(v * 10000)).join(',')).join(';'));
    },
    activate(value) {
      active = value;
      palette.hidden = !active;
      ready = false;
      if (!active) {
        cancelDrag();
        editing = false;
        selected = -1;
        host = undefined;
      }
      this.paint(false);
    },
    mount(target) {
      host = target;
      host.innerHTML = `
        <label class="field">${t('Nagelanordnung')}
          <select><option value="kreis">${t('Kreis')}</option><option value="frei">${t('Frei auf dem Blatt')}</option></select>
        </label>
        <div class="thread-free-info" hidden>
          <p class="thread-pin-count" role="status"></p>
          <p class="thread-pin-hint"></p>
          <button type="button" class="thread-copy-circle">${t('Kreis übernehmen')}</button>
        </div>`;
      const layout = host.querySelector('select');
      layout.value = free ? 'frei' : 'kreis';
      layout.addEventListener('change', () => {
        free = layout.value === 'frei';
        setEditing(free);
        change();
      });
      host.querySelector('.thread-copy-circle').addEventListener('click', () => {
        const { x0, y0, x1, y1 } = area();
        pins = circle().map(([x, y]) => [bounded((x - x0) / (x1 - x0)), bounded((y - y0) / (y1 - y0))]);
        setEditing(true);
        drawMarkers();
        change();
      });
      updateControls();
    },
    paint(visible) {
      ready = visible;
      updateControls();
      const wasHidden = overlay.hidden;
      overlay.hidden = !(active && ready && free && editing);
      if (overlay.hidden) return;
      const { width, height } = page();
      const { x0, y0, x1, y1 } = area();
      overlay.style.inset = `${y0 / height * 100}% ${(width - x1) / width * 100}% ${(height - y1) / height * 100}% ${x0 / width * 100}%`;
      if (wasHidden || overlay.children.length !== pins.length) drawMarkers();
    },
  };
}
