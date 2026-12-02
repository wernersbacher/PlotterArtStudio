const posters = [
  {
    file: 'monza', title: 'Monza', kind: 'Rennstrecke',
    caption: 'Autodromo Nazionale Monza',
    alt: 'Grand-Prix-Strecke mit acht benannten Kurven und Streckenlayout von 1922',
    sources: [
      ['Grand-Prix-Layout · Firkin', 'https://commons.wikimedia.org/wiki/File:F1_circuits_2014-2018_-_Autodromo_Nazionale_Monza_(version_2).svg'],
      ['Layout von 1922 · Ggg', 'https://commons.wikimedia.org/wiki/File:Autodromo_monza_1922.svg'],
      ['Kurvennamen · Autodromo Nazionale Monza', 'https://www.monzanet.it/tracciato-pista-monza/'],
    ],
  },
  {
    file: 'obscura', title: 'Obscura', kind: 'Historische Optik',
    caption: 'Camera obscura · Encyclopédie, 1763',
    alt: 'Vier Figuren zur Camera obscura aus einer historischen Kupferstichtafel',
    sources: [['Encyclopédie · Tafel von 1763', 'https://commons.wikimedia.org/wiki/File:Camera_obscura.png']],
  },
  {
    file: 'kompass', title: 'Kompass', kind: 'Navigation',
    caption: 'Windrose nach Pedro Reinel, 1504',
    alt: 'Historische Windrose mit acht Spitzen und einer Lilie als Nordmarkierung',
    sources: [['Windrose · Joaquim Alves Gaspar', 'https://commons.wikimedia.org/wiki/File:Reinel_compass_rose.svg']],
  },
  {
    file: 'hockenheim', title: 'Hockenheim', kind: 'Rennstrecke',
    caption: 'Hockenheimring Baden-Württemberg',
    alt: 'Grand-Prix-Strecke seit 2002 mit sechs benannten Kurven',
    sources: [['Grand-Prix-Layout · Firkin', 'https://commons.wikimedia.org/wiki/File:F1_circuits_2014-2018_-_Hockenheimring_(version_2).svg']],
  },
  {
    file: 'golf-variant', title: 'Golf IV Variant', kind: 'Fahrzeugzeichnung', orientation: 'quer',
    caption: 'Volkswagen Golf IV Variant · Typ 1J, 2000',
    alt: 'Seitenansicht des Golf IV Variant mit Maßlinien und technischen Daten',
    sources: [
      ['Seitenansicht · Outlines', 'https://getoutlines.com/blueprints/car/volkswagen/volkswagen-golf-variant-2000.gif'],
      ['Fahrzeugdaten · Volkswagen', 'https://www.volkswagen-newsroom.com/de/fahrzeugdaten-golf-4-variant-steckbrief-19523'],
    ],
  },
];

function prepareGeometry(node, mmPerUnit, nib, rowStride = 1) {
  if (node.hasAttribute('transform')) {
    // The poster artwork uses translations, rotations, reflections and uniform scales.
    const transforms = node.transform.baseVal;
    for (let i = 0; i < transforms.numberOfItems; i++) {
      const { a, b } = transforms.getItem(i).matrix;
      mmPerUnit *= Math.hypot(a, b);
    }
  }
  const spacing = node.getAttribute('data-hatch-spacing');
  if (spacing !== null) {
    rowStride = Math.max(1, Math.ceil(2 * nib / (Number(spacing) * mmPerUnit)));
    node.removeAttribute('data-hatch-spacing');
  }
  const length = node.getAttribute('data-path-length');
  const row = node.getAttribute('data-hatch-row');
  if ((length !== null && Number(length) * mmPerUnit < 2 * nib) || (row !== null && Number(row) % rowStride !== 0)) {
    node.remove();
    return;
  }
  node.removeAttribute('data-path-length');
  node.removeAttribute('data-hatch-row');
  if (node.hasAttribute('stroke-width')) node.setAttribute('stroke-width', (nib / mmPerUnit).toFixed(5));
  for (const child of [...node.children]) prepareGeometry(child, mmPerUnit, nib, rowStride);
}

function svgForPlot(source, width, height, nib, count, margin = 0) {
  const doc = new DOMParser().parseFromString(source, 'image/svg+xml');
  const svg = doc.documentElement;
  const { width: artWidth, height: artHeight } = svg.viewBox.baseVal;
  const scale = Math.min((width - 2 * margin) / artWidth, (height - 2 * margin) / artHeight);
  const x = (width - artWidth * scale) / 2;
  const y = (height - artHeight * scale) / 2;
  svg.setAttribute('width', `${width}mm`);
  svg.setAttribute('height', `${height}mm`);
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);

  const layers = [...svg.children].filter((element) => element.id.startsWith('stift-'));
  const lastInk = layers[count - 1];
  for (const layer of layers.slice(count)) {
    lastInk.append(...layer.children);
    layer.remove();
  }
  const inks = layers.slice(0, count);
  for (const layer of inks) {
    prepareGeometry(layer, scale, nib);
    const placement = doc.createElementNS(svg.namespaceURI, 'g');
    placement.setAttribute('transform', `translate(${x} ${y}) scale(${scale})`);
    placement.append(...layer.children);
    layer.replaceChildren(placement);
  }
  return {
    svg: new XMLSerializer().serializeToString(doc),
    scale,
    colors: inks.map((layer) => layer.getAttribute('stroke')),
    paths: svg.querySelectorAll('path,line,polyline,polygon,ellipse,circle,rect').length,
  };
}
