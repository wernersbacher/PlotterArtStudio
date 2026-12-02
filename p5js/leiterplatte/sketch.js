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
    { key: 'components', type: 'check', label: 'Bauteilkonturen und Beschriftung', value: true },
  ],
  source: ({ board }) => {
    const { source, spdx } = PCB_BOARDS.find(({ id }) => id === board);
    return { href: source, label: `KiCad-Original · ${spdx}` };
  },
  filename: ({ board, copper }) => `leiterplatte-${board}-${copper}.svg`,
  render: renderPcbBoard,
};

function renderPcbBoard(page, _seed, { board, copper, components }) {
  const design = PCB_BOARDS.find(({ id }) => id === board);
  const { width, height, margin, nib } = page;
  const layers = [];
  const sides = copper === 'both' ? ['front', 'back'] : [copper];
  for (const side of sides) {
    const front = side === 'front';
    layers.push({
      name: front ? 'Kupfer-vorn' : 'Kupfer-hinten',
      color: front ? '#16645c' : '#a15c32',
      paths: [...design.tracks[side], ...design.pads[side]],
    });
  }
  const outline = {
    name: 'Kontur-und-Kontakte', color: '#283548',
    paths: [...design.edge, ...design.pads.through, ...design.drill],
  };
  if (components) outline.paths.push(...sides.flatMap((side) => design.parts[side]));
  layers.push(outline);

  const [left, top, right, bottom] = design.bounds;
  const artWidth = right - left;
  const artHeight = bottom - top;
  const availableWidth = width - 2 * margin - nib - 0.02;
  const availableHeight = height - 2 * margin - nib - 0.02;
  const normal = Math.min(availableWidth / artWidth, availableHeight / artHeight);
  const quarterTurn = Math.min(availableWidth / artHeight, availableHeight / artWidth);
  const rotate = quarterTurn > normal * 1.12;
  const scale = rotate ? quarterTurn : normal;
  const centerX = (left + right) / 2;
  const centerY = (top + bottom) / 2;
  const project = ([x, y]) => rotate
    ? [width / 2 - (y - centerY) * scale, height / 2 + (x - centerX) * scale]
    : [width / 2 + (x - centerX) * scale, height / 2 + (y - centerY) * scale];

  if (components) {
    for (const { height, paths } of design.labels[copper === 'back' ? 'back' : 'front']) {
      if (height * scale >= Math.max(0.9, 3 * nib)) outline.paths.push(...paths);
    }
  }
  const metadata = `${design.title}\nKiCad: ${design.source}\n\n${design.notice}`;
  const plot = new Plot(width, height, margin, metadata);
  for (const { name, color, paths } of layers) {
    plot.layer(name, color);
    for (const path of paths) plot.polyline(path.map(project));
  }
  const viaPoints = [...design.vias.through, ...sides.flatMap((side) => design.vias[side])];
  for (const [x, y, diameter] of viaPoints) {
    const [px, py] = project([x, y]);
    plot.circle(px, py, diameter * scale / 2);
  }
  return plot;
}
