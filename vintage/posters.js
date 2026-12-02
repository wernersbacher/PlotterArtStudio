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
  thumbnail.height = poster.orientation === 'quer' ? 28 : 55;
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

function orientedSize([width, height, label], poster) {
  return poster.orientation === 'quer' ? [height, width, label] : [width, height, label];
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
  const preset = customFormat ? [Math.round(longSide * 210 / 297), longSide, 'Freie Größe'] : PAPER[formatId];
  const [width, height, name] = orientedSize(preset, poster);
  const nib = customPen ? readSize(penWidth, 100) : STIFTE.find(([id]) => id === penSelect.value)[2];
  const { svg, scale } = svgForPlot(svgFiles[poster.file], width, height, nib, count);

  if (posterUrl) URL.revokeObjectURL(posterUrl);
  posterUrl = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  paper.dataset.orientation = width > height ? 'quer' : 'hoch';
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
  const formatId = formatSelect.value || 'a4';
  formatSelect.replaceChildren(...Object.entries(PAPER).map(([id, preset]) => {
    const [width, height, label] = orientedSize(preset, poster);
    return new Option(`${label} (${width} × ${height} mm)`, id);
  }), new Option('Freie Größe', 'frei'));
  formatSelect.value = formatId;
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
