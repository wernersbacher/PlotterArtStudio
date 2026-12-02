// Sprachumschaltung für das Plotter Studio (Deutsch/Englisch).
// Die deutschen Texte im Code sind die Schlüssel; EN liefert die Übersetzung.
// Fehlt ein Eintrag, bleibt der deutsche Text stehen.
const I18N = (() => {
  const storageKey = 'plotter-studio-lang';
  const supported = ['de', 'en'];
  const requested = new URLSearchParams(location.search).get('lang');
  let stored;
  try { stored = localStorage.getItem(storageKey); } catch {}
  const browser = (navigator.language || '').toLowerCase().startsWith('de') ? 'de' : 'en';
  const lang = supported.includes(requested) ? requested : supported.includes(stored) ? stored : browser;
  if (supported.includes(requested)) {
    try { localStorage.setItem(storageKey, requested); } catch {}
  }

  const EN = {
    // Toolbar, Arbeitsfläche, Inspector
    'Globale Plotter-Einstellungen': 'Global plotter settings',
    'Format': 'Format',
    'Ausrichtung': 'Orientation',
    'Hochformat': 'Portrait',
    'Querformat': 'Landscape',
    'Breite': 'Width',
    'Höhe': 'Height',
    'Rand': 'Margin',
    'Stift': 'Pen',
    'Strichbreite': 'Line width',
    'Stiftfarben': 'Pen colors',
    'Farben der Stifte': 'Pen colors',
    'Sprache': 'Language',
    'Export-Einstellungen': 'Export settings',
    'Farbebenen': 'Color layers',
    'Eine SVG mit Farbebenen': 'One SVG with color layers',
    'Eine SVG mit einer Zeichenebene': 'One SVG with a single drawing layer',
    'Je Farbe eine SVG (ZIP)': 'One SVG per color (ZIP)',
    'SVG exportieren': 'Export SVG',
    'Werkzeugbibliothek': 'Tool library',
    'Bereiche': 'Sections',
    'Muster': 'Patterns',
    'Plotter-Vorschau': 'Plotter preview',
    'Nägel bearbeiten': 'Edit nails',
    'Bearbeitung beenden': 'Finish editing',
    'Nagel hinzufügen': 'Add nail',
    'Ausgewählten Nagel entfernen': 'Remove selected nail',
    'Entfernen': 'Remove',
    'Fotoansicht': 'Photo view',
    'Plot': 'Plot',
    'Plot mit Foto': 'Plot with photo',
    'Vorverarbeitetes Foto': 'Preprocessed photo',
    'Randhilfen': 'Margin guides',
    'Nägel auf dem Blatt': 'Nails on the sheet',
    'Zoom': 'Zoom',
    'Einpassen': 'Fit',
    'Werkzeugeinstellungen': 'Tool settings',
    'Plot-Daten': 'Plot data',
    'Foto-Stile vergleichen': 'Compare photo styles',
    'Schließen': 'Close',
    'Für das Plotter Studio muss JavaScript aktiviert sein.': 'Plotter Studio requires JavaScript.',

    // Bereiche
    'Generativ': 'Generative',
    'Foto': 'Photo',
    'Vintage': 'Vintage',
    'Foto-Stile': 'Photo styles',
    'Motive': 'Motifs',

    // Inspector-Abschnitte
    'Variation': 'Variation',
    'Seed': 'Seed',
    'Tastenkürzel R': 'Shortcut R',
    'Neu würfeln': 'Reroll',
    'Relieftext': 'Relief text',
    'Musterregler': 'Pattern controls',
    'Foto öffnen …': 'Open photo …',
    'Druckreihenfolge': 'Plot order',
    'Von oben nach unten plotten.': 'Plot from top to bottom.',
    'Vorverarbeitung': 'Preprocessing',
    'Stilregler': 'Style controls',
    'Stile vergleichen': 'Compare styles',
    'Feineinstellungen': 'Fine tuning',
    'Farbauszüge & Versatz': 'Color separations & offset',
    'Bildausschnitt': 'Image crop',
    'Zeichenfläche füllen': 'Fill drawing area',
    'Ganzes Foto zeigen': 'Show whole photo',
    'Seitenformat ans Foto anpassen': 'Match page size to photo',
    'An': 'On',
    'Aus': 'Off',
    'Ausgabe': 'Output',
    '1 Stift': '1 pen',
    '2 Stifte': '2 pens',
    '3 Stifte': '3 pens',
    'Papiervorschau': 'Paper preview',
    'Weiß': 'White',
    'Feine Schrift kann bei dieser Kombination zulaufen.': 'Fine lettering may bleed together with this combination.',
    'Quellvorlagen': 'Source material',
    'Nagelanordnung': 'Nail layout',
    'Kreis': 'Circle',
    'Frei auf dem Blatt': 'Free on the sheet',
    'Kreis übernehmen': 'Copy circle',
    '1 Nagel': '1 nail',
    '{n} Nägel': '{n} nails',
    'Klicken setzt einen Nagel, Ziehen verschiebt ihn.': 'Click to place a nail, drag to move it.',
    'Zum Zeichnen sind mindestens zwei Nägel nötig.': 'Drawing needs at least two nails.',
    'Farbe für Stift {n}': 'Color for pen {n}',
    'Nagel {n}': 'Nail {n}',
    'Pfade und Formen': 'Paths and shapes',
    'Zeichenlänge': 'Drawing length',
    '{n} Pfade': '{n} paths',
    '{label} nach oben': 'Move {label} up',
    '{label} nach unten': 'Move {label} down',
    'Freie Größe': 'Custom size',
    'Matte 12×12': '12×12 mat',
    'Matte 12×24': '12×24 mat',
    'Außerhalb der Cricut-Zeichenfläche': 'Outside the Cricut drawing area',
    '{width} × {height} mm · Stift {nib} mm · {mat}': '{width} × {height} mm · pen {nib} mm · {mat}',
    'Foto auf das Blatt ziehen oder eine Datei auswählen.': 'Drag a photo onto the sheet or choose a file.',
    '„{name}“ konnte nicht als Bild geöffnet werden.': '“{name}” could not be opened as an image.',
    'Zeichenwerkzeuge werden geladen …': 'Loading drawing tools …',
    'Erneut versuchen': 'Try again',
    'Plotter-Vorschau · {title}': 'Plotter preview · {title}',
    'Vorschau der Foto-Vorverarbeitung': 'Preview of the photo preprocessing',
    'Keine Farbebenen zum Exportieren.': 'No color layers to export.',
    'p5.js konnte nicht geladen werden.': 'p5.js could not be loaded.',

    // Regler und Presets
    'Preset': 'Preset',
    'Preset …': 'Preset …',
    'speichern': 'save',
    'löschen': 'delete',
    'würfeln': 'roll',
    'alle zurücksetzen': 'reset all',
    'Standard: {value}': 'Default: {value}',
    '{label} zurücksetzen': 'Reset {label}',
    'Name für das Preset:': 'Preset name:',
    'Preset „{name}“ überschreiben?': 'Overwrite preset “{name}”?',
    'Preset „{name}“ löschen?': 'Delete preset “{name}”?',
    'Preset konnte nicht gespeichert werden: {message}': 'Preset could not be saved: {message}',

    // Papier und Stifte
    '20×20 cm': '20×20 cm',
    'Matte 12×12 (voll)': '12×12 mat (full)',
    'Cricut Extra Fine Point (0,3)': 'Cricut Extra Fine Point (0.3)',
    'Cricut Fine Point (0,4)': 'Cricut Fine Point (0.4)',
    'Cricut Medium Point (1,0)': 'Cricut Medium Point (1.0)',
    'Fineliner 0,1': 'Fineliner 0.1',
    'Fineliner 0,2': 'Fineliner 0.2',
    'Fineliner 0,3': 'Fineliner 0.3',
    'Fineliner 0,5': 'Fineliner 0.5',
    'Fineliner 0,8': 'Fineliner 0.8',
    'Gelstift 0,5': 'Gel pen 0.5',
    'Filzstift dick (1,5)': 'Thick felt pen (1.5)',
    'eigene Breite': 'custom width',

    // Generative Muster
    'Truchet-Kacheln': 'Truchet tiles',
    'Gedrehte Viertelkreise bilden ineinanderlaufende Bänder.': 'Rotated quarter circles form interlocking bands.',
    'Strömungsfeld': 'Flow field',
    'Linien folgen einem Strömungsfeld und halten dabei Abstand voneinander.': 'Lines follow a flow field while keeping their distance from each other.',
    'Interferenzwellen': 'Interference waves',
    'Mehrere Wellenzentren lenken horizontale Linien aus.': 'Several wave centers deflect horizontal lines.',
    'Textrelief': 'Text relief',
    'Wellenlinien heben den Text als Relief aus dem Papier.': 'Wavy lines lift the text off the paper as a relief.',
    'Moiré': 'Moiré',
    'Versetzte Kreise in zwei Farben überlagern sich zu einem Moiré-Muster.': 'Offset circles in two colors overlap into a moiré pattern.',
    'Siebdruck': 'Screen print',
    'Zwei gedrehte Raster aus spiralgefüllten Halbtonpunkten.': 'Two rotated screens of spiral-filled halftone dots.',
    'Siebdruck · Filzstift': 'Screen print · felt pen',
    'Halbtonpunkte als kleine Kreise. Für volle Punkte eignet sich das Profil „Filzstift dick (1,5)“.': 'Halftone dots as small circles. For solid dots, use the “Thick felt pen (1.5)” profile.',
    'Leiterplatte (PCB)': 'Circuit board (PCB)',
    'Offene KiCad-Layouts mit Original-Leiterbahnen, Bauteilkonturen und Anschlüssen als Plotterzeichnung.': 'Open KiCad layouts with their original traces, component outlines and pads as a plotter drawing.',
    'Platinenansicht': 'Board view',
    'Platine': 'Board',
    'Tastatur auf USB': 'keyboard to USB',
    'ESP32-Entwicklungsboard': 'ESP32 development board',
    'Kupferlagen': 'Copper layers',
    'Vorder- und Rückseite': 'Front and back',
    'Vorderseite': 'Front',
    'Rückseite': 'Back',
    'Darstellung': 'Detail',
    'Aufgeräumt': 'Clean',
    'Alle Details': 'All details',
    'Bauteilkonturen und Beschriftung': 'Component outlines and labels',
    'Poster mit Bemaßung': 'Poster with dimensions',
    'Kupfer vorn': 'Front copper',
    'Kupfer hinten': 'Back copper',
    'Kontur und Kontakte': 'Outline and pads',
    'Posterschrift und Maßlinien': 'Poster lettering and dimension lines',
    'KiCad-Original': 'Original KiCad file',
    'Inselatlas': 'Island atlas',
    'Eine topografische Seekarte mit Buchten, Schären und optionalen Fährlinien.': 'A topographic nautical chart with bays, skerries and optional ferry routes.',
    'Hauptinseln': 'Main islands',
    'Zerklüftung': 'Ruggedness',
    'Höhenintervall': 'Contour interval',
    'Fährlinien zeichnen': 'Draw ferry routes',

    // Foto-Stile
    'Siebdruck / Halbton': 'Screen print / halftone',
    'Farbauszüge als Punktraster mit gedrehtem Rasterwinkel je Farbe. Punktfläche ~ Farbanteil.': 'Color separations as dot screens with a rotated screen angle per color. Dot area ~ color share.',
    'Farben': 'Colors',
    'CMYK (4 Stifte)': 'CMYK (4 pens)',
    'CMY (3 Stifte)': 'CMY (3 pens)',
    'nur Schwarz': 'black only',
    'Rasterweite': 'Screen spacing',
    'max. Punktgröße': 'max. dot size',
    '× Raster': '× screen',
    'Punkt': 'Dot',
    'Spirale (gefüllt)': 'Spiral (filled)',
    'ein Kreis (dicker Filzstift)': 'one circle (thick felt pen)',
    'Gamma (höher = heller)': 'Gamma (higher = lighter)',
    'Schwarzaufbau': 'Black generation',
    'Raster drehen': 'Rotate screen',
    'Vorverarbeitung verwenden': 'Use preprocessing',
    'Wellenlinien': 'Wave lines',
    'Parallele Linien, die in dunklen Bereichen stärker und dichter schwingen. Eine Linie pro Zeile – sehr wenige Pfade.': 'Parallel lines that oscillate stronger and denser in dark areas. One line per row – very few paths.',
    'Zeilenabstand': 'Row spacing',
    'Amplitude': 'Amplitude',
    '× Abstand': '× spacing',
    'Frequenz hell': 'Frequency light',
    'Frequenz dunkel': 'Frequency dark',
    'Gamma (höher = ruhiger)': 'Gamma (higher = calmer)',
    'Wellenform': 'Waveform',
    'Sinus': 'Sine',
    'Zickzack': 'Zigzag',
    'Rechteck': 'Square',
    'Richtung': 'Direction',
    'Kreuzschraffur': 'Cross-hatching',
    'Mehrere Schraffur-Lagen in verschiedenen Winkeln; jede Lage nur dort, wo das Bild dunkler als ihre Schwelle ist. Mit posterisiertem Foto entstehen klare Flächen.': 'Several hatching layers at different angles; each layer only where the image is darker than its threshold. A posterized photo gives clean areas.',
    'Linienabstand': 'Line spacing',
    'Lagen': 'Layers',
    'Schwelle erste Lage': 'Threshold first layer',
    'Dunkel': 'Dark',
    'Schwelle letzte Lage': 'Threshold last layer',
    'Winkel erste Lage': 'Angle first layer',
    'min. Strichlänge': 'min. stroke length',
    'dunkle Lagen mit 2. Stift': 'dark layers with 2nd pen',
    'Strömungslinien / Blütenringe': 'Flow lines / blossom rings',
    'Dunkle Bildbereiche bekommen engere Linien. Die Richtung folgt den Bildkonturen. Wo klare Konturen fehlen, übernehmen Blütenringe, ein Noise-Feld, Wirbel oder parallele Wellen.': 'Dark image areas get tighter lines. The direction follows the image contours. Where clear contours are missing, blossom rings, a noise field, vortices or parallel waves take over.',
    'Grundfeld': 'Base field',
    'Blütenringe': 'Blossom rings',
    'Noise-Feld': 'Noise field',
    'Wirbel': 'Vortex',
    'Parallele Wellen': 'Parallel waves',
    'Abstand dunkel': 'Spacing dark',
    'Abstand hell': 'Spacing light',
    'Annäherung': 'Approach',
    'max. Linienlänge': 'max. line length',
    'min. Linienlänge': 'min. line length',
    'Bildkonturen': 'Image contours',
    '(0 = nur Grundfeld)': '(0 = base field only)',
    'Konturen glätten': 'Smooth contours',
    'Blütenblätter': 'Petals',
    'Blütentiefe': 'Petal depth',
    'Größe des Grundfelds': 'Base field size',
    'Grundfeld drehen': 'Rotate base field',
    'Zentrum x': 'Center x',
    'Zentrum y': 'Center y',
    'Flächen-Muster': 'Area patterns',
    'Das Foto wird in Tonstufen zerlegt; jede Stufe wird mit einem Muster gefüllt, dunklere Stufen dichter. Optional mit Umrissen. Glätten/Weichzeichnen ergibt ruhigere Flächen.': 'The photo is split into tone levels; each level is filled with a pattern, darker levels denser. Optionally with outlines. Smoothing/blurring gives calmer areas.',
    'Tonstufen': 'Tone levels',
    'gemischt je Stufe': 'mixed per level',
    'Schraffur': 'Hatching',
    'Wellen': 'Waves',
    'konzentrische Ringe': 'concentric rings',
    'Spirale': 'Spiral',
    'Punkte': 'Dots',
    'Abstand dunkelste': 'Spacing darkest',
    'Abstand hellste': 'Spacing lightest',
    'Kachelgröße': 'Tile size',
    'Bögen an Bildkanten ausrichten': 'Align arcs to image edges',
    'Winkel': 'Angle',
    'Winkel je Stufe': 'Angle per level',
    'Flächen glätten': 'Smooth areas',
    'hellste Stufe frei lassen': 'leave lightest level blank',
    'Umrisse zeichnen': 'Draw outlines',
    'Stippling / TSP-Linie': 'Stippling / TSP line',
    'Dunkle Bildbereiche bekommen mehr Punkte. Zeichne sie als kleine Markierungen oder verbinde dieselben Punkte zu einer durchgehenden Linie.': 'Dark image areas get more points. Draw them as small marks or connect the same points into one continuous line.',
    'TSP-Linie': 'TSP line',
    'Punkte bei Vollschwarz': 'Points at solid black',
    'Helle Töne freilassen': 'Leave light tones blank',
    'Punktform': 'Dot shape',
    'Kleiner Kreis': 'Small circle',
    'Kurzer Strich': 'Short stroke',
    'Durchmesser / Strichlänge': 'Diameter / stroke length',
    'Fadengrafik': 'String art',
    'Linien springen zwischen Nägeln und bauen das Motiv durch Überlagerung auf. Bei mehreren Stiften richten sich die Verbindungen nach den Bildfarben.': 'Lines jump between nails and build the motif through overlap. With several pens, the connections follow the image colors.',
    'Randpunkte': 'Rim points',
    'Maximale Verbindungen': 'Maximum connections',
    'Wachsende Konturen': 'Growing contours',
    'Tonwertkonturen wachsen durch zusätzliche Kurvenpunkte, vor allem an dunklen Stellen. Die wachsende Linie faltet sich zu organischen Formen.': 'Tone contours grow by adding curve points, mostly in dark areas. The growing line folds into organic shapes.',
    'Konturschwelle': 'Contour threshold',
    'Wachstumsschritte': 'Growth steps',
    'Abstand der Falten': 'Fold spacing',
    'Maximale Startkonturen': 'Maximum start contours',
    'Wachstumsrate': 'Growth rate',
    'Startkonturen glätten': 'Smooth start contours',
    'Kantenerkennung': 'Edge detection',
    'Canny erkennt Helligkeitssprünge. Schwächere Kanten bleiben erhalten, wenn sie an eine starke Kante anschließen. Das Ergebnis sind dünne Linien entlang der Bildkanten.': 'Canny detects jumps in brightness. Weaker edges are kept when they connect to a strong edge. The result is thin lines along the image edges.',
    'Rauschen glätten': 'Smooth noise',
    'Empfindlichkeit': 'Sensitivity',
    'Kürzeste Linie': 'Shortest line',
    'Schwelle für schwache Kanten': 'Threshold for weak edges',
    'Graustufen': 'Grayscale',
    'stufenlos': 'continuous',
    '2 (Schwarz/Weiß)': '2 (black/white)',
    'Weichzeichnen': 'Blur',
    'Helligkeit': 'Brightness',
    'Kontrast': 'Contrast',
    'Farbauszüge und Versatz verwenden': 'Use color separations and offset',
    'Aufteilung': 'Separation',
    'Farben aus dem Foto': 'Colors from the photo',
    'Gleiche Tonwerte je Stift': 'Same tones per pen',
    'Versatz je Ebene': 'Offset per layer',
    'Richtung des Versatzes': 'Offset direction',
    'Farbe für Auszug {n}': 'Color for separation {n}',

    // Vintage-Motive
    'Grand-Prix-Strecke mit acht benannten Kurven und Streckenlayout von 1922': 'Grand Prix circuit with eight named corners and the 1922 track layout',
    'Grand-Prix-Layout': 'Grand Prix layout',
    'Layout von 1922': '1922 layout',
    'Kurvennamen': 'Corner names',
    'Vier Figuren zur Camera obscura aus einer historischen Kupferstichtafel': 'Four camera obscura figures from a historical copperplate engraving',
    'Tafel von 1763': 'Plate from 1763',
    'Kompass': 'Compass',
    'Windrose nach Pedro Reinel, 1504': 'Compass rose after Pedro Reinel, 1504',
    'Historische Windrose mit acht Spitzen und einer Lilie als Nordmarkierung': 'Historical eight-point compass rose with a fleur-de-lis marking north',
    'Windrose': 'Compass rose',
    'Grand-Prix-Strecke seit 2002 mit sechs benannten Kurven': 'Grand Prix circuit since 2002 with six named corners',
    'Seitenansicht des Golf IV Variant mit Maßlinien und technischen Daten': 'Side view of the Golf IV Variant with dimension lines and specifications',
    'Seitenansicht': 'Side view',
    'Fahrzeugdaten': 'Vehicle data',
    'Typ 1J, 2000': 'type 1J, 2000',

    // Ebenennamen
    'schwarz': 'black',
    'gelb': 'yellow',
    'cyan': 'cyan',
    'magenta': 'magenta',
    'dunkel': 'dark',
    'rot': 'red',
    'blau': 'blue',
    'orange': 'orange',
    'hoehenlinien': 'contour lines',
    'kuesten-und-seekarte': 'coasts and chart',
    'Kupfer-vorn': 'front copper',
    'Kupfer-hinten': 'back copper',
    'Kontur-und-Poster': 'outline and poster',
    'Kontur-und-Kontakte': 'outline and pads',
    'Poster': 'poster',
    'Stift {n}': 'Pen {n}',

    // Bügelperlen
    'Farbe {n}': 'Color {n}',
    'Bügelperlen': 'Fuse beads',
    'Mathematische Motive auf einer Steckplatte, gefüllt mit Farbverläufen. Jede Perle ist ein Ring mit Loch, je Farbe ein Stift.': 'Mathematical motifs on a pegboard, filled with color gradients. Each bead is a ring with a hole, one pen per color.',
    'Das Foto wird auf eine Steckplatte gerastert und auf wenige Perlenfarben reduziert. Je Farbe ein Stift; helle Stellen können als Papier frei bleiben.': 'The photo is rasterized onto a pegboard and reduced to a few bead colors. One pen per color; light areas can stay blank as paper.',
    'Perlenmotiv': 'Bead motif',
    'Perle': 'Bead',
    'Gefüllt (Spirale)': 'Filled (spiral)',
    'Umriss mit Loch': 'Outline with hole',
    'Ein Kreis (Filzstift)': 'Single circle (felt pen)',
    'Loch': 'Hole',
    'Abstand zwischen Perlen': 'Gap between beads',
    'Motiv': 'Motif',
    'Stern': 'Star',
    'Herz': 'Heart',
    'Blume': 'Flower',
    'Raute': 'Diamond',
    'Mandala': 'Mandala',
    'Pixelmotiv (Seed)': 'Pixel sprite (seed)',
    'Zacken': 'Points',
    'Innenradius': 'Inner radius',
    'Drehung': 'Rotation',
    'Motivgröße': 'Motif size',
    'Steckplatte': 'Pegboard',
    'Quadratisch': 'Square',
    'Sechseckig': 'Hexagonal',
    'Perlen über die Breite': 'Beads across',
    'Verlauf': 'Gradient',
    'Entlang der Form': 'Following the shape',
    'Radial': 'Radial',
    'Linear': 'Linear',
    'Um die Mitte': 'Around the center',
    'Wolkig (Seed)': 'Cloudy (seed)',
    'Verlaufsrichtung': 'Gradient direction',
    'Wiederholungen': 'Repetitions',
    'Übergänge': 'Transitions',
    'Harte Stufen': 'Hard steps',
    'Gerastert': 'Ordered dither',
    'Gestreut (Seed)': 'Scattered (seed)',
    'Anzahl Farben': 'Number of colors',
    'Hintergrund mit Perlen füllen': 'Fill background with beads',
    'Hintergrundfarbe': 'Background color',
    'Hintergrund': 'Background',
    'Palette': 'Palette',
    'Aus dem Foto': 'From the photo',
    'Eigene Stiftfarben': 'Custom pen colors',
    'Helle Stellen frei lassen (Papier)': 'Leave light areas blank (paper)',
    'Nächste Farbe': 'Nearest color',
    'Fehlerstreuung': 'Error diffusion',
  };

  const patterns = [
    [/^Stift (\d+)$/, 'Stift {n}'],
    [/^Farbe (\d+)$/, 'Farbe {n}'],
    [/^Farbe für Auszug (\d+)$/, 'Farbe für Auszug {n}'],
  ];

  function fill(text, vars) {
    return vars ? text.replace(/\{(\w+)\}/g, (match, key) => (Object.hasOwn(vars, key) ? vars[key] : match)) : text;
  }

  function lookup(text) {
    if (Object.hasOwn(EN, text)) return EN[text];
    for (const [pattern, key] of patterns) {
      const match = text.match(pattern);
      if (match) return fill(EN[key], { n: match[1] });
    }
    // Zusammengesetzte Titel wie „NABU · Tastatur auf USB“ teilweise übersetzen.
    if (text.includes(' · ')) return text.split(' · ').map(lookup).join(' · ');
    if (text.includes(' + ')) return text.split(' + ').map(lookup).join(' + ');
    return text;
  }

  // t('Deutscher Text {x}', { x }) → Text in der aktiven Sprache.
  function t(text, vars) {
    if (typeof text !== 'string') return text;
    return fill(lang === 'en' ? lookup(text) : text, vars);
  }

  // Übersetzt statische Texte und Attribute eines DOM-Teilbaums (index.html).
  function translateTree(root) {
    if (lang === 'de') return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.nodeValue.trim();
      if (!text) continue;
      const translated = lookup(text);
      if (translated !== text) node.nodeValue = node.nodeValue.replace(text, translated);
    }
    for (const element of root.querySelectorAll('[aria-label], [title], [alt]')) {
      for (const name of ['aria-label', 'title', 'alt']) {
        const value = element.getAttribute(name);
        if (value) element.setAttribute(name, lookup(value));
      }
    }
  }

  function setLanguage(next) {
    if (!supported.includes(next) || next === lang) return;
    try { localStorage.setItem(storageKey, next); } catch {}
    const url = new URL(location.href);
    url.searchParams.delete('lang');
    location.replace(url);
  }

  document.documentElement.lang = lang;
  return { lang, locale: lang === 'en' ? 'en-US' : 'de-DE', t, translateTree, setLanguage };
})();
