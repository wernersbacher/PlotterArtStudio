// Wellen: waagerechte Linien, die von mehreren "Steinwurf"-Zentren
// ringförmig ausgelenkt werden. Die Überlagerung ergibt Interferenzmuster.

plotSketch({
  name: 'wellen',
  width: 200,
  height: 200,
  generate(plot, { random, floor }) {
    const { x0, y0, x1, y1 } = plot.clip;
    const lines = 90;
    const gap = (y1 - y0) / lines;

    const centers = [];
    const n = floor(random(2, 5));
    for (let i = 0; i < n; i++) {
      centers.push({
        x: random(x0, x1),
        y: random(y0, y1),
        freq: random(0.15, 0.35), // Wellenlänge
        amp: random(1.5, 3.5), // Auslenkung in mm
        fall: random(30, 70), // wie schnell die Welle abklingt
      });
    }

    for (let j = 0; j <= lines; j++) {
      const y = y0 + j * gap;
      const pts = [];
      for (let x = x0; x <= x1; x += 0.5) {
        let dy = 0;
        for (const c of centers) {
          const d = Math.hypot(x - c.x, y - c.y);
          dy += Math.sin(d * c.freq) * c.amp * Math.exp(-d / c.fall);
        }
        pts.push([x, y + dy]);
      }
      plot.polyline(pts);
    }
  },
});
