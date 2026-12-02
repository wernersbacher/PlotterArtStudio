// Rebuild the bundled plot geometry from two pinned KiCad boards.
const { writeFile } = require('node:fs/promises');
const { join } = require('node:path');
const { pcbLettering } = require('./lettering.js');

const sources = [
  {
    id: 'nabu', title: 'NABU · Tastatur auf USB', project: 'thorpej/nabu-keyboard-usb',
    revision: 'a44dab3c9340125a3c6e2984a278e6ae83fc70ce',
    board: 'design-files/nabu-keyboard-usb.kicad_pcb', license: 'LICENSE', spdx: 'BSD-2-Clause',
    poster: { heading: 'NABU USB', subtitle: 'TASTATURADAPTER', features: 'DIN / USB / RP2040', credit: 'JASON THORPE' },
  },
  {
    id: 'esp32', title: 'SirBoard · ESP32-Entwicklungsboard', project: 'vul-os/sirboard',
    revision: 'd8cf54d452867eb5fca43e35d5bb63d60c618511',
    board: 'Boards/Microcontrollers/SirIoT/ESP32/ESP32.kicad_pcb', license: 'LICENSE-MIT', spdx: 'MIT',
    poster: { heading: 'ESP32', subtitle: 'SIRBOARD ENTWICKLUNGSBOARD', features: 'USB-C / MICROSD / UART', credit: 'VULOS' },
  },
];

function parse(source) {
  const root = [];
  const stack = [root];
  for (const [token] of source.matchAll(/"(?:\\.|[^"\\])*"|[()]|[^\s()"]+/g)) {
    if (token === '(') {
      const list = [];
      stack.at(-1).push(list);
      stack.push(list);
    } else if (token === ')') {
      stack.pop();
    } else {
      stack.at(-1).push(token.startsWith('"') ? token.slice(1, -1).replace(/\\(["\\])/g, '$1') : token);
    }
  }
  if (stack.length !== 1 || root[0]?.[0] !== 'kicad_pcb') throw new Error('Invalid KiCad board');
  return root[0];
}

const values = (node, tag) => node.find((item) => Array.isArray(item) && item[0] === tag)?.slice(1) ?? [];
const numbers = (node, tag) => values(node, tag).map(Number);
const layer = (node) => values(node, 'layer')[0];
const distance = ([x, y], [u, v]) => Math.hypot(u - x, v - y);
const radians = (deg) => deg * Math.PI / 180;
const turn = Math.PI * 2;

function place([x, y, angle = 0]) {
  const cos = Math.cos(radians(angle));
  const sin = Math.sin(radians(angle));
  return ([u, v]) => [x + cos * u + sin * v, y - sin * u + cos * v];
}

function curve([x, y], radius, start, sweep) {
  const steps = Math.max(2, Math.ceil(Math.abs(sweep) / (Math.PI / 16)));
  return Array.from({ length: steps + 1 }, (_, step) => {
    const theta = start + step / steps * sweep;
    return [x + radius * Math.cos(theta), y + radius * Math.sin(theta)];
  });
}

function arc(node) {
  const start = numbers(node, 'start');
  const mid = numbers(node, 'mid');
  const end = numbers(node, 'end');
  const [x, y] = start;
  if (!mid.length) {
    return curve(start, distance(start, end), Math.atan2(end[1] - y, end[0] - x), radians(numbers(node, 'angle')[0]));
  }
  const [u, v] = [mid[0] - x, mid[1] - y];
  const [p, q] = [end[0] - x, end[1] - y];
  const det = 2 * (u * q - v * p);
  if (Math.abs(det) < 1e-10) return [start, mid, end];
  const center = [x + ((u ** 2 + v ** 2) * q - (p ** 2 + q ** 2) * v) / det,
    y + (u * (p ** 2 + q ** 2) - p * (u ** 2 + v ** 2)) / det];
  const angle = ([a, b]) => Math.atan2(b - center[1], a - center[0]);
  const first = angle(start);
  const positive = (a) => (a - first + turn) % turn;
  const last = positive(angle(end));
  const points = curve(center, distance(center, start), first, positive(angle(mid)) < last ? last : last - turn);
  points[0] = start;
  points[points.length - 1] = end;
  return points;
}

function rect([x, y], [u, v]) {
  return [[x, y], [u, y], [u, v], [x, v], [x, y]];
}

function outline(width, height, radius) {
  const x = width / 2;
  const y = height / 2;
  if (!radius) return rect([-x, -y], [x, y]);
  if (width === height && radius === x) return curve([0, 0], radius, 0, turn);
  const corners = [[x - radius, y - radius], [-x + radius, y - radius],
    [-x + radius, -y + radius], [x - radius, -y + radius]];
  const path = corners.flatMap((center, i) => curve(center, radius, i * Math.PI / 2, Math.PI / 2));
  return [...path, path[0]];
}

function graphic(node) {
  switch (node[0].replace(/^(?:gr|fp)_/, '')) {
    case 'segment':
    case 'line': return [numbers(node, 'start'), numbers(node, 'end')];
    case 'rect': return rect(numbers(node, 'start'), numbers(node, 'end'));
    case 'circle': {
      const center = numbers(node, 'center');
      return curve(center, distance(center, numbers(node, 'end')), 0, turn);
    }
    case 'arc': return arc(node);
    case 'poly': {
      const points = values(node, 'pts').map((point) => point.slice(1).map(Number));
      return [...points, points[0]];
    }
    default: return null;
  }
}

function label(node, text, origin = ([x, y]) => [x, y]) {
  const effects = values(node, 'effects');
  if (node.includes('hide') || effects.includes('hide') || !/^[a-z0-9+./ -]{1,28}$/i.test(text)) return null;
  const [height, width] = numbers(values(effects, 'font'), 'size');
  if (!(height > 0 && width > 0)) return null;
  const [x, y, angle] = numbers(node, 'at');
  const tilt = ((angle || 0) + 360) % 180;
  const position = place([...origin([x, y]), tilt > 90 ? tilt - 180 : tilt]);
  const justify = values(effects, 'justify');
  const alignment = justify.includes('left') ? 'left' : justify.includes('right') ? 'right' : 'center';
  return { height, paths: pcbLettering(text.toUpperCase(), height, width, position, alignment) };
}

// Join consecutively routed segments so that a plotter can draw them in one pass.
function joinPaths(paths) {
  const pointKey = (point) => point.map((value) => Math.round(value * 1e5)).join(',');
  const edges = paths.map((path) => ({ path, ends: [pointKey(path[0]), pointKey(path.at(-1))], used: false }));
  const byEnd = new Map();
  for (const edge of edges) {
    for (const end of edge.ends) {
      if (!byEnd.has(end)) byEnd.set(end, []);
      byEnd.get(end).push(edge);
    }
  }
  const joined = [];
  function follow(start, first) {
    if (first.used) return;
    let end = start;
    let edge = first;
    const chain = [];
    while (edge && !edge.used) {
      edge.used = true;
      const backwards = edge.ends[1] === end;
      const path = backwards ? edge.path.slice().reverse() : edge.path;
      chain.push(...(chain.length ? path.slice(1) : path));
      end = edge.ends[backwards ? 0 : 1];
      const next = byEnd.get(end);
      edge = next.length === 2 ? next.find((item) => !item.used) : undefined;
    }
    joined.push(chain);
  }
  for (const [end, edges] of byEnd) {
    if (edges.length !== 2) edges.forEach((edge) => follow(end, edge));
  }
  edges.forEach((edge) => follow(edge.ends[0], edge));
  return joined;
}

function primaryOutline(body) {
  const joined = joinPaths(body);
  const area = (path) => Math.abs(path.reduce((sum, [x, y], i) => {
    const [u, v] = path[(i + 1) % path.length];
    return sum + x * v - y * u;
  }, 0)) / 2;
  const closed = joined.filter((path) => distance(path[0], path.at(-1)) < 0.001)
    .sort((a, b) => area(b) - area(a));
  const outline = closed.length ? [closed[0]] : joined;
  if (!outline.length) return [];
  const points = outline.flat();
  const [width, height] = [0, 1].map((axis) => {
    const values = points.map((point) => point[axis]);
    return Math.max(...values) - Math.min(...values);
  });
  return Math.min(width, height) >= 1.5 && width * height >= 5 ? outline : [];
}

function extract(board) {
  const edge = [];
  const parts = { front: [], back: [] };
  const silhouettes = { front: [], back: [] };
  const labels = { front: [], back: [] };
  const pads = { front: [], back: [], through: [] };
  const drill = [];
  const vias = { front: [], back: [], through: [] };
  const tracks = { front: new Map(), back: new Map() };
  for (const node of board.slice(1)) {
    if (!Array.isArray(node)) continue;
    const side = { 'F.Cu': 'front', 'B.Cu': 'back' }[layer(node)];
    const silk = { 'F.SilkS': 'front', 'B.SilkS': 'back' }[layer(node)];
    if (layer(node) === 'Edge.Cuts') {
      const path = graphic(node);
      if (path) edge.push(path);
    } else if (node[0] === 'gr_text' && silk) {
      const text = label(node, node[1]);
      if (text) labels[silk].push(text);
    } else if (node[0] === 'segment' || node[0] === 'arc') {
      if (!side) continue;
      const net = values(node, 'net')[0];
      if (!tracks[side].has(net)) tracks[side].set(net, []);
      tracks[side].get(net).push(graphic(node));
    } else if (node[0] === 'via') {
      const [x, y] = numbers(node, 'at');
      const [diameter] = numbers(node, 'size');
      const layers = values(node, 'layers');
      const onFront = layers.includes('F.Cu');
      const onBack = layers.includes('B.Cu');
      if (onFront || onBack) vias[onFront && onBack ? 'through' : onFront ? 'front' : 'back'].push([x, y, diameter]);
    } else if (node[0] === 'footprint' || node[0] === 'module') {
      const transform = place(numbers(node, 'at'));
      const side = layer(node).at(0);
      const face = side === 'F' ? 'front' : 'back';
      const items = node.filter(Array.isArray);
      const footprintPads = items.filter((item) => item[0] === 'pad');
      const drawing = (name) => items.filter((item) => layer(item) === name).map(graphic).filter(Boolean);
      if (footprintPads.some((pad) => pad[2] !== 'np_thru_hole')) {
        const fabrication = drawing(`${side}.Fab`);
        const body = fabrication.length ? fabrication : drawing(`${side}.SilkS`);
        parts[face].push(...body.map((path) => path.map(transform)));
        silhouettes[face].push(...primaryOutline(body).map((path) => path.map(transform)));
      }
      const reference = items.find((item) => item[0] === 'fp_text' && item[1] === 'reference' && layer(item) === `${side}.SilkS`);
      const text = reference && label(reference, reference[2], transform);
      if (text) labels[face].push(text);
      for (const pad of footprintPads) {
        const [u, v, angle] = numbers(pad, 'at');
        const position = place([...transform([u, v]), angle]);
        const [width, height] = numbers(pad, 'size');
        const kind = pad[3];
        if (pad[2] !== 'np_thru_hole') {
          const layers = values(pad, 'layers');
          const group = layers.includes('*.Cu') ? 'through' : layers.includes('F.Cu') ? 'front' : 'back';
          const radius = kind === 'roundrect' ? Math.min(width, height) * numbers(pad, 'roundrect_rratio')[0]
            : kind === 'circle' || kind === 'oval' ? Math.min(width, height) / 2 : 0;
          const primitives = values(pad, 'primitives').map(graphic).filter(Boolean);
          const shapes = kind === 'custom' && primitives.length ? primitives : [outline(width, height, radius)];
          pads[group].push(...shapes.map((path) => path.map(position)));
        }
        const hole = values(pad, 'drill');
        const [dx, dy = 0] = numbers(hole, 'offset');
        const [holeWidth, holeHeight = holeWidth] = hole.filter((value) => typeof value === 'string' && value !== 'oval').map(Number);
        if (holeWidth) {
          drill.push(outline(holeWidth, holeHeight, Math.min(holeWidth, holeHeight) / 2)
            .map(([x, y]) => position([x + (dx ?? 0), y + dy])));
        }
      }
    }
  }
  return { edge: joinPaths(edge), parts, silhouettes, pads, drill, vias, labels, tracks: {
    front: [...tracks.front.values()].flatMap(joinPaths), back: [...tracks.back.values()].flatMap(joinPaths),
  } };
}

async function download(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  return response.text();
}

function pathBounds(paths) {
  const bounds = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of paths.flat()) {
    bounds[0] = Math.min(bounds[0], x);
    bounds[1] = Math.min(bounds[1], y);
    bounds[2] = Math.max(bounds[2], x);
    bounds[3] = Math.max(bounds[3], y);
  }
  return bounds;
}

async function build() {
  const boards = await Promise.all(sources.map(async ({ id, title, project, revision, board, license, spdx, poster }) => {
    const base = `https://raw.githubusercontent.com/${project}/${revision}/`;
    const [file, notice] = await Promise.all([download(base + board), download(base + license)]);
    const definition = parse(file);
    const geometry = extract(definition);
    const [originX, originY] = pathBounds(geometry.edge);
    const round = (value) => Number(value.toFixed(5));
    const localPath = (path) => path.map(([x, y]) => [round(x - originX), round(y - originY)])
      .filter(([x, y], i, points) => i === 0 || x !== points[i - 1][0] || y !== points[i - 1][1]);
    const localize = (groups) => Object.fromEntries(Object.entries(groups).map(([name, paths]) => [name, paths.map(localPath)]));
    const edge = geometry.edge.map(localPath);
    const parts = localize(geometry.parts);
    const drill = geometry.drill.map(localPath);
    const pads = localize(geometry.pads);
    const tracks = localize(geometry.tracks);
    const labels = Object.fromEntries(Object.entries(geometry.labels).map(([side, items]) => [side,
      items.map(({ height, paths }) => ({ height, paths: paths.map(localPath) }))]));
    const vias = Object.fromEntries(Object.entries(geometry.vias).map(([side, items]) => [side,
      items.map(([x, y, diameter]) => [round(x - originX), round(y - originY), diameter])]));
    const paths = [...edge, ...drill, ...Object.values(parts).flat(), ...Object.values(pads).flat(),
      ...Object.values(tracks).flat(), ...Object.values(labels).flatMap((items) => items.flatMap((item) => item.paths))];
    const copperLayers = values(definition, 'layers').filter(([, name]) => name.endsWith('.Cu')).length;
    const [thickness] = numbers(values(definition, 'general'), 'thickness');
    const [boardRevision] = values(values(definition, 'title_block'), 'rev');
    return { id, title, source: `https://github.com/${project}/blob/${revision}/${board}`, spdx, notice: notice.trim(),
      poster: { ...poster, copperLayers, thickness, revision: boardRevision },
      bounds: pathBounds(paths), boardBounds: pathBounds(edge), edge, parts,
      silhouettes: localize(geometry.silhouettes), drill, pads, tracks, labels, vias,
    };
  }));
  // Keep each polyline readable on its own line.
  const formatted = JSON.stringify(boards, null, 2).replace(/\[\s+(-?[\d.]+),\s+(-?[\d.]+)(?:,\s+(-?[\d.]+))?\s+\]/g,
    (_, x, y, diameter) => `[${[x, y, diameter].filter((value) => value !== undefined).join(',')}]`)
    .replace(/\[\s+(\[-?\d[^\n]*?\])(?:,\s+(\[-?\d[^\n]*?\]))*\s+\]/g,
      (path) => path.replace(/\s+/g, ''));
  await writeFile(join(__dirname, 'boards.js'), `// Generated by build-boards.cjs from the linked KiCad files.\nconst PCB_BOARDS = ${formatted};\n`);
}

build().catch((error) => { console.error(error); process.exitCode = 1; });
