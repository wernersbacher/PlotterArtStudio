function pcbPosterLayout({ width, height, margin, nib }) {
  const inset = margin + nib / 2 + 0.01;
  const availableWidth = width - 2 * inset;
  const availableHeight = height - 2 * inset;
  const sheetWidth = Math.min(availableWidth, availableHeight * 2);
  const sheetHeight = Math.min(availableHeight, availableWidth * 2.35);
  const left = (width - sheetWidth) / 2;
  const top = (height - sheetHeight) / 2;
  const right = left + sheetWidth;
  const bottom = top + sheetHeight;
  const unit = Math.min(sheetWidth / 165, sheetHeight / 220, 1.65);
  const header = top + 28 * unit;
  const footer = bottom - 25 * unit;
  return {
    left, top, right, header, footer, unit,
    figure: { left: left + 6 * unit, top: header + 9 * unit,
      right: right - 16 * unit, bottom: footer - 17 * unit },
  };
}

function pcbProjectBounds([left, top, right, bottom], project) {
  const [x0, y0] = project([left, top]);
  const [x1, y1] = project([right, bottom]);
  return { left: Math.min(x0, x1), top: Math.min(y0, y1), right: Math.max(x0, x1), bottom: Math.max(y0, y1) };
}

function pcbPosterArtBounds(design, sides, bodies, labels) {
  const bounds = [...design.boardBounds];
  const paths = [...bodies, ...labels.flatMap(({ paths }) => paths), ...design.drill, ...design.pads.through,
    ...sides.flatMap((side) => [...design.tracks[side], ...design.pads[side]])];
  for (const [x, y] of paths.flat()) {
    bounds[0] = Math.min(bounds[0], x);
    bounds[1] = Math.min(bounds[1], y);
    bounds[2] = Math.max(bounds[2], x);
    bounds[3] = Math.max(bounds[3], y);
  }
  return bounds;
}

const pcbMeasure = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 });

function drawPcbPoster(plot, layout, design, artBounds, copper, scale, project, nib) {
  const { left, top, right, header, footer, unit: u } = layout;
  const { heading, subtitle, features, credit, copperLayers, thickness, revision } = design.poster;
  const text = (value, x, y, height, alignment = 'center', vertical = false) => {
    if (height < Math.max(0.75, nib * 2.4)) return;
    const position = ([a, b]) => vertical ? [x + b, y - a] : [x + a, y + b];
    for (const path of pcbLettering(value, height, height * 0.88, position, alignment)) plot.polyline(path);
  };

  const side = { both: 'VORDER- UND RÜCKSEITE', front: 'VORDERSEITE', back: 'RÜCKSEITE' }[copper];
  text(heading, left, top + 8.5 * u, 11 * u, 'left');
  text(subtitle, left, top + 21 * u, 3.7 * u, 'left');
  text(side, right, top + 21 * u, 3.35 * u, 'right');
  plot.line(left, header, right, header);

  // Measure the substrate rather than connector overhang or silkscreen.
  const board = pcbProjectBounds(design.boardBounds, project);
  const art = pcbProjectBounds(artBounds, project);
  const dimY = art.bottom + 7 * u;
  const dimX = art.right + 7 * u;
  plot.line(board.left, dimY, board.right, dimY);
  plot.line(dimX, board.top, dimX, board.bottom);
  for (const x of [board.left, board.right]) {
    plot.line(x, art.bottom + 2.2 * u, x, dimY + 1.9 * u);
    plot.line(x - u, dimY + u, x + u, dimY - u);
  }
  for (const y of [board.top, board.bottom]) {
    plot.line(art.right + 2.2 * u, y, dimX + 1.9 * u, y);
    plot.line(dimX - u, y + u, dimX + u, y - u);
  }
  const boardWidth = pcbMeasure.format((board.right - board.left) / scale);
  const boardHeight = pcbMeasure.format((board.bottom - board.top) / scale);
  text(`${boardWidth} mm`, (board.left + board.right) / 2, dimY + 4.1 * u, 3.2 * u);
  text(`${boardHeight} mm`, dimX + 4.1 * u, (board.top + board.bottom) / 2, 3.2 * u, 'center', true);

  plot.line(left, footer, right, footer);
  text(`MASSSTAB ${pcbMeasure.format(scale)}:1`, left, footer + 5.7 * u, 3.1 * u, 'left');
  const rulerY = footer + 14.5 * u;
  const room = (right - left) * 0.43 / scale;
  const step = [20, 10, 5, 2, 1, 0.5].find((size) => size * 3 <= room) ?? 0.5;
  const divisions = Math.min(4, Math.floor(room / step));
  const end = left + divisions * step * scale;
  plot.line(left, rulerY, end, rulerY);
  const minor = step >= 5 && scale >= 2.6 * nib ? step : 1;
  for (let i = 0; i <= divisions * minor; i++) {
    const x = left + i / minor * step * scale;
    const major = i % minor === 0;
    plot.line(x, rulerY, x, rulerY - (major ? 3.4 : 1.6) * u);
  }
  text('0', left, rulerY + 4.1 * u, 2.8 * u, 'left');
  text(`${pcbMeasure.format(step * divisions)} mm`, end, rulerY + 4.1 * u, 2.8 * u, 'right');
  if (step * scale >= 12 * u) {
    for (let i = 1; i < divisions; i++) {
      text(pcbMeasure.format(i * step), left + i * step * scale, rulerY + 4.1 * u, 2.8 * u);
    }
  }

  text(`${copperLayers} KUPFERLAGEN / ${pcbMeasure.format(thickness)} mm DICKE`, right, footer + 5.7 * u, 3.1 * u, 'right');
  text(features, right, footer + 11.6 * u, 3.1 * u, 'right');
  text(`${credit} / REV. ${revision}`, right, footer + 19.1 * u, 2.8 * u, 'right');
}
