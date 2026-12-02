function setupStudioExport(getDrawing) {
  const settings = document.getElementById('export-settings');
  const summary = settings.querySelector('summary');
  const choices = [...settings.querySelectorAll('input[name="svg-mode"]')];
  const message = document.getElementById('export-message');
  const storageKey = 'plotter-studio-svg-mode';
  try {
    const stored = localStorage.getItem(storageKey);
    const saved = choices.find((choice) => choice.value === stored);
    if (saved) saved.checked = true;
  } catch {}

  settings.addEventListener('change', (event) => {
    if (!choices.includes(event.target)) return;
    try { localStorage.setItem(storageKey, event.target.value); } catch {}
  });
  settings.addEventListener('toggle', () => {
    if (settings.open) message.hidden = true;
  });
  document.addEventListener('pointerdown', (event) => {
    if (!settings.contains(event.target)) settings.open = false;
    if (!message.contains(event.target)) message.hidden = true;
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !settings.open) return;
    settings.open = false;
    summary.focus();
  });

  return () => {
    const drawing = getDrawing();
    if (!drawing) return;
    settings.open = false;
    message.hidden = true;
    const mode = choices.find((choice) => choice.checked).value;
    const { filename, svg } = drawing;
    if (mode === 'layered') {
      downloadPlotFile(filename, new Blob([svg], { type: 'image/svg+xml' }));
      return;
    }
    const stem = filename.replace(/\.svg$/i, '');
    const layers = prepareSvgLayers(svg);
    if (!layers) {
      message.textContent = I18N.t('Keine Farbebenen zum Exportieren.');
      message.hidden = false;
      return;
    }
    if (mode === 'single') {
      downloadPlotFile(`${stem}-eine-ebene.svg`, new Blob([layers.single()], { type: 'image/svg+xml' }));
    } else {
      downloadPlotFile(`${stem}-farbebenen.zip`, packSvgArchive(layers.separate(stem)));
    }
  };
}

function prepareSvgLayers(svg) {
  const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
  const root = doc.documentElement;
  const groups = [...root.children].filter((node) => node.localName === 'g' && node.hasAttribute('stroke'));
  const inks = groups.filter((node) => node.querySelector('path,line,polyline,polygon,ellipse,circle,rect'));
  if (!inks.length) return null;

  const serializer = new XMLSerializer();
  const template = root.cloneNode(false);
  for (const child of root.children) if (!groups.includes(child)) template.append(child.cloneNode(true));
  const render = (groups) => {
    const drawing = template.cloneNode(true);
    drawing.append(...groups);
    return `<?xml version="1.0" encoding="UTF-8"?>\n${serializer.serializeToString(drawing)}\n`;
  };

  return {
    single() {
      const first = inks[0];
      const color = first.getAttribute('stroke');
      const flat = first.cloneNode(false);
      flat.id = 'stift-1';
      flat.removeAttribute('transform');
      const paths = inks.flatMap((layer) => [...layer.children]);
      const simple = inks.every((layer) => !layer.hasAttribute('transform') &&
        ['fill', 'stroke-width', 'stroke-linecap', 'stroke-linejoin'].every((name) => layer.getAttribute(name) === first.getAttribute(name))) &&
        paths.every((path) => path.localName === 'path' && path.attributes.length === 1 && path.hasAttribute('d'));
      if (simple) {
        const path = doc.createElementNS(root.namespaceURI, 'path');
        path.setAttribute('d', paths.map((node) => node.getAttribute('d')).join(' '));
        flat.append(path);
      } else {
        for (const layer of inks) {
          const geometry = layer.cloneNode(true);
          geometry.removeAttribute('id');
          geometry.removeAttribute('stroke');
          for (const node of geometry.querySelectorAll('[stroke]')) {
            if (node.getAttribute('stroke') !== 'none') node.setAttribute('stroke', color);
          }
          flat.append(geometry);
        }
      }
      return render([flat]);
    },
    separate(stem) {
      const byColor = new Map();
      for (const layer of inks) {
        const color = layer.getAttribute('stroke').toLowerCase();
        if (!byColor.has(color)) byColor.set(color, []);
        byColor.get(color).push(layer);
      }
      const basename = stem.replace(/[<>:"/\\|?*\x00-\x1f]/g, '-');
      return [...byColor].map(([color, groups], i) => {
        const hex = /^#[\da-f]{3,8}$/.test(color) ? `-${color.slice(1)}` : '';
        return { name: `${basename}-stift-${i + 1}${hex}.svg`, svg: render(groups.map((layer) => layer.cloneNode(true))) };
      });
    },
  };
}

const ZIP_CRC32 = Uint32Array.from({ length: 256 }, (_, value) => {
  for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ ((value & 1) ? 0xedb88320 : 0);
  return value;
});

// ZIP in der Store-Methode für den Export ohne externe Bibliothek.
function packSvgArchive(files) {
  const encoder = new TextEncoder();
  const entries = [];
  const directory = [];
  let offset = 0;
  let directorySize = 0;
  for (const { name, svg } of files) {
    const filename = encoder.encode(name);
    const data = encoder.encode(svg);
    let crc = 0xffffffff;
    for (const byte of data) crc = (crc >>> 8) ^ ZIP_CRC32[(crc ^ byte) & 0xff];
    crc ^= 0xffffffff;

    const entry = new DataView(new ArrayBuffer(30));
    entry.setUint32(0, 0x04034b50, true);
    entry.setUint16(4, 20, true);
    entry.setUint16(6, 0x0800, true); // UTF-8-Dateiname
    entry.setUint16(12, 33, true); // DOS-Datum 1980-01-01
    entry.setUint32(14, crc, true);
    entry.setUint32(18, data.length, true);
    entry.setUint32(22, data.length, true);
    entry.setUint16(26, filename.length, true);
    entries.push(entry.buffer, filename, data);

    const central = new DataView(new ArrayBuffer(46));
    central.setUint32(0, 0x02014b50, true);
    central.setUint16(4, 20, true);
    central.setUint16(6, 20, true);
    central.setUint16(8, 0x0800, true);
    central.setUint16(14, 33, true);
    central.setUint32(16, crc, true);
    central.setUint32(20, data.length, true);
    central.setUint32(24, data.length, true);
    central.setUint16(28, filename.length, true);
    central.setUint32(42, offset, true);
    directory.push(central.buffer, filename);
    directorySize += central.byteLength + filename.length;
    offset += entry.byteLength + filename.length + data.length;
  }

  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, directorySize, true);
  end.setUint32(16, offset, true);
  return new Blob([...entries, ...directory, end.buffer], { type: 'application/zip' });
}
