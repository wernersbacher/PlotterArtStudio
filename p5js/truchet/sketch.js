// Truchet-Kacheln: jede Kachel enthält zwei Bündel von Viertelkreisen an
// gegenüberliegenden Ecken, zufällig gedreht. Daraus entstehen endlose Bänder.

plotSketch({
  name: 'truchet',
  width: 200,
  height: 200,
  generate(plot, { random, PI, HALF_PI }) {
    const { x0, y0, x1, y1 } = plot.clip;
    const w = x1 - x0;
    const h = y1 - y0;
    const s = Math.min(w, h) / 12;
    const cols = Math.floor(w / s + 1e-8);
    const rows = Math.floor(h / s + 1e-8);
    const left = x0 + (w - cols * s) / 2;
    const top = y0 + (h - rows * s) / 2;
    const bands = 4; // Linien pro Band
    const bandWidth = s * 0.38; // max. Radius muss < s·√2/2 bleiben, sonst berühren sich die Bündel

    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const x = left + i * s;
        const y = top + j * s;
        const flip = random() < 0.5;
        // Ecken (mit Startwinkel) für die beiden Viertelkreis-Bündel
        const corners = flip
          ? [[x, y, 0], [x + s, y + s, PI]]
          : [[x + s, y, HALF_PI], [x, y + s, -HALF_PI]];
        for (const [cx, cy, a] of corners) {
          for (let k = 0; k < bands; k++) {
            const r = s / 2 - bandWidth / 2 + (bandWidth * k) / (bands - 1);
            plot.arc(cx, cy, r, a, a + HALF_PI);
          }
        }
      }
    }
  },
});
