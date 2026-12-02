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
];

const motifs = document.querySelector('#motifs');
const paper = document.querySelector('#paper');
const preview = document.querySelector('#poster');
const caption = document.querySelector('#caption');
const plotDescription = document.querySelector('#plot-description');
const download = document.querySelector('#download');
const sources = document.querySelector('#sources');
const inkOptions = document.querySelector('.ink-options');
const plotOptions = document.querySelector('.plot-options');
const plotNote = document.querySelector('#plot-note');
const formatSelect = document.querySelector('#format');
const formatSize = document.querySelector('#format-size');
const penSelect = document.querySelector('#pen');
const penWidth = document.querySelector('#pen-width');
const plotNumber = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 });

for (const [id, [width, height, label]] of Object.entries(PAPER)) {
  formatSelect.add(new Option(`${label} (${width} × ${height} mm)`, id));
}
formatSelect.add(new Option('Freie Größe', 'frei'));
formatSelect.value = 'a4';
for (const [id, label] of STIFTE) penSelect.add(new Option(label, id));
penSelect.value = 'cricut-f';

const buttons = posters.map((poster) => {
  const item = document.createElement('li');
  const button = document.createElement('button');
  const thumbnail = document.createElement('img');
  const copy = document.createElement('span');
  const title = document.createElement('span');
  const kind = document.createElement('span');

  button.type = 'button';
  button.className = 'motif';
  thumbnail.src = `svg/${poster.file}.svg`;
  thumbnail.width = 39;
  thumbnail.height = 55;
  thumbnail.alt = '';
  copy.className = 'motif-text';
  title.className = 'motif-title';
  title.textContent = poster.title;
  kind.className = 'motif-kind';
  kind.textContent = poster.kind;
  copy.append(title, kind);
  button.append(thumbnail, copy);
  item.append(button);
  motifs.append(item);

  button.addEventListener('click', () => {
    if (location.hash !== `#${poster.file}`) location.hash = poster.file;
  });
  return button;
});

let selected = 0;
let posterUrl;

function readSize(input, precision = 1) {
  const requested = Number.isFinite(input.valueAsNumber) ? input.valueAsNumber : Number(input.defaultValue);
  const value = Math.max(Number(input.min), Math.min(Number(input.max), requested));
  const rounded = Math.round(value * precision) / precision;
  input.value = rounded;
  return rounded;
}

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

function svgForPlot(source, width, height, nib, count) {
  const doc = new DOMParser().parseFromString(source, 'image/svg+xml');
  const svg = doc.documentElement;
  const { width: artWidth, height: artHeight } = svg.viewBox.baseVal;
  const scale = Math.min(width / artWidth, height / artHeight);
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
  for (const layer of layers.slice(0, count)) {
    prepareGeometry(layer, scale, nib);
    const placement = doc.createElementNS(svg.namespaceURI, 'g');
    placement.setAttribute('transform', `translate(${x} ${y}) scale(${scale})`);
    placement.append(...layer.children);
    layer.replaceChildren(placement);
  }
  return { svg: new XMLSerializer().serializeToString(doc), scale };
}

function renderPoster() {
  const poster = posters[selected];
  const count = Number(inkOptions.querySelector('input:checked').value);
  const formatId = formatSelect.value;
  const customFormat = formatId === 'frei';
  const customPen = penSelect.value === 'eigen';
  document.querySelector('#custom-format').hidden = !customFormat;
  document.querySelector('#custom-pen').hidden = !customPen;
  const longSide = customFormat ? readSize(formatSize) : 0;
  const [width, height, name] = customFormat ? [Math.round(longSide * 210 / 297), longSide, 'Freie Größe'] : PAPER[formatId];
  const nib = customPen ? readSize(penWidth, 100) : STIFTE.find(([id]) => id === penSelect.value)[2];
  const { svg, scale } = svgForPlot(svgFiles[poster.file], width, height, nib, count);

  if (posterUrl) URL.revokeObjectURL(posterUrl);
  posterUrl = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  paper.style.aspectRatio = `${width} / ${height}`;
  preview.width = width;
  preview.height = height;
  preview.src = posterUrl;
  download.href = posterUrl;
  const sizeInName = customFormat ? `${width}x${height}` : formatId;
  download.download = `${poster.file}-${sizeInName}-${nib}mm-${count}-stift${count === 1 ? '' : 'e'}.svg`;
  plotDescription.textContent = `${name} · ${width} × ${height} mm · Stift ${plotNumber.format(nib)} mm`;
  plotNote.hidden = nib <= 5.2 * scale / 4.5;
}

function showPoster() {
  selected = Math.max(0, posters.findIndex((poster) => `#${poster.file}` === location.hash));
  const poster = posters[selected];
  preview.alt = `${poster.title} · ${poster.alt}`;
  caption.textContent = poster.caption;
  sources.replaceChildren(...poster.sources.map(([label, url]) => {
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.href = url;
    link.textContent = label;
    item.append(link);
    return item;
  }));
  buttons.forEach((button, index) => {
    button.setAttribute('aria-pressed', String(index === selected));
  });
  renderPoster();
}

const paperOptions = document.querySelector('.paper-options');
function showPaper() {
  paper.dataset.background = paperOptions.querySelector('input:checked').value;
}
paperOptions.addEventListener('change', showPaper);
inkOptions.addEventListener('change', renderPoster);
plotOptions.addEventListener('change', renderPoster);
window.addEventListener('hashchange', showPoster);
window.addEventListener('pageshow', showPaper);
showPoster();
showPaper();
