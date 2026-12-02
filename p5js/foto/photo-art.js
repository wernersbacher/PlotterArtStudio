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
