// Linienbausteine in lokalen mm. Beim Steg liegt die Küste bei (0, 0), Wasser zeigt nach rechts.
const ATLAS_SYMBOLS = (() => {
  const svg = new DOMParser().parseFromString(`
    <svg xmlns="http://www.w3.org/2000/svg" fill="none">
      <symbol id="pier">
        <polyline points="0,0 3.8,0"/>
        <polyline points="3.8,-1.7 3.8,1.7"/>
      </symbol>
      <symbol id="lighthouse">
        <polyline points="-1.6,2.4 -1,-0.6 -1.6,-0.6 -1.6,-1.7 0,-2.8 1.6,-1.7 1.6,-0.6 1,-0.6 1.6,2.4 -1.6,2.4"/>
        <polyline points="-1,-0.6 1,-0.6"/>
        <polyline points="-2.6,-1.2 -3.8,-1.8"/>
        <polyline points="2.6,-1.2 3.8,-1.8"/>
      </symbol>
      <symbol id="compass">
        <polyline points="0,-11 1.9,-1.9 7,0 1.9,1.9 0,7 -1.9,1.9 -7,0 -1.9,-1.9 0,-11 0,7"/>
        <polyline points="-7,0 7,0"/>
        <polyline points="-4.1,-4.1 -2.6,-2.6"/>
        <polyline points="4.1,-4.1 2.6,-2.6"/>
        <polyline points="-4.1,4.1 -2.6,2.6"/>
        <polyline points="4.1,4.1 2.6,2.6"/>
        <polyline points="-1.2,-13 -1.2,-16 1.2,-13 1.2,-16"/>
      </symbol>
    </svg>`, 'image/svg+xml');
  return Object.fromEntries(Array.from(svg.querySelectorAll('symbol'), symbol => [
    symbol.id,
    Array.from(symbol.querySelectorAll('polyline'), line =>
      line.getAttribute('points').trim().split(/\s+/).map(pair => pair.split(',').map(Number))),
  ]));
})();
