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

const COLOR_OUTPUT = {
  id: 'farbversatz',
  params: [
    { key: 'enabled', label: 'Farbauszüge und Versatz verwenden', type: 'check', value: false },
    { key: 'mode', label: 'Aufteilung', type: 'select', value: 'auszuege', options: [['auszuege', 'Farben aus dem Foto'], ['ton', 'Gleiche Tonwerte je Stift']], showIf: ({ enabled }) => enabled },
    { key: 'offset', label: 'Versatz je Ebene', type: 'range', min: 0, max: 8, step: 0.1, value: 1.2, unit: 'mm', showIf: ({ enabled }) => enabled },
    { key: 'angle', label: 'Richtung des Versatzes', type: 'range', min: 0, max: 360, step: 1, value: 0, unit: '°', showIf: ({ enabled }) => enabled },
    { key: 'count', label: 'Stiftfarben', type: 'select', value: 3, options: [2, 3, 4, 5, 6].map((n) => [n, String(n)]), showIf: ({ enabled }) => enabled },
    ...['#0098d8', '#d6246e', '#d4a410', '#111111', '#d34b29', '#365eb5'].map((value, i) => ({
      key: `ink${i + 1}`, label: `Farbe für Auszug ${i + 1}`, type: 'color', value,
      showIf: ({ enabled, count }) => enabled && i < count,
    })),
  ],
};

function photoClip(foto, { width, height, margin }, fit) {
  const clip = { x0: margin, y0: margin, x1: width - margin, y1: height - margin };
  if (fit !== 'contain') return clip;
  const aspect = foto.width / foto.height;
  const w = Math.min(clip.x1 - clip.x0, (clip.y1 - clip.y0) * aspect);
  const h = w / aspect;
  return { x0: (width - w) / 2, y0: (height - h) / 2, x1: (width + w) / 2, y1: (height + h) / 2 };
}

function generatePhotoStyle(style, image, { width, height, margin, clip }, params) {
  const plot = new Plot(width, height, margin);
  plot.clip = { ...clip };
  style.generate(plot, image, params, makeRng(params.seed ?? 1));
  return plot;
}

function colorOutputOptions(params, threadColors) {
  if (!params.enabled) return null;
  const { mode, offset, angle, count } = params;
  const colors = threadColors ?? Array.from({ length: count }, (_, i) => params[`ink${i + 1}`]);
  return { mode, offset, angle, colors };
}

const photoColorPlanes = new WeakMap();

function separatePhotoColors(image, colors) {
  const key = colors.join(',');
  const cached = photoColorPlanes.get(image);
  if (cached?.key === key) return cached;
  const { x0, y0, x1, y1 } = image.rect;
  const resolution = Math.min(3, 600 / Math.max(x1 - x0, y1 - y0));
  const w = Math.max(2, Math.round((x1 - x0) * resolution));
  const h = Math.max(2, Math.round((y1 - y0) * resolution));
  const planes = colors.map(() => new Float32Array(w * h));
  const present = colors.map(() => false);
  const separate = createPhotoInkSeparator(colors);
  const amounts = new Float32Array(colors.length);
  const rgb = [0, 0, 0];
  for (let i = 0; i < w * h; i++) {
    image.rgb(x0 + (i % w + 0.5) / resolution, y0 + (Math.floor(i / w) + 0.5) / resolution, rgb);
    separate(1 - rgb[0], 1 - rgb[1], 1 - rgb[2], amounts);
    for (let ink = 0; ink < colors.length; ink++) {
      planes[ink][i] = 1 - amounts[ink];
      if (amounts[ink] >= 0.02) present[ink] = true;
    }
  }
  const result = { key, resolution, planes, present };
  photoColorPlanes.set(image, result);
  return result;
}

function generatePhotoColorOutput(style, image, page, params, options) {
  const { colors, mode, offset, angle } = options;
  const plot = new Plot(page.width, page.height, page.margin);
  const rad = angle * Math.PI / 180;
  const stepX = Math.cos(rad) * offset;
  const stepY = Math.sin(rad) * offset;
  const mono = { ...params };
  if (style.id === 'sieb') mono.mode = 'k';
  if (style.id === 'fadengrafik') mono.colors = ['#111111'];

  function addLayer(source, i) {
    const position = i - (colors.length - 1) / 2;
    const dx = stepX * position;
    const dy = stepY * position;
    plot.layer(`Stift ${i + 1}`, colors[i]);
    for (const { paths } of source.layers.values()) {
      for (const path of paths) plot.polyline(path.map(([x, y]) => [x + dx, y + dy]));
    }
  }

  if (mode === 'ton' || colors.length === 1) {
    const source = generatePhotoStyle(style, image, page, mono);
    colors.forEach((_, i) => addLayer(source, i));
    return plot;
  }

  const { resolution, planes, present } = separatePhotoColors(image, colors);
  const sample = new PlotImage(null, image.rect, resolution);
  sample.px = new Float32Array(sample.w * sample.h * 3);
  for (let ink = 0; ink < colors.length; ink++) {
    if (!present[ink]) continue;
    for (let i = 0, j = 0; i < planes[ink].length; i++, j += 3) {
      sample.px[j] = sample.px[j + 1] = sample.px[j + 2] = planes[ink][i];
    }
    addLayer(generatePhotoStyle(style, sample, page, mono), ink);
  }
  return plot;
}

function photoStyleFilename(style, name, params) {
  const basename = name.replace(/\.[^.]*$/, '') || 'foto';
  const id = style.exportId?.(params) ?? style.id;
  const seed = params.seed === undefined ? '' : `-${params.seed}`;
  return `${basename}-${id}${seed}.svg`;
}
