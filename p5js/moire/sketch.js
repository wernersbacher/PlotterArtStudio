// Moiré: zwei Sätze konzentrischer Kreise mit leicht versetzten Zentren,
// je in einer eigenen Ebene (= zwei Stifte). Die Überlagerung erzeugt Moiré-Muster.

plotSketch({
  name: 'moire',
  width: 200,
  height: 200,
  generate(plot, { random, TWO_PI }) {
    const cx = plot.w / 2;
    const cy = plot.h / 2;
    const spacing = 1.6;
    const maxR = Math.max(120, Math.max(plot.w, plot.h) * 0.6);
    const offset = random(6, 18);
    const angle = random(TWO_PI);

    const sets = [
      { layer: 'rot', color: '#d1495b', dx: Math.cos(angle) * offset, dy: Math.sin(angle) * offset },
      { layer: 'blau', color: '#1d3557', dx: -Math.cos(angle) * offset, dy: -Math.sin(angle) * offset },
    ];

    for (const s of sets) {
      plot.layer(s.layer, s.color);
      for (let r = spacing; r < maxR; r += spacing) {
        plot.circle(cx + s.dx, cy + s.dy, r);
      }
    }
  },
});
