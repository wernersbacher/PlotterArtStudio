const { mkdirSync, readdirSync, readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { obscura } = require('./obscura.cjs');

// Simplex lettering drawn as centerlines for small captions and scale labels.
const letters = {
  A: '0,7 0,2 2,0 4,2 4,7 / 0,4 4,4', B: '0,7 0,0 3,0 4,1 4,2.5 3,3.5 0,3.5 / 3,3.5 4,4.5 4,6 3,7 0,7',
  C: '4,0 1,0 0,1 0,6 1,7 4,7', D: '0,7 0,0 2.5,0 4,1.5 4,5.5 2.5,7 0,7', E: '4,0 0,0 0,7 4,7 / 0,3.5 3,3.5',
  F: '0,7 0,0 4,0 / 0,3.5 3,3.5', G: '4,0 1,0 0,1 0,6 1,7 4,7 4,4 2,4', H: '0,0 0,7 / 0,3.5 4,3.5 / 4,0 4,7',
  I: '0,0 4,0 / 2,0 2,7 / 0,7 4,7', J: '0,0 4,0 4,6 3,7 1,7 0,6 0,5', K: '0,0 0,7 / 4,0 0,4 / 1.5,2.5 4,7',
  L: '0,0 0,7 4,7', M: '0,7 0,0 2,3.5 4,0 4,7', N: '0,7 0,0 4,7 4,0', O: '1,0 3,0 4,1 4,6 3,7 1,7 0,6 0,1 1,0',
  P: '0,7 0,0 3,0 4,1 4,3 3,4 0,4', Q: '1,0 3,0 4,1 4,6 3,7 1,7 0,6 0,1 1,0 / 2.5,5 4.5,7.5',
  R: '0,7 0,0 3,0 4,1 4,3 3,4 0,4 / 2,4 4,7', S: '4,0 1,0 0,1 0,2.5 1,3.5 3,3.5 4,4.5 4,6 3,7 0,7',
  T: '0,0 4,0 / 2,0 2,7', U: '0,0 0,6 1,7 3,7 4,6 4,0', V: '0,0 2,7 4,0', W: '0,0 0.7,7 2,4 3.3,7 4,0',
  X: '0,0 4,7 / 4,0 0,7', Y: '0,0 2,3.5 4,0 / 2,3.5 2,7', Z: '0,0 4,0 0,7 4,7',
  0: '1,0 3,0 4,1 4,6 3,7 1,7 0,6 0,1 1,0', 1: '0,1.5 2,0 2,7 / 0,7 4,7', 2: '0,1 1,0 3,0 4,1 4,2.5 0,6 0,7 4,7',
  3: '0,0 3,0 4,1 4,2.5 3,3.5 1.5,3.5 / 3,3.5 4,4.5 4,6 3,7 0,7', 4: '2.5,0 0,4.5 4.5,4.5 / 3.5,2 3.5,7',
  5: '4,0 0,0 0,3 3,3 4,4 4,6 3,7 0,7', 6: '4,0 1,0 0,1 0,6 1,7 3,7 4,6 4,4.5 3,3.5 0,3.5',
  7: '0,0 4,0 1.5,7', 8: '1,0 3,0 4,1 4,2.5 3,3.5 1,3.5 0,2.5 0,1 1,0 / 1,3.5 0,4.5 0,6 1,7 3,7 4,6 4,4.5 3,3.5',
  9: '4,3.5 1,3.5 0,2.5 0,1 1,0 3,0 4,1 4,6 3,7 0,7',
  '.': '1.6,6.6 2,7 2.4,6.6', ',': '2.6,6.3 1.6,8', '-': '0.5,3.5 3.5,3.5', '/': '0,7 4,0',
  '°': '1,0 3,0 3,2 1,2 1,0', Ü: '0,0 0,6 1,7 3,7 4,6 4,0 / 1,-2 1,-1.2 / 3,-2 3,-1.2',
  Ä: '0,7 0,2 2,0 4,2 4,7 / 0,4 4,4 / 1,-2 1,-1.2 / 3,-2 3,-1.2',
  Ö: '1,0 3,0 4,1 4,6 3,7 1,7 0,6 0,1 1,0 / 1,-2 1,-1.2 / 3,-2 3,-1.2', '+': '0.5,3.5 3.5,3.5 / 2,2 2,5', ' ': '',
};

// Outlined display lettering with hand-drawn serifs.
const titles = {
  A: [32, 'M0 42 H12 V40 H8 L13 27 H23 L28 40 H24 V42 H38 V40 H34 L19 0 H17 L4 40 H0 Z M14 24 L18 12 22 24 Z'],
  B: [29, 'M0 0 H15 C24 0 29 4 29 10 C29 15 26 19 21 20 C27 21 31 25 31 31 C31 39 25 42 16 42 H0 V40 H5 V2 H0 Z M11 3 V18 H15 C20 18 23 15 23 10 C23 5 20 3 15 3 Z M11 21 V39 H16 C22 39 25 36 25 31 C25 25 22 21 16 21 Z'],
  C: [30, 'M30 0 V13 H28 C26 6 22 3 17 3 C9 3 7 11 7 21 C7 31 10 39 18 39 C23 39 27 36 29 32 L31 33 C28 39 24 43 16 43 C6 43 0 34 0 21 C0 8 7 0 17 0 C22 0 26 2 28 4 L29 0 Z'],
  E: [28, 'M0 0 H28 V12 H26 C25 6 22 3 17 3 H11 V19 H16 C19 19 21 17 21 14 H23 V27 H21 C21 24 19 22 16 22 H11 V39 H18 C23 39 26 36 28 30 H30 L29 42 H0 V40 H5 V2 H0 Z'],
  F: [29, 'M0 0 H29 V12 H27 C26 6 23 3 18 3 H11 V19 H16 C20 19 22 17 22 13 H24 V28 H22 C22 24 20 22 16 22 H11 V40 H17 V42 H0 V40 H5 V2 H0 Z'],
  G: [34, 'M31 0 V14 H29 C27 7 23 3 17 3 C10 3 7 12 7 22 C7 32 10 40 18 40 C22 40 25 39 28 37 V26 H22 V24 H38 V26 H34 V39 C29 42 23 43 17 43 C6 43 0 34 0 22 C0 9 7 0 17 0 C22 0 26 2 28 4 L30 0 Z'],
  H: [33, 'M0 0 H16 V2 H11 V19 H27 V2 H22 V0 H38 V2 H33 V40 H38 V42 H22 V40 H27 V22 H11 V40 H16 V42 H0 V40 H5 V2 H0 Z'],
  I: [16, 'M0 0 H16 V2 H11 V40 H16 V42 H0 V40 H5 V2 H0 Z'],
  K: [31, 'M0 0 H16 V2 H11 V21 L27 2 H23 V0 H36 V2 H32 L20 16 34 40 H38 V42 H22 V40 H27 L16 21 11 27 V40 H16 V42 H0 V40 H5 V2 H0 Z'],
  L: [31, 'M0 0 H17 V2 H11 V39 H18 C24 39 27 36 29 30 H31 L29 42 H0 V40 H5 V2 H0 Z'],
  M: [40, 'M0 0 H13 L22 29 32 0 H44 V2 H39 V40 H44 V42 H27 V40 H32 V9 L20 42 H18 L7 9 V40 H12 V42 H0 V40 H4 V2 H0 Z'],
  N: [34, 'M0 0 H11 L33 31 V2 H28 V0 H41 V2 H37 V42 H34 L7 8 V40 H12 V42 H0 V40 H4 V3 L0 2 Z'],
  O: [33, 'M16.5 0 C27 0 33 8 33 21 C33 34 27 43 16.5 43 C6 43 0 34 0 21 C0 8 6 0 16.5 0 Z M16.5 3 C9 3 7 11 7 21 C7 32 9 40 16.5 40 C24 40 26 32 26 21 C26 11 24 3 16.5 3 Z'],
  P: [28, 'M0 0 H15 C25 0 30 4 30 12 C30 21 24 25 15 25 H11 V40 H16 V42 H0 V40 H5 V2 H0 Z M11 3 V22 H15 C21 22 24 19 24 12 C24 6 21 3 15 3 Z'],
  R: [30, 'M0 0 H16 C25 0 29 4 29 11 C29 17 26 21 19 23 L31 40 H35 V42 H24 L12 23 H11 V40 H16 V42 H0 V40 H5 V2 H0 Z M11 3 V20 H15 C21 20 23 17 23 11 C23 5 21 3 15 3 Z'],
  S: [28, 'M25 0 H27 V13 H25 C23 6 19 3 14 3 C9 3 6 6 6 10 C6 14 10 16 16 19 C24 22 29 25 29 32 C29 39 23 43 15 43 C10 43 6 41 3 39 L2 43 H0 V29 H2 C4 37 9 40 15 40 C20 40 23 37 23 33 C23 29 19 27 12 24 C4 20 0 17 0 11 C0 4 6 0 14 0 C18 0 22 2 24 4 Z'],
  U: [34, 'M0 0 H16 V2 H11 V28 C11 36 14 39 21 39 C27 39 30 36 30 28 V2 H25 V0 H38 V2 H34 V28 C34 38 29 43 20 43 C10 43 5 38 5 29 V2 H0 Z'],
  T: [34, 'M1 0 H35 L36 12 H34 C32 6 29 3 24 3 H21 V40 H27 V42 H9 V40 H15 V3 H12 C7 3 4 6 2 12 H0 Z'],
  V: [35, 'M0 0 H16 V2 H11 L21 32 L32 2 H27 V0 H38 V2 H35 L20 43 H17 L4 2 H0 Z'],
  Z: [29, 'M1 0 H31 V2 L8 39 H20 C26 39 28 36 30 31 H32 L30 42 H0 V40 L23 3 H11 C5 3 4 6 2 11 H0 Z'],
  ' ': [14, ''],
};

const number = (value) => Number(value.toFixed(2));
const pair = ([x, y]) => `${number(x)} ${number(y)}`;
const path = (d, width = 0.7) => `<path d="${d}" stroke-width="${width}"/>`;
const circle = (x, y, radius, width = 0.7) => `<circle cx="${x}" cy="${y}" r="${radius}" stroke-width="${width}"/>`;
const polyline = (points, closed = false) => `M${points.map(pair).join('L')}${closed ? 'Z' : ''}`;

// Flattens simple path data (M L H V C Z, absolute or relative) into point runs.
function flatten(d, steps = 32) {
  const tokens = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g);
  const runs = [];
  let points = [];
  let x = 0, y = 0, startX = 0, startY = 0, command = '', i = 0;
  const read = () => Number(tokens[i++]);
  while (i < tokens.length) {
    if (/[a-zA-Z]/.test(tokens[i])) command = tokens[i++];
    const relative = command === command.toLowerCase();
    const ox = relative ? x : 0;
    const oy = relative ? y : 0;
    switch (command.toUpperCase()) {
      case 'M':
        if (points.length > 1) runs.push(points);
        x = ox + read(); y = oy + read(); startX = x; startY = y;
        points = [[x, y]];
        command = relative ? 'l' : 'L';
        break;
      case 'L': x = ox + read(); y = oy + read(); points.push([x, y]); break;
      case 'H': x = ox + read(); points.push([x, y]); break;
      case 'V': y = oy + read(); points.push([x, y]); break;
      case 'C': {
        const [x1, y1, x2, y2, x3, y3] = [ox + read(), oy + read(), ox + read(), oy + read(), ox + read(), oy + read()];
        for (let step = 1; step <= steps; step++) {
          const t = step / steps;
          const u = 1 - t;
          points.push([
            u * u * u * x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3,
            u * u * u * y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3,
          ]);
        }
        x = x3; y = y3;
        break;
      }
      case 'Z': points.push([startX, startY]); x = startX; y = startY; runs.push(points); points = []; break;
      default: throw new Error(`Unsupported path command ${command}`);
    }
  }
  if (points.length > 1) runs.push(points);
  return runs;
}

const place = (points, dx, dy, scale) => points.map(([x, y]) => [dx + x * scale, dy + y * scale]);

// Even spacing along the line, so smoothing acts on distance instead of on source nodes.
function resample(points, spacing) {
  const result = [points[0]];
  let carry = 0;
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1];
    const [bx, by] = points[i];
    const length = Math.hypot(bx - ax, by - ay);
    let at = spacing - carry;
    while (at <= length) {
      result.push([ax + (bx - ax) * at / length, ay + (by - ay) * at / length]);
      at += spacing;
    }
    carry = length - (at - spacing);
  }
  const last = points[points.length - 1];
  if (Math.hypot(last[0] - result.at(-1)[0], last[1] - result.at(-1)[1]) > spacing / 4) result.push(last);
  return result;
}

// Gaussian smoothing along the line. Closed loops wrap around, open lines keep their ends.
function smooth(points, sigma, spacing, closed) {
  const reach = Math.ceil(3 * sigma / spacing);
  const weights = Array.from({ length: 2 * reach + 1 }, (_, k) => Math.exp(-(((k - reach) * spacing) ** 2) / (2 * sigma * sigma)));
  const count = points.length;
  return points.map((point, i) => {
    if (!closed && (i < 2 || i > count - 3)) return point;
    let sx = 0, sy = 0, total = 0;
    weights.forEach((weight, k) => {
      let j = i + k - reach;
      if (closed) j = (j + count) % count;
      else if (j < 0 || j >= count) return;
      sx += points[j][0] * weight; sy += points[j][1] * weight; total += weight;
    });
    return [sx / total, sy / total];
  });
}

function nearest(points, [x, y]) {
  return points.reduce((best, point, index) => {
    const distance = Math.hypot(point[0] - x, point[1] - y);
    return distance < best.distance ? { point, index, distance } : best;
  }, { distance: Infinity });
}

function crossing([a, b], [c, d]) {
  const denominator = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]);
  if (Math.abs(denominator) < 1e-9) return null;
  const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / denominator;
  const u = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / denominator;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] : null;
}

function label(text, x, y, height, align = 'left', tracking = 2.3) {
  const scale = height / 7;
  const advance = (4 + tracking) * scale;
  const width = text.length * advance - tracking * scale;
  const start = x - ({ left: 0, center: width / 2, right: width })[align];
  const d = [...text].flatMap((character, i) => letters[character].split(' / ').filter(Boolean).map((stroke) => {
    const points = stroke.split(' ').map((point) => point.split(',').map(Number));
    return `M${points.map(([px, py]) => pair([start + i * advance + px * scale, y + py * scale])).join('L')}`;
  }));
  return path(d.join(''), height >= 12 ? 0.95 : 0.6);
}

function headline(text, height, { spacing = 12, center = 210, y = 72 + (43 - height) / 2 } = {}) {
  const glyphs = [...text].map((glyph) => titles[glyph]);
  const width = glyphs.reduce((sum, [advance]) => sum + advance, -spacing) + spacing * glyphs.length;
  const scale = height / 43;
  let x = center - width * scale / 2;
  return glyphs.flatMap(([advance, d]) => {
    const position = x;
    x += (advance + spacing) * scale;
    return d ? [`<path d="${d}" transform="translate(${number(position)} ${number(y)}) scale(${number(scale)})" stroke-width="0.92"/>`] : [];
  }).join('\n    ');
}

const source = (file) => readFileSync(join(__dirname, 'sources', file));
const vector = (file) => source(file).toString('utf8');
const colors = ['#29221c', '#943f30', '#52624e'];

function sourcePath(markup, id) {
  const element = markup.match(new RegExp(`<path\\b[^>]*\\bid="${id}"[^>]*>`));
  if (!element) throw new Error(`Missing source path ${id}`);
  return element[0].match(/\bd="([^"]+)"/)[1];
}

function layer(index, shapes, color = colors[index]) {
  return `<g id="stift-${index + 1}" fill="none" stroke="${color}" stroke-linecap="round" stroke-linejoin="round">
    ${shapes.join('\n    ')}
  </g>`;
}

function sheet({ title, titleHeight = 43, name, number, series, subtitle, credit, sources, drawing, accents, details }) {
  const ink = [
    path('M20 20H400V574H20Z M25 25H395V569H25Z', 0.62),
    ...(series ? [label(series, 38, 38, 6.4), label(`TAFEL ${number}`, 382, 38, 6.4, 'right')] : []),
    path(series ? 'M38 55H382 M38 548H382' : 'M38 548H382', 0.74),
    label(credit, 210, 556, 5.2, 'center'),
    ...drawing,
  ];
  const accent = [headline(title, titleHeight), label(subtitle, 210, 124, 6.7, 'center', 3.1), ...accents];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="297mm" viewBox="0 0 420 594" role="img">
  <title>${name}</title>
  <desc>${sources}</desc>
  ${layer(0, ink)}
  ${layer(1, accent)}
  ${layer(2, details)}
</svg>
`;
}

const originalMap = vector('monza-1922.svg');

// Fig. I: Firkin's Grand Prix line, evenly resampled and lightly smoothed. The source has
// small kinks where straight segments meet; the chicanes are large enough to survive.
const trackSpacing = 0.35;
const grandPrix = (() => {
  const raw = place(flatten(sourcePath(vector('monza-gp.svg'), 'path4353'))[0], 35, 158, 0.416);
  const line = resample(raw, trackSpacing).slice(0, -1);
  return smooth(smooth(line, 1.6, trackSpacing, true), 1.6, trackSpacing, true);
})();

// Rough corner positions; each one snaps to the smoothed track. Elbow and label end
// are placed by hand so no text touches the line.
const monzaCorners = [
  ['LESMO 1', [51.6, 191], [62, 201], 66],
  ['LESMO 2', [97, 174.8], [113, 180], 125],
  ['ROGGIA', [72.8, 241.7], [90, 262], 100],
  ['SERRAGLIO', [136.2, 226.9], [152, 215], 174],
  ['ASCARI', [211.5, 288.4], [228, 270], 248],
  ['CURVA GRANDE', [101.1, 328.8], [116, 313], 132],
  ['RETTIFILO', [173, 334.3], [192, 324], 209],
  ['PARABOLICA', [375.9, 313.6], [361, 322], 345],
];

// The pin moves out along the leader until it keeps a clear gap to every drawn line.
const cornerLabel = (track, lines = [track]) => ([name, anchor, [elbowX, elbowY], endX]) => {
  const [x, y] = nearest(track, anchor).point;
  const distance = Math.hypot(elbowX - x, elbowY - y);
  const along = (offset) => [x + offset * (elbowX - x) / distance, y + offset * (elbowY - y) / distance];
  let offset = 3.4;
  while (Math.min(...lines.map((line) => nearest(line, along(offset)).distance)) < 2.9) offset += 0.2;
  const pin = along(offset);
  const right = endX > elbowX;
  return [
    circle(number(pin[0]), number(pin[1]), 1.25, 0.62),
    path(`M${pair(along(offset + 1.25))}L${elbowX} ${elbowY}H${endX}`, 0.62),
    label(name, endX + (right ? 4 : -4), elbowY - 2.8, 5.4, right ? 'left' : 'right'),
  ];
};

// Fig. II: the 1922 source draws the shared main straight as two offset lanes that swap
// at its middle. Both routes are put on one centerline; the straight is drawn once in ink
// and the high-speed ring starts and ends where it joins it.
const straight = '253.47';
const onStraight = (d) => d.replace(/\b(252\.49441|254\.44444|254\.49445|252\.48190|254\.52776|252\.41107)\b/g, straight);
const placeOriginal = (d) => place(flatten(onStraight(d))[0], 57, 374, 0.555);
const roadCourse = resample(placeOriginal(sourcePath(originalMap, 'path1353')), trackSpacing).slice(0, -1);
const highSpeedRing = placeOriginal(sourcePath(originalMap, 'path2113')
  .replace(/^M 316\.05208,252\.49441 L 246\.75076,252\.49441/, 'M 246.75076,252.49441')
  .replace(/L 316\.05208,254\.44444$/, 'L 412.20393,254.44444'));

// Where the ring crosses the Serraglio straight it passes overhead: the road course gets a
// gap and the ring gets two bridge parapets.
const bridge = (() => {
  const straightY = 374 + 253.47 * 0.555;
  for (let i = 1; i < roadCourse.length; i++) {
    const road = [roadCourse[i - 1], roadCourse[i]];
    for (let j = 1; j < highSpeedRing.length; j++) {
      const ring = [highSpeedRing[j - 1], highSpeedRing[j]];
      const point = crossing(road, ring);
      if (point && point[1] < straightY - 5) return { point, ring };
    }
  }
  throw new Error('Monza bridge not found');
})();

// Parallel copy of a line at a signed distance, along averaged normals.
function offsetLine(points, distance, closed) {
  const count = points.length;
  const at = (i) => points[closed ? (i + count) % count : Math.min(Math.max(i, 0), count - 1)];
  return points.map(([x, y], i) => {
    const [px, py] = at(i - 2);
    const [nx, ny] = at(i + 2);
    const length = Math.hypot(nx - px, ny - py);
    return [x - distance * (ny - py) / length, y + distance * (nx - px) / length];
  });
}
const offsetLoop = (points, distance) => offsetLine(points, distance, true);

// A track drawn as a lane with two edges, 1.5 mm apart on A4.
const laneHalfWidth = 1.5;
const laneEdges = (track, closed = true) => [laneHalfWidth, -laneHalfWidth].map((distance) =>
  smooth(offsetLine(track, distance, closed), 0.6, trackSpacing, closed));
const grandPrixEdges = laneEdges(grandPrix);

// Runs of consecutive points that pass a test; a closed line may wrap around.
function keptRuns(points, keep, closed) {
  if (closed) {
    // Start right after a dropped point so no kept run is cut at the seam.
    const kept = points.map(keep);
    const first = kept.findIndex((value, i) => value && !kept[(i - 1 + kept.length) % kept.length]);
    if (first < 0) return kept[0] ? [[...points, points[0]]] : [];
    return keptRuns([...points.slice(first), ...points.slice(0, first)], (_, i) => kept[(first + i) % kept.length], false);
  }
  const runs = [];
  let current = [];
  points.forEach((point, i) => {
    if (keep(point, i)) current.push(point);
    else { if (current.length > 1) runs.push(current); current = []; }
  });
  if (current.length > 1) runs.push(current);
  return runs;
}

// Fig. II as two lanes. Edge parts that lie inside the other lane are dropped, so the
// shared straight stays one black lane and the ring branches off it like a road junction. At the crossing the
// ring stays whole and the road course stops short of it: an underpass.
const ringLine = resample(highSpeedRing, trackSpacing);
const nearBridge = (point) => Math.hypot(point[0] - bridge.point[0], point[1] - bridge.point[1]) < 10;
const roadEdges = laneEdges(roadCourse).flatMap((edge) => keptRuns(edge, (point) =>
  nearest(ringLine, point).distance > laneHalfWidth + (nearBridge(point) ? 1.9 : -0.15), true));
const ringEdges = laneEdges(ringLine, false).flatMap((edge) => keptRuns(edge, (point) =>
  nearBridge(point) || nearest(roadCourse, point).distance > laneHalfWidth + 0.15, false));

const parapets = (() => {
  const [[ax, ay], [bx, by]] = bridge.ring;
  const length = Math.hypot(bx - ax, by - ay);
  const [tx, ty] = [(bx - ax) / length, (by - ay) / length];
  const [nx, ny] = [-ty, tx];
  const [cx, cy] = bridge.point;
  const at = (s, n) => [cx + tx * s + nx * n, cy + ty * s + ny * n];
  const inner = laneHalfWidth + 1.1;
  return [1, -1].map((side) => polyline([
    at(-7.4, side * (inner + 1.4)), at(-5.8, side * inner), at(5.8, side * inner), at(7.4, side * (inner + 1.4)),
  ])).join('');
})();

const laneSwatch = (x) => path(`M${x} 533.5H${x + 14} M${x} 536.5H${x + 14}`, 0.9);

const monza = sheet({
  title: 'MONZA', name: 'Monza · Zwei Streckenlayouts', number: '01',
  subtitle: 'AUTODROMO NAZIONALE',
  credit: 'CARTOGRAFIA / FIRKIN + GGG / WIKIMEDIA COMMONS',
  sources: 'Grand Prix route: Firkin, CC0 1.0, https://commons.wikimedia.org/wiki/File:F1_circuits_2014-2018_-_Autodromo_Nazionale_Monza_(version_2).svg. 1922 routes: Ggg, public domain, https://commons.wikimedia.org/wiki/File:Autodromo_monza_1922.svg. Original route paths isolated, smoothed, scaled and recolored for pen plotting. Corner names: Autodromo Nazionale Monza, https://www.monzanet.it/tracciato-pista-monza/.',
  drawing: [
    path('M38 145H382 M38 349H382'),
    label('FIG. I', 38, 157, 7.5), label('GRAND PRIX / 2014-2018', 381, 158, 5.8, 'right'),
    ...grandPrixEdges.map((edge) => path(polyline(edge, true), 0.9)),
    label('FIG. II', 38, 361, 7.5), label('TRACCIATO ORIGINALE / 1922', 381, 362, 5.8, 'right'),
    ...roadEdges.map((edge) => path(polyline(edge), 0.9)),
    laneSwatch(38), label('CIRCUITO STRADALE', 57, 532, 5.3),
  ],
  accents: monzaCorners.flatMap(cornerLabel(grandPrix, grandPrixEdges)),
  details: [
    ...ringEdges.map((edge) => path(polyline(edge), 0.9)),
    path(parapets, 0.8),
    laneSwatch(368), label('ANELLO DI ALTA VELOCITA', 363, 532, 5.3, 'right'),
  ],
});

// Scales point runs uniformly into a box and centers them there.
function fitter(runs, [left, top, right, bottom]) {
  const all = runs.flat();
  const xs = all.map(([x]) => x);
  const ys = all.map(([, y]) => y);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const scale = Math.min((right - left) / (maxX - minX), (bottom - top) / (maxY - minY));
  const dx = (left + right - (maxX - minX) * scale) / 2 - minX * scale;
  const dy = (top + bottom - (maxY - minY) * scale) / 2 - minY * scale;
  return { scale, place: (points) => place(points, dx, dy, scale) };
}

// One large figure: Firkin's Grand Prix line in its original orientation.
const hockenheimGrandPrix = (() => {
  const raw = flatten(sourcePath(vector('hockenheim-gp.svg'), 'path4237'));
  const { place: fit } = fitter(raw, [48, 186, 372, 528]);
  const line = resample(fit(raw[0]), trackSpacing).slice(0, -1);
  return smooth(line, 1.2, trackSpacing, true);
})();

const hockenheimEdges = laneEdges(hockenheimGrandPrix);

// Rough corner positions in poster units; they snap to the smoothed line.
const hockenheimCorners = [
  ['NORDKURVE', [48.5, 405], [66, 385], 74],
  ['PARABOLIKA', [267, 292], [250, 262], 232],
  ['SPITZKEHRE', [370, 217], [355, 200], 340],
  ['MERCEDES-ARENA', [258, 355], [280, 372], 290],
  ['SACHSKURVE', [120, 417], [135, 405], 145],
  ['SÜDKURVE', [172, 470], [192, 482], 202],
];

const hockenheim = sheet({
  title: 'HOCKENHEIM', titleHeight: 31, name: 'Hockenheim · Grand-Prix-Strecke', number: '04',
  subtitle: 'HOCKENHEIMRING BADEN-WÜRTTEMBERG',
  credit: 'CARTOGRAFIA / FIRKIN / WIKIMEDIA COMMONS',
  sources: 'Grand Prix route: Firkin, CC0 1.0, https://commons.wikimedia.org/wiki/File:F1_circuits_2014-2018_-_Hockenheimring_(version_2).svg. Original route path isolated, smoothed, scaled and recolored for pen plotting.',
  drawing: [
    path('M38 145H382'),
    label('GRAND PRIX / SEIT 2002', 38, 158, 5.8), label('4,574 KM / 17 KURVEN', 382, 158, 5.8, 'right'),
    ...hockenheimEdges.map((edge) => path(polyline(edge, true), 0.9)),
  ],
  accents: hockenheimCorners.flatMap(cornerLabel(hockenheimGrandPrix, hockenheimEdges)),
  details: [],
});


const scan = obscura(source('obscura.png'));
function scanPaths(paths, width, hatchSpacing) {
  const spacing = hatchSpacing ? ` data-hatch-spacing="${number(hatchSpacing)}"` : '';
  const strokes = paths.map(({ d, length, row }) => {
    const hatchRow = row === undefined ? '' : ` data-hatch-row="${row}"`;
    return `<path d="${d}" stroke-width="${width}" data-path-length="${number(length)}"${hatchRow}/>`;
  });
  return `<g transform="translate(88 138) scale(.357)"${spacing}>${strokes.join('\n    ')}</g>`;
}

const camera = sheet({
  title: 'OBSCURA', name: 'Camera obscura · Encyclopédie, 1763', number: '02', series: 'ATLAS DER OPTIK',
  subtitle: 'CHAMBRE OBSCURE / PLANCHE V',
  credit: 'ENCYCLOPEDIE / DESSEIN / 1763',
  sources: 'Camera obscura, Encyclopédie, Dessein, plate V (1763). Public domain. https://commons.wikimedia.org/wiki/File:Camera_obscura.png. The original figures were cropped from the plate, converted to simplified centerlines and given tonal hatching for pen plotting.',
  drawing: [
    path('M38 145H382'),
    label('FIG. 6', 38, 170, 6), label('FIG. 7', 382, 170, 6, 'right'),
    label('FIG. 9', 38, 417, 6), label('FIG. 8', 382, 379, 6, 'right'),
    scanPaths(scan.outlines, 1.6),
  ],
  accents: [path('M38 127H76 M344 127H382')],
  details: [scanPaths(scan.shading, 1.3, scan.hatchSpacing)],
});

const reinel = vector('reinel.svg');
const north = reinel.match(/<g id="e"[^>]*>(.*?)<\/g>/s)[1];
const fleur = north.match(/\bd="([^"]+)"/)[1];
const flyerCircles = [...north.matchAll(/<circle r="([^"]+)" cx="([^"]+)" cy="([^"]+)"\/>/g)]
  .map(([, r, x, y]) => circle(x, y, r, 1.15));
const blade = sourcePath(reinel, 'a');
const wedge = reinel.match(/<path fill="#da251d"[^>]*\bd="([^"]+)"/)[1];
const aroundRose = (shapes) => Array.from({ length: 8 }, (_, index) =>
  `<g transform="rotate(${index * 45})">${shapes}</g>`).join('');
const placeRose = (shapes) => `<g transform="translate(210 388) scale(.685)">${shapes}</g>`;

const compass = sheet({
  title: 'KOMPASS', name: 'Kompassrose nach Pedro Reinel', number: '03', series: 'ATLAS DER NAVIGATION',
  subtitle: 'PEDRO REINEL / SEEKARTE VON 1504',
  credit: 'VEKTORVORLAGE / JOAQUIM ALVES GASPAR / CC BY 2.5',
  sources: 'Reinel compass rose.svg by Joaquim Alves Gaspar, after Pedro Reinel, https://commons.wikimedia.org/wiki/File:Reinel_compass_rose.svg. CC BY 2.5 https://creativecommons.org/licenses/by/2.5/. Original shapes outlined, scaled and recolored for pen plotting.',
  drawing: [
    placeRose([8, 71, 79, 94, 152, 164, 207, 215].map((r) => circle(0, 0, r, 1.15)).join('')),
    placeRose(aroundRose(path(blade, 1.3) + `<g transform="scale(-1 1)">${path(blade, 1.3)}</g>`)),
  ],
  accents: [
    placeRose(path(fleur, 1.3) + flyerCircles.join('') +
      `<g transform="scale(-1 1)">${path(fleur, 1.3)}${flyerCircles.join('')}</g>` + circle(0, -360, 8, 1.3)),
  ],
  details: [placeRose(aroundRose(path(wedge, 1.3)))],
});

const golfVariant = (() => {
  const drawing = vector('golf-variant.svg').match(/<g\b[\s\S]+<\/g>/)[0];
  const vehicleX = (x) => number(29.8 + x * 0.546);
  const rear = vehicleX(228);
  const front = vehicleX(784);
  const tail = vehicleX(5);
  const nose = vehicleX(975);
  const wheelbaseY = 326;
  const overallLengthY = 347;
  function dimension(left, right, y, caption) {
    const center = (left + right) / 2;
    return [
      path(`M${left} ${y}H${number(center - 69)} M${number(center + 69)} ${y}H${right}
        M${left + 7} ${y - 3}L${left} ${y}L${left + 7} ${y + 3}
        M${right - 7} ${y - 3}L${right} ${y}L${right - 7} ${y + 3}`),
      label(caption, center, y - 3.2, 6.4, 'center'),
    ];
  }
  const technicalData = [
    ['BREITE', '1.735 MM'],
    ['HÖHE', '1.485 MM'],
    ['MOTOR', '1,6 L / 4 ZYL.'],
    ['BAUZEIT', '1999-2006'],
  ];
  const dataLabels = technicalData.flatMap(([name, value], index) => {
    const center = 205 + 102 * index;
    return [label(name, center, 374, 6.4, 'center'), label(value, center, 387, 7.2, 'center')];
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="210mm" viewBox="0 0 594 420" role="img">
  <title>Volkswagen Golf IV Variant · 2000</title>
  <desc>Seitenansicht nach Outlines (https://getoutlines.com/blueprints/car/volkswagen/volkswagen-golf-variant-2000.gif). Länge 4.397 mm, Breite 1.735 mm, Höhe 1.485 mm, Radstand 2.515 mm. 1,6-Liter-Vierzylindermotor, Bauzeit der Modellreihe 1999–2006. Fahrzeugdaten nach Volkswagen (https://www.volkswagen-newsroom.com/de/fahrzeugdaten-golf-4-variant-steckbrief-19523).</desc>
  ${layer(0, [
    label('VOLKSWAGEN', 32, 34, 8.5, 'left', 2.8),
    headline('GOLF IV VARIANT', 43, { center: 297, y: 64, spacing: 7.6 }),
    `<g transform="translate(${vehicleX(0)} 130) scale(.546)">${drawing}</g>`,
    ...dataLabels,
  ], '#23394a')}
  ${layer(1, [
    label('TYP 1J / 2000', 562, 34, 8.5, 'right'),
    label('SEITENANSICHT', 32, 115, 6.4),
    ...dimension(rear, front, wheelbaseY, 'RADSTAND 2.515 MM'),
    ...dimension(tail, nose, overallLengthY, 'LÄNGE 4.397 MM'),
    label('TECHNISCHE', 44, 374, 7.2),
    label('DATEN', 44, 387, 7.2),
  ], '#9a4531')}
  ${layer(2, [
    path('M32 54H562', 0.6),
    path(`M${rear} 318V${wheelbaseY + 5} M${front} 318V${wheelbaseY + 5} M${tail} 339V${overallLengthY + 5} M${nose} 339V${overallLengthY + 5}`, 0.6),
    path('M32 365H562V403H32Z M154 365V403 M256 365V403 M358 365V403 M460 365V403', 0.6),
  ], '#4e716f')}
</svg>
`;
})();

const destination = join(__dirname, 'svg');
mkdirSync(destination, { recursive: true });
for (const [file, svg] of Object.entries({ monza, hockenheim, obscura: camera, kompass: compass, 'golf-variant': golfVariant })) {
  writeFileSync(join(destination, `${file}.svg`), svg);
}

const files = readdirSync(destination).filter((file) => file.endsWith('.svg')).sort();
const svgFiles = Object.fromEntries(files.map((file) => [file.slice(0, -4), readFileSync(join(destination, file), 'utf8')]));
writeFileSync(join(__dirname, 'svg-local.js'), `// Generated by draw-posters.cjs for preview and downloads.\nconst svgFiles = ${JSON.stringify(svgFiles, null, 2)};\n`);
