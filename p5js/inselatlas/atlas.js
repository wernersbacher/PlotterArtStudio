const ATLAS_FRAME = 12;
const ATLAS_RELIEF = '#947454';
const ATLAS_SEA = '#284f5b';

const ISLAND_ATLAS = {
  id: 'inselatlas',
  title: 'Inselatlas',
  icon: '⌁',
  info: 'Eine topografische Seekarte mit Buchten, Schären und optionalen Fährlinien.',
  params: [
    { key: 'islands', type: 'select', label: 'Hauptinseln', value: 3, options: Array.from({ length: 7 }, (_, i) => [i + 1, i + 1]) },
    { key: 'roughness', type: 'range', label: 'Zerklüftung', value: 65, min: 0, max: 100, step: 1, unit: '%' },
    { key: 'spacing', type: 'range', label: 'Höhenintervall', value: 3.2, min: 1.5, max: 6, step: 0.1 },
    { key: 'ferries', type: 'check', label: 'Fährlinien zeichnen', value: true },
  ],
  render: renderIslandAtlas,
};

let atlasGeometry;
let atlasGeometryKey;

function renderIslandAtlas(page, seed, { islands: count, roughness, spacing, ferries }) {
  const { width, height, margin } = page;
  const innerWidth = width - 2 * margin;
  const innerHeight = height - 2 * margin;
  const short = Math.min(innerWidth, innerHeight);
  const mapWidth = Math.min(innerWidth, 2 * short);
  const mapHeight = Math.min(innerHeight, 2 * short);
  // Das Gelände behält seinen Maßstab relativ zur kurzen Kartenseite.
  const scale = short / 166;
  const chart = { width: mapWidth / scale + 2 * ATLAS_FRAME, height: mapHeight / scale + 2 * ATLAS_FRAME };
  chart.compass = [chart.width - 36, 40];

  const key = JSON.stringify([chart.width, chart.height, seed, count, roughness]);
  if (key !== atlasGeometryKey) {
    const islands = placeIslands(count, roughness / 100, makeRng(seed), chart);
    atlasGeometry = { islands, routes: ferryRoutes(islands, chart.compass) };
    atlasGeometryKey = key;
  }
  const drawing = createAtlas({ spacing, ferries }, atlasGeometry, chart);
  const plot = new Plot(width, height, margin);
  const left = (width - mapWidth) / 2;
  const top = (height - mapHeight) / 2;
  for (const { name, color, paths } of drawing.layers.values()) {
    if (!paths.length) continue;
    plot.layer(name, color);
    for (const path of paths) {
      plot.polyline(path.map(([x, y]) => [
        Math.min(width - margin, Math.max(margin, left + (x - ATLAS_FRAME) * scale)),
        Math.min(height - margin, Math.max(margin, top + (y - ATLAS_FRAME) * scale)),
      ]));
    }
  }
  return plot;
}

function createAtlas({ spacing, ferries }, { islands, routes }, chart) {
  const plot = new Plot(chart.width, chart.height, ATLAS_FRAME);

  plot.layer('hoehenlinien', ATLAS_RELIEF);
  for (const island of islands) {
    for (let level = spacing; level < island.terrain.peak * island.scale; level += spacing) {
      for (const line of terrainContours(island.terrain, level / island.scale)) {
        if (ringArea(line) * island.scale ** 2 >= 1.8) plot.polyline(line.map(island.project), true);
      }
    }
  }

  plot.layer('kuesten-und-seekarte', ATLAS_SEA);
  for (const { rings } of islands) {
    for (const ring of rings) plot.polyline(ring, true);
  }
  drawAtlasFrame(plot, chart);
  drawAtlasSymbol(plot, ATLAS_SYMBOLS.compass, chart.compass, 0, 0.68);
  const served = new Set();
  for (const { from, to, start, end, distance } of routes) {
    const angle = Math.atan2(end[1] - start[1], end[0] - start[0]);
    drawAtlasSymbol(plot, ATLAS_SYMBOLS.pier, start, angle, 0.72);
    drawAtlasSymbol(plot, ATLAS_SYMBOLS.pier, end, angle + Math.PI, 0.72);
    served.add(from);
    served.add(to);
    if (ferries) drawFerryDashes(plot, start, end, distance);
  }
  for (const island of islands) {
    if (served.has(island)) continue;
    const tip = island.coast.reduce((east, point) => point[0] > east[0] ? point : east);
    drawAtlasSymbol(plot, ATLAS_SYMBOLS.pier, tip, 0, 0.72);
  }

  drawLighthouse(plot, islands, routes, chart);
  return plot;
}

function placeIslands(count, roughness, rng, { width, height, compass: [cx, cy] }) {
  const radii = [46, 34, 25, 20, 17, 14, 11];
  const strike = (0.25 + rng() * 0.88) * (rng() < 0.5 ? -1 : 1);
  const islands = [];
  for (const size of radii.slice(0, count)) {
    const terrain = islandTerrain(size * (0.92 + rng() * 0.16), roughness, rng);
    const coastlines = terrainContours(terrain, 0)
      .map(ring => ({ ring, area: ringArea(ring) }))
      .filter(({ area }) => area >= 1.5)
      .sort((a, b) => b.area - a.area);
    const angle = strike + (rng() - 0.5) * 0.6 + (rng() < 0.5 ? Math.PI : 0);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const rotate = ([x, y]) => [x * cos - y * sin, x * sin + y * cos];
    const rings = coastlines.map(({ ring }) => ring.map(rotate));
    const points = rings.flat();
    const samples = rings.flatMap(ring => ring.filter((_, i) => i % 3 === 0));
    const left = Math.min(...points.map(([x]) => x));
    const right = Math.max(...points.map(([x]) => x));
    const top = Math.min(...points.map(([, y]) => y));
    const bottom = Math.max(...points.map(([, y]) => y));
    let best;
    for (const scale of [1, 0.82, 0.64, 0.46, 0.32]) {
      const pad = ATLAS_FRAME + 7;
      const x0 = pad - left * scale;
      const y0 = pad - top * scale;
      const w = width - 2 * pad - (right - left) * scale;
      const h = height - 2 * pad - (bottom - top) * scale;
      if (w < 0 || h < 0) continue;
      const outline = samples.map(([x, y]) => [x * scale, y * scale]);
      for (let attempt = 0; attempt < 110; attempt++) {
        const x = x0 + rng() * w;
        const y = y0 + rng() * h;
        const box = [x + left * scale, y + top * scale, x + right * scale, y + bottom * scale];
        if (boxesDistance(box, [cx - 9, cy - 13, cx + 9, cy + 7]) < 3) continue;
        let gap = Infinity;
        for (const island of islands) {
          const boxGap = boxesDistance(box, island.box);
          if (boxGap >= gap) continue;
          const closest = boxGap < 25 ? outlineDistance(outline, x, y, island) : boxGap;
          gap = Math.min(gap, closest);
          if (gap < 6.5) break;
        }
        if (gap < 6.5) continue;
        const score = islands.length
          ? rng() * 8 - Math.abs(gap - 11) - Math.hypot(x - (width / 2 - 4), y - height / 2) * 0.057
          : rng() * 9 - Math.hypot(x - (width / 2 - 10), y - (height / 2 + 1)) * 0.62;
        if (!best || score > best.score) best = { x, y, scale, score, box, outline };
      }
      if (best) break;
    }

    const { x, y, scale, box, outline } = best;
    const translate = ([dx, dy]) => [x + dx, y + dy];
    const placed = rings.map(ring => ring.map(([a, b]) => [x + a * scale, y + b * scale]));
    islands.push({
      center: [x, y], scale, box, outline: outline.map(translate), terrain,
      coast: placed[0], rings: placed,
      project(point) {
        const [a, b] = rotate(point);
        return [x + a * scale, y + b * scale];
      },
    });
  }
  return islands;
}

function boxesDistance([ax0, ay0, ax1, ay1], [bx0, by0, bx1, by1]) {
  return Math.hypot(Math.max(0, ax0 - bx1, bx0 - ax1), Math.max(0, ay0 - by1, by0 - ay1));
}

function outlineDistance(points, x, y, island) {
  if (pointInRing([x, y], island.coast)) return 0;
  let closest = 28 ** 2;
  for (const [px, py] of points) {
    for (const [ox, oy] of island.outline) {
      const dx = x + px - ox;
      if (dx * dx >= closest) continue;
      closest = Math.min(closest, dx * dx + (y + py - oy) ** 2);
    }
    if (closest < 6.5 ** 2) break;
  }
  return Math.sqrt(closest);
}

function pointInRing([x, y], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < xi + (xj - xi) * (y - yi) / (yj - yi)) inside = !inside;
  }
  return inside;
}

function ferryRoutes(islands, compass) {
  const candidates = [];
  for (const [index, from] of islands.entries()) {
    for (const to of islands.slice(index + 1)) {
      const connections = [];
      for (let i = 0; i < from.coast.length; i += 5) {
        const start = from.coast[i];
        for (let j = 0; j < to.coast.length; j += 5) {
          const end = to.coast[j];
          const squared = (start[0] - end[0]) ** 2 + (start[1] - end[1]) ** 2;
          if (squared >= 8.6 ** 2) connections.push({ start, end, squared });
        }
      }
      connections.sort((a, b) => a.squared - b.squared);
      const limit = (Math.sqrt(connections[0]?.squared) + 17) ** 2;
      for (const { start, end, squared } of connections) {
        if (squared > limit) break;
        if (distanceToSegment(compass, start, end) < 13 || !crossesWater(start, end, islands)) continue;
        candidates.push({ from, to, start, end, distance: Math.sqrt(squared) });
        break;
      }
    }
  }
  candidates.sort((a, b) => a.distance - b.distance);

  const routes = [];
  const groups = new Map(islands.map(island => [island, island]));
  for (const route of candidates) {
    const fromGroup = groups.get(route.from);
    const toGroup = groups.get(route.to);
    if (fromGroup === toGroup) continue;
    const sharesPort = routes.some(existing => [existing.start, existing.end].some(([x, y]) =>
      Math.hypot(x - route.start[0], y - route.start[1]) < 4.5 ||
      Math.hypot(x - route.end[0], y - route.end[1]) < 4.5));
    if (sharesPort) continue;
    routes.push(route);
    for (const [island, group] of groups) {
      if (group === toGroup) groups.set(island, fromGroup);
    }
  }
  return routes;
}

function crossesWater([x0, y0], [x1, y1], islands) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const left = Math.min(x0, x1);
  const right = Math.max(x0, x1);
  const top = Math.min(y0, y1);
  const bottom = Math.max(y0, y1);
  const midpoint = [(x0 + x1) / 2, (y0 + y1) / 2];
  for (const { box, rings } of islands) {
    if (left > box[2] || right < box[0] || top > box[3] || bottom < box[1]) continue;
    for (const ring of rings) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [ax, ay] = ring[j];
        const [bx, by] = ring[i];
        if ((ax < left && bx < left) || (ax > right && bx > right) ||
            (ay < top && by < top) || (ay > bottom && by > bottom)) continue;
        const sx = bx - ax;
        const sy = by - ay;
        const cross = dx * sy - dy * sx;
        if (Math.abs(cross) < 1e-10) continue;
        const fraction = ((ax - x0) * sy - (ay - y0) * sx) / cross;
        // Die Route darf an ihren Liegeplätzen die Küste berühren.
        if (fraction <= 0.0001 || fraction >= 0.9999) continue;
        const shoreFraction = ((ax - x0) * dy - (ay - y0) * dx) / cross;
        if (shoreFraction >= 0 && shoreFraction <= 1) return false;
      }
      if (pointInRing(midpoint, ring)) return false;
    }
  }
  return true;
}

function distanceToSegment([x, y], [x0, y0], [x1, y1]) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const fraction = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - x0 - fraction * dx, y - y0 - fraction * dy);
}

function drawFerryDashes(plot, [x0, y0], [x1, y1], distance) {
  const ux = (x1 - x0) / distance;
  const uy = (y1 - y0) / distance;
  const usable = distance - 8;
  const count = Math.max(1, Math.floor((usable + 1.8) / 4.2));
  const length = Math.min(2.4, usable);
  const start = (distance - (count - 1) * 4.2 - length) / 2;
  for (let i = 0; i < count; i++) {
    const offset = start + i * 4.2;
    const x = x0 + offset * ux;
    const y = y0 + offset * uy;
    plot.line(x, y, x + length * ux, y + length * uy);
  }
}

function drawLighthouse(plot, islands, routes, { width, height, compass }) {
  const { center: [cx, cy], coast } = islands[0];
  const headlands = coast.filter((_, i) => i % 4 === 0).sort((a, b) =>
    Math.hypot(b[0] - cx, b[1] - cy) - Math.hypot(a[0] - cx, a[1] - cy));
  for (const shore of headlands) {
    const [sx, sy] = shore;
    const length = Math.hypot(sx - cx, sy - cy);
    const dx = (sx - cx) / length;
    const dy = (sy - cy) / length;
    const x = sx + 5.1 * dx;
    const y = sy + 5.1 * dy;
    if (x < 17 || x > width - 17 || y < 17 || y > height - 17) continue;
    if (Math.hypot(x - compass[0], y - compass[1]) < 15) continue;
    if (routes.some(route => distanceToSegment([x, y], route.start, route.end) < 4.5)) continue;
    if (!crossesWater(shore, [x, y], islands)) continue;
    if (islands.some(({ outline }) => outline.some(([ox, oy]) => Math.hypot(x - ox, y - oy) < 2.7))) continue;
    plot.line(sx, sy, sx + 2.6 * dx, sy + 2.6 * dy);
    drawAtlasSymbol(plot, ATLAS_SYMBOLS.lighthouse, [x, y], 0, 0.63);
    break;
  }
}

function drawAtlasSymbol(plot, symbol, [x, y], angle = 0, scale = 1) {
  const right = Math.cos(angle) * scale;
  const down = Math.sin(angle) * scale;
  for (const path of symbol) {
    plot.polyline(path.map(([dx, dy]) => [x + dx * right - dy * down, y + dx * down + dy * right]));
  }
}

function drawAtlasFrame(plot, { width, height }) {
  const left = ATLAS_FRAME;
  const top = ATLAS_FRAME;
  const right = width - ATLAS_FRAME;
  const bottom = height - ATLAS_FRAME;
  plot.polyline([[left, top], [right, top], [right, bottom], [left, bottom]], true);
  for (let x = 40; x < right; x += 30) {
    const tick = (x - 40) % 60 === 0 ? 2.1 : 1;
    plot.line(x, top, x, top + tick);
    plot.line(x, bottom, x, bottom - tick);
  }
  for (let y = 35; y < bottom; y += 30) {
    const tick = (y - 35) % 60 === 0 ? 2.1 : 1;
    plot.line(left, y, left + tick, y);
    plot.line(right, y, right - tick, y);
  }
}
