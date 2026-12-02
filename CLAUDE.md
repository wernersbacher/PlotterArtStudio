# part – Plotter Art

Projekt rund um Plotter Art: Linienbilder, die mit einem Stift auf Papier geplottet werden.

## Ansätze

- **Generativ / algorithmisch** – Bilder aus Code (z. B. Noise-Felder, Flow Fields, Geometrie, L-Systeme, Truchet-Kacheln).
- **Konvertiert aus Fotos** – Rasterbilder in plotbare Linien umwandeln (z. B. Hatching, Stippling/TSP-Art, Konturlinien, Squiggle-/Wellenlinien).
- **Punktgrafiken / Siebdruck-Optik** – Bilder aus Punkten, z. B. Halbton-Raster (Halftone) mit gedrehtem Raster pro Farbe wie beim Siebdruck, oder Stippling.
- Weitere Ansätze (Typografie, Daten-Visualisierung, Mischformen) sind ausdrücklich erwünscht.

## Hardware: Cricut Maker 4

- Gesteuert ausschließlich über **Cricut Design Space** (kein direktes G-Code/HPGL-Streaming).
- Workflow: Code erzeugt **SVG** → Import in Design Space → Ebenen-Operation auf **„Pen“/„Draw“** stellen → plotten.
- Zeichenfläche: ca. 11,5" × 11,5" (≈ 29 × 29 cm) auf der 12×12-Matte, ca. 11,5" × 23,5" auf der 12×24-Matte.
- Stifte: Cricut-Pens (verschiedene Strichstärken) oder Fremdstifte über Adapter.

## Konsequenzen für den Output

- **Nur Linien zählen.** Der Stift fährt die Pfade ab; Füllungen werden nicht gezeichnet. Flächen müssen als Schraffur o. ä. aus Linien aufgebaut werden.
- **SVG immer mit expliziten physischen Einheiten** (`width="…mm" height="…mm"` + passende `viewBox`), damit die Größe in Design Space stimmt.
- **Mehrfarbig = mehrere Ebenen/Gruppen**, je Stiftfarbe eine eigene Gruppe/Farbe, damit Design Space sie als getrennte Pen-Ebenen behandelt (Stiftwechsel dazwischen).
- **Pfadanzahl im Blick behalten** – sehr viele Einzelpfade machen Design Space langsam. Wo möglich, Liniensegmente zu längeren Polylines zusammenfassen und Duplikate/Mini-Segmente entfernen.
- Design Space bestimmt die Fahrreihenfolge selbst; Pfad-Optimierung im Code hilft daher v. a. bei der Pfadanzahl, nicht zwingend bei der Plotzeit.
- **Punkte:** Ein Pfad ohne Länge wird wahrscheinlich nicht gezeichnet. Ein Punkt wird daher als winziger Kreis oder kurzer Strich angelegt. Für unterschiedlich große Punkte (Halbton) füllt man größere Punkte mit konzentrischen Kreisen oder einer Spirale. Der kleinste Punkt entspricht etwa der Strichstärke des Stifts. Punktbilder haben schnell sehr viele Pfade (siehe oben), deshalb Rasterweite und Bildgröße bewusst wählen.
- Vor dem Export prüfen: keine Linien außerhalb des Zeichenbereichs, sinnvoller Rand für die Matte.

## Struktur

- `index.html` – Einstieg ins Plotter Studio. Die Bereiche **Generativ**, **Foto** und **Vintage** nutzen dieselbe Zeichenfläche und dieselben Papiermaße, Ränder und Stiftprofile. Die Toolbar-Einstellungen werden im Browser gespeichert. Die URL enthält das aktive Werkzeug und die Einstellungen. Fotos werden separat lokal gespeichert.
- `studio/i18n.js` – Sprachumschaltung Deutsch/Englisch. Die deutschen Texte sind die Schlüssel, `I18N.t('…')` liefert die Übersetzung aus dem `EN`-Wörterbuch (fehlt ein Eintrag, bleibt Deutsch). **Neue sichtbare Texte (auch Regler-Labels, Titel, Infos, Ebenennamen) dort mit englischer Übersetzung eintragen.** Die Sprache folgt dem Browser und lässt sich über die DE/EN-Auswahl oder `?lang=` umstellen.
- `README.md` – öffentliche Beschreibung auf Englisch.
- `studio/` – Navigation, Vorschau, Einstellungen und SVG-Export. Die Arbeitsoberfläche registriert die bestehenden Sketches und verwendet dieselben Foto- und Poster-Renderer wie die Einzelansichten. Die Anwendung lässt sich direkt aus dem Dateisystem öffnen. Generative Muster laden p5.js vom bestehenden CDN.

- `p5js/` – Sketches mit p5.js, **ein Unterordner pro Bild** (`index.html` + `sketch.js`). `p5js/index.html` verlinkt alle Sketches; neue Sketches dort eintragen.
- `p5js/_lib/plot.js` – gemeinsame Basis für alle Sketches:
  - Alle Koordinaten in **mm**. Geometrie wird als Polylines pro Ebene gesammelt (`plot.layer(name, farbe)` = ein Stift).
  - Primitive: `polyline`, `line`, `arc`, `circle`, `dot` (gefüllter Punkt als Spirale).
  - Alles wird automatisch auf den Rand (`margin`) zugeschnitten.
  - `plotSketch({ name, width, height, margin, penWidth, generate(plot, api, options) })` verbindet die Sketches mit p5. Die Einzelansicht übergibt die globale p5-API, das Studio eine p5-Instanz mit gebundenen Methoden. Taste `r` würfelt einen neuen Seed und `s` speichert ein SVG in Millimetern mit einer `<g>` pro Stiftfarbe.
- `p5js/_lib/foto.js` – Fotos als Vorlage (ohne p5): Laden per Dateiauswahl/Drag & Drop (unter `file://` geht Pixelzugriff auf per Pfad geladene Bilder nicht), Merken im localStorage, `PlotImage` (Abtasten in mm: `rgb`, `lum`, `cmyk`, gemittelt über Zellen), `preprocessImage` (Weichzeichnen, Graustufen, Helligkeit/Kontrast/Gamma, Posterisieren), `makeRng(seed)`.
- `p5js/foto/` – **eine Seite für alle Foto-Stile** (Ausnahme von „ein Ordner pro Bild“): Foto einmal laden; oben global Papierformat (A6/A5/A4/Quadrat/Matte/frei, Ausrichtung, beschneiden oder ganz zeigen), Stift-Vorlage (Strichbreite für alle Stile, `p.pen`) und Vorverarbeitung; je Stil Regler, Vorschau, Stiftlänge/Pfadzahl fürs gewählte Format und SVG-Export. Alle Einstellungen in der URL (`<bereich>.<key>=…`); pro Bereich benannte Presets im localStorage (`plot-foto-presets`), ↺ setzt einzelne Regler zurück. Neue Foto-Stile in `foto/stile.js` als Eintrag in `STILE` anlegen (Parameter deklarativ, `generate(plot, img, p, rng)`).
- p5.js kommt vom CDN (cdnjs, Version 1.9.4). Sketches lassen sich direkt per Doppelklick auf `index.html` öffnen, kein Server nötig.
- `p5js/perlen/perlen.js` – Bügelperlen-Look: Steckplatte (quadratisch/sechseckig), Perle als Ring mit Loch (Spirale). Enthält das generative Werkzeug `BEAD_TOOL` (mathematische Motive + Farbverläufe) und den Foto-Stil `BEAD_PHOTO_STYLE` (Palette aus dem Foto per k-means oder eigene Stiftfarben), der in `foto/stile.js` in `STILE` steht. Je Farbe eine Ebene `Stift n`.
- `vintage/` – eigenständige Poster-Vorschau ohne p5.js. `index.html` öffnet die Galerie mit Papierwahl, Format und Stiftprofil. Foto-Studio und Galerie teilen sich die Vorgaben aus `p5js/_lib/plot-settings.js`. Die Galerie passt die Strichbreite und bei Obscura auch die Schraffurdichte an und exportiert das gewählte Format in mm mit 1, 2 oder 3 Stiftfarben. `node vintage/draw-posters.cjs` setzt die Vorlagen aus `sources/` auf A4 und bündelt sie für die Offline-Galerie. `posters.js` führt die sichtbaren Motive und ihre Quellen. Die Papierstruktur ist Teil der HTML-Vorschau.
