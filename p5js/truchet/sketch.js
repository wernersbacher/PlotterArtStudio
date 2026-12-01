// Truchet-Kacheln: jede Kachel enthält zwei Bündel von Viertelkreisen an
// gegenüberliegenden Ecken, zufällig gedreht. Daraus entstehen endlose Bänder.

plotSketch({
  name: 'truchet',
  width: 200,
  height: 200,
  generate(plot) {
    const { x0, y0, x1, y1 } = plot.clip;
    const cols = 12;
    const s = (x1 - x0) / cols;
    const rows = Math.floor((y1 - y0) / s);
    const bands = 4; // Linien pro Band
    const bandWidth = s * 0.38; // max. Radius muss < s·√2/2 bleiben, sonst berühren sich die Bündel

    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const x = x0 + i * s;
        const y = y0 + j * s;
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
