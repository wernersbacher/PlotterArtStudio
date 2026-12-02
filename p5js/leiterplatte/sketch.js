const PCB_COLORS = { front: '#16645c', back: '#a15c32', outline: '#283548' };

const PCB_TOOL = {
  id: 'leiterplatte',
  title: 'Leiterplatte (PCB)',
  icon: '⊞',
  info: 'Offene KiCad-Layouts mit Original-Leiterbahnen, Bauteilkonturen und Anschlüssen als Plotterzeichnung.',
  settingsTitle: 'Platinenansicht',
  usesSeed: false,
  usesPenWidth: true,
  params: [
    { key: 'board', type: 'select', label: 'Platine', value: PCB_BOARDS[0].id,
      options: PCB_BOARDS.map(({ id, title }) => [id, title]) },
    { key: 'copper', type: 'select', label: 'Kupferlagen', value: 'both',
      options: [['both', 'Vorder- und Rückseite'], ['front', 'Vorderseite'], ['back', 'Rückseite']] },
    { key: 'drawing', type: 'select', label: 'Darstellung', value: 'clean',
      options: [['clean', 'Aufgeräumt'], ['full', 'Alle Details']] },
    { key: 'components', type: 'check', label: 'Bauteilkonturen und Beschriftung', value: true },
    { key: 'poster', type: 'check', label: 'Poster mit Bemaßung', value: false },
    { key: 'frontColor', type: 'color', label: 'Kupfer vorn', value: PCB_COLORS.front,
      showIf: ({ copper }) => copper !== 'back' },
    { key: 'backColor', type: 'color', label: 'Kupfer hinten', value: PCB_COLORS.back,
      showIf: ({ copper }) => copper !== 'front' },
    { key: 'outlineColor', type: 'color', label: 'Kontur und Kontakte', value: PCB_COLORS.outline },
    { key: 'posterColor', type: 'color', label: 'Posterschrift und Maßlinien', value: PCB_COLORS.outline,
      showIf: ({ poster }) => poster },
  ],
  source: ({ board }) => {
    const { source, spdx } = PCB_BOARDS.find(({ id }) => id === board);
    return { href: source, label: `KiCad-Original · ${spdx}` };
  },
  filename: ({ board, copper, drawing, poster }) =>
    `leiterplatte-${board}-${copper}${drawing === 'clean' ? '-plotter' : ''}${poster ? '-poster' : ''}.svg`,
  render: renderPcbBoard,
};

function renderPcbBoard(page, _seed, {
  board, copper, components, drawing, poster,
  frontColor = PCB_COLORS.front, backColor = PCB_COLORS.back,
  outlineColor = PCB_COLORS.outline, posterColor = outlineColor,
}) {
  const design = PCB_BOARDS.find(({ id }) => id === board);
  const { width, height, margin, nib } = page;
  const clean = drawing === 'clean';
  const sides = copper === 'both' ? ['front', 'back'] : [copper];
  const bodyPaths = components ? sides.flatMap((side) => (clean ? design.silhouettes : design.parts)[side]) : [];
  const boardLabels = components ? design.labels[copper === 'back' ? 'back' : 'front'] : [];
  const bounds = poster ? pcbPosterArtBounds(design, sides, bodyPaths, boardLabels) : design.bounds;
  const [left, top, right, bottom] = bounds;
  const artWidth = right - left;
  const artHeight = bottom - top;
  const layout = poster ? pcbPosterLayout(page) : null;
  const figure = layout?.figure;
  const availableWidth = figure ? figure.right - figure.left : width - 2 * margin - nib - 0.02;
  const availableHeight = figure ? figure.bottom - figure.top : height - 2 * margin - nib - 0.02;
  const normal = Math.min(availableWidth / artWidth, availableHeight / artHeight);
  const quarterTurn = Math.min(availableWidth / artHeight, availableHeight / artWidth);
  const rotate = quarterTurn > normal * 1.12;
  const scale = rotate ? quarterTurn : normal;
  const centerX = (left + right) / 2;
  const centerY = (top + bottom) / 2;
  const pageX = figure ? (figure.left + figure.right) / 2 : width / 2;
  const pageY = figure ? (figure.top + figure.bottom) / 2 : height / 2;
  const project = ([x, y]) => rotate
    ? [pageX - (y - centerY) * scale, pageY + (x - centerX) * scale]
    : [pageX + (x - centerX) * scale, pageY + (y - centerY) * scale];
  const projectPaths = (paths) => paths.map((path) => path.map(project));
  const metadata = `${design.title}\nKiCad: ${design.source}\n\n${design.notice}`;
  const plot = new Plot(width, height, margin, metadata);
  const inkLayers = new Map();
  const selectInk = (name, color) => {
    const layer = inkLayers.get(color) ?? name;
    plot.layer(layer, color);
    if (layer !== name) plot.current.name += ` + ${name}`;
    inkLayers.set(color, layer);
  };
  const contacts = projectPaths(design.pads.through);
  const viaPaths = Object.fromEntries(['through', ...sides].map((side) => [side, design.vias[side].map(([x, y, diameter]) => {
    const [px, py] = project([x, y]);
    return arcPoints(px, py, diameter * scale / 2, 0, Math.PI * 2);
  })]));
  const viaRings = Object.values(viaPaths).flat();
  const copperPaths = [];
  for (const side of sides) {
    const front = side === 'front';
    const pads = projectPaths(design.pads[side]);
    const traces = projectPaths(design.tracks[side]);
    const masks = clean ? [...pads, ...contacts, ...viaPaths.through, ...viaPaths[side]].map(pcbMask) : [];
    const paths = [...(clean ? pcbCutPaths(traces, masks) : traces), ...pads];
    selectInk(front ? 'Kupfer-vorn' : 'Kupfer-hinten', front ? frontColor : backColor);
    for (const path of paths) plot.polyline(path);
    copperPaths.push(...paths);
  }

  const outline = [...projectPaths(design.edge), ...contacts, ...projectPaths(design.drill)];
  if (components) {
    const bodies = projectPaths(bodyPaths);
    const labels = boardLabels
      .filter(({ height, paths }) => paths.length && height * scale >= Math.max(0.9, 3 * nib))
      .map(({ paths }) => projectPaths(paths));
    if (clean) {
      const clearance = nib * 1.5;
      const masks = pcbStrokeMasks([...copperPaths, ...outline, ...viaRings], clearance);
      const cleanBodies = pcbCutPaths(bodies, masks, Math.max(1.6, nib * 2));
      masks.push(...pcbStrokeMasks(cleanBodies, clearance));
      outline.push(...cleanBodies, ...pcbClearLabels(labels, masks, nib));
    } else {
      outline.push(...bodies, ...labels.flat());
    }
  }
  const separatePosterInk = poster && posterColor !== outlineColor;
  selectInk(poster && !separatePosterInk ? 'Kontur-und-Poster' : 'Kontur-und-Kontakte', outlineColor);
  for (const path of [...outline, ...viaRings]) plot.polyline(path);
  if (layout) {
    if (separatePosterInk) selectInk('Poster', posterColor);
    drawPcbPoster(plot, layout, design, bounds, copper, scale, project, nib);
  }
  return plot;
}
