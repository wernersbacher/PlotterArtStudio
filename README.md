# Plotter Art Studio

A browser-based studio for **pen plotter art**: generative patterns, photo-to-line conversions and vintage posters, exported as SVG files with real millimetre dimensions.

It was built for the **Cricut Maker 4** (drawing with pens through Cricut Design Space), but the SVGs work with any pen plotter that accepts SVG input (AxiDraw, iDraw, vpype pipelines, …).

**Live demo:** https://wernersbacher.github.io/PlotterArtStudio/

The interface is available in **English and German**. The language follows your browser and can be switched with the `EN`/`DE` selector in the toolbar (or with `?lang=en` / `?lang=de` in the URL).

## Features

### Generative patterns
Truchet tiles, flow fields, interference waves, text relief, moiré, screen-print halftones, an island atlas (topographic nautical chart), fuse-bead motifs (stars, hearts, mandalas, pixel sprites filled with colour gradients on a square or hexagonal pegboard) and circuit boards drawn from open KiCad layouts. Every pattern is seeded: press **R** to roll a new variation.

### Photo styles
Load a photo (file picker or drag & drop) and turn it into plottable lines:

- Screen print / halftone (CMYK, rotated screens, spiral-filled dots)
- Wave lines
- Cross-hatching
- Flow lines / blossom rings
- Area patterns (tone levels filled with hatching, waves, spirals, Truchet tiles, …)
- Stippling / TSP line
- String art (nails on a circle or freely placed)
- Growing contours
- Edge detection (Canny)
- Fuse beads (photo reduced to a few bead colours, one pen each)

Each style comes with preprocessing (blur, brightness, contrast, gamma, posterization), optional colour separations with offset per layer, named presets and a side-by-side style comparison.

### Vintage posters
Historical motifs (race circuits, a camera obscura plate, a compass rose, a car side view) set for paper and pen, with a preview on vintage paper and export for 1, 2 or 3 pen colours.

### Shared for all sections
- Paper sizes (A6, A5, A4, 20×20 cm, full 12×12 mat or custom), orientation and margin
- Pen profiles (Cricut pens, fineliners, gel and felt pens or a custom width), so the preview shows the real line width
- Plot statistics: number of paths, pen colours and drawing length per colour
- Export as one layered SVG, one single-layer SVG, or one SVG per colour (ZIP)
- All settings live in the URL, so a link reproduces the exact drawing. Photos are only stored locally in your browser and never uploaded.

## Getting started

No build step and no server needed:

1. Clone the repository.
2. Open `index.html` in a browser (double-click works, `file://` is fine).

Generative patterns load [p5.js](https://p5js.org/) 1.9.4 from cdnjs, so they need an internet connection on first use.

## Plotting with a Cricut

1. Export the SVG from the studio.
2. Import it into Cricut Design Space. The size is preserved because the SVG uses `mm` units.
3. Set the operation of each layer to **Pen / Draw**.
4. Each pen colour is a separate group, so Design Space treats it as its own pen layer and pauses for a pen change.

Tips:
- Only lines are drawn. Fills are ignored, so areas are built from hatching, spirals or dots.
- Many tiny paths slow down Design Space. Watch the path count in the plot statistics, and choose grid spacing and paper size deliberately for dot-based styles.
- The drawing area is about 29 × 29 cm on the 12×12 mat and 29 × 59 cm on the 12×24 mat. The status bar warns when the page does not fit.

## Project structure

| Path | Contents |
| --- | --- |
| `index.html`, `studio/` | The Plotter Studio app: navigation, preview, settings, SVG export and localization (`studio/i18n.js`) |
| `p5js/_lib/` | Shared code: `plot.js` (geometry in mm, layers, SVG output), `foto.js` (image sampling and preprocessing), parameter controls and paper/pen presets |
| `p5js/<sketch>/` | One folder per generative pattern; most also work as a standalone p5.js page |
| `p5js/foto/` | Photo styles (`stile.js`) and a standalone photo page |
| `vintage/` | Poster gallery, poster renderer and the source SVGs |

### Adding things

- **A generative pattern:** create `p5js/<name>/sketch.js` using `plotSketch({ name, width, height, margin, generate(plot, api, options) })`, add it to `p5js/index.html`, then register it in `index.html` and in the `generative` list in `studio/app.js`.
- **A photo style:** add an entry to `STILE` in `p5js/foto/stile.js` with declarative `params` and a `generate(plot, img, p, rng)` function. The controls, URL parameters and presets are created automatically.
- **Translations:** the German UI strings are the keys. Add the English text for any new label to the `EN` dictionary in `studio/i18n.js`. Missing entries fall back to German.

The code and comments are mostly written in German.

## License

MIT with an attribution requirement: you may use, modify and share the code, but any public use or derived work must visibly credit the author with a link to https://github.com/wernersbacher. See [LICENSE](LICENSE) for the full text. Third-party content (KiCad board data, poster source material, p5.js) keeps its own license.

## Credits

- Circuit boards are generated from open KiCad projects. The studio links each original file and its licence (BSD-2-Clause, MIT).
- The vintage motifs are based on public sources that are linked in the studio under **Source material**.
- Generative sketches use [p5.js](https://p5js.org/).
