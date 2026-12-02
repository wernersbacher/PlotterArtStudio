// Siebdruck / Halbton: zwei Farbebenen, jede als Punktraster mit eigenem
// Rasterwinkel (wie beim Druck). Die Punktgröße folgt einem Noise-Tonwertfeld.
// Größere Punkte werden als Spirale gefüllt (siehe Plot.dot).

plotSketch({
  name: 'siebdruck',
  width: 200,
  height: 200,
  penWidth: 0.4,
  usesPenWidth: true,
  generate(plot, { radians, noise, constrain, map }, { penWidth }) {
    const { x0, y0, x1, y1 } = plot.clip;
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    const spacing = 4; // Rasterweite in mm
    const maxR = spacing * 0.48;
    const pitch = penWidth; // Spiralabstand ≈ Strichbreite

    const inks = [
      { layer: 'orange', color: '#e4572e', angle: radians(15), off: 0 },
      { layer: 'blau', color: '#1d3557', angle: radians(75), off: 100 },
    ];

    for (const ink of inks) {
      plot.layer(ink.layer, ink.color);
      const ca = Math.cos(ink.angle);
      const sa = Math.sin(ink.angle);
      const half = Math.hypot(x1 - x0, y1 - y0) / 2;
      const n = Math.ceil(half / spacing);
      for (let i = -n; i <= n; i++) {
        for (let j = -n; j <= n; j++) {
          // Rastergitter drehen
          const u = i * spacing;
          const v = j * spacing;
          const x = cx + u * ca - v * sa;
          const y = cy + u * sa + v * ca;
          if (x < x0 + maxR || x > x1 - maxR || y < y0 + maxR || y > y1 - maxR) continue;

          // Tonwert 0..1 aus Noise, mit Kontrast
          const t = noise(x * 0.012 + ink.off, y * 0.012 + ink.off);
          const tone = constrain(map(t, 0.3, 0.7, 0, 1), 0, 1);
          // Fläche proportional zum Tonwert -> Radius ~ sqrt
          const r = maxR * Math.sqrt(tone);
          if (r < 0.25) continue;
          plot.dot(x, y, r, pitch);
        }
      }
    }
  },
});
