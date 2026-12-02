// Siebdruck mit dickem Filzstift: wie "siebdruck", aber jeder Punkt ist nur
// ein kleiner Kreis (oder ein Antippen). Weil der Stift dick ist, wird der Kreis
// automatisch voll. Ergebnis: wenige Punkte pro Pfad, kleine SVG, schneller Plot.
//
// Punktgröße auf Papier:
//   Antippen (Mini-Kreis)    -> Durchmesser ≈ PEN
//   Kreis mit Radius rc      -> Durchmesser ≈ 2·rc + PEN (voll, solange rc ≤ PEN/2)
// Größte Punkte also ≈ 2·PEN Durchmesser. Hellere Töne als ein Antippen werden
// durch zufälliges Weglassen von Punkten erzeugt (Fläche bleibt im Mittel richtig).

const PEN = 1.5; // Strichbreite des Filzstifts in mm – am besten mit Testpunkten nachmessen!

plotSketch({
  name: 'siebdruck-filz',
  width: 200,
  height: 200,
  penWidth: PEN,
  usesPenWidth: true,
  generate(plot, { radians, noise, constrain, map, random }, { penWidth }) {
    const { x0, y0, x1, y1 } = plot.clip;
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    const maxR = penWidth; // größter Punktradius auf Papier
    const minR = penWidth / 2; // Radius beim Antippen
    const spacing = Math.max(PEN, maxR) * 2 * 1.05;

    const inks = [
      { layer: 'orange', color: '#e4572e', angle: radians(15), off: 0 },
      { layer: 'blau', color: '#1d3557', angle: radians(75), off: 100 },
    ];

    for (const ink of inks) {
      plot.layer(ink.layer, ink.color);
      const ca = Math.cos(ink.angle);
      const sa = Math.sin(ink.angle);
      const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 2 / spacing);
      for (let i = -n; i <= n; i++) {
        for (let j = -n; j <= n; j++) {
          const u = i * spacing;
          const v = j * spacing;
          const x = cx + u * ca - v * sa;
          const y = cy + u * sa + v * ca;
          if (x < x0 + maxR || x > x1 - maxR || y < y0 + maxR || y > y1 - maxR) continue;

          const t = noise(x * 0.012 + ink.off, y * 0.012 + ink.off);
          const tone = constrain(map(t, 0.3, 0.7, 0, 1), 0, 1);
          const r = maxR * Math.sqrt(tone); // gewünschter Punktradius auf Papier

          if (r < minR) {
            // Kleiner als ein Antippen: mit passender Wahrscheinlichkeit antippen
            if (random() < (r / minR) ** 2) plot.circle(x, y, 0.15);
          } else {
            plot.circle(x, y, Math.max(r - minR, 0.15));
          }
        }
      }
    }
  },
});
