// The standalone sketches use the p5 global API. The studio renders them with one instance.
let studioP5;

function getStudioP5() {
  if (!studioP5) {
    studioP5 = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://cdnjs.cloudflare.com/ajax/libs/p5.js/1.9.4/p5.min.js';
      script.onload = () => {
        new p5((instance) => {
          instance.setup = () => {
            instance.noCanvas();
            instance.noLoop();
            resolve(instance);
          };
        });
      };
      script.onerror = () => {
        script.remove();
        studioP5 = undefined;
        reject(new Error(I18N.t('p5.js konnte nicht geladen werden.')));
      };
      document.head.append(script);
    });
  }
  return studioP5;
}

function generateSketch(instance, id, page, seed, text) {
  instance.randomSeed(seed);
  instance.noiseSeed(seed);
  const api = Object.fromEntries(
    ['random', 'noise', 'floor', 'createGraphics', 'radians', 'constrain', 'map']
      .map((key) => [key, instance[key].bind(instance)])
  );
  Object.assign(api, {
    PI: Math.PI, HALF_PI: Math.PI / 2, TWO_PI: 2 * Math.PI,
    BOLD: instance.BOLD, CENTER: instance.CENTER, BLUR: instance.BLUR,
  });
  const plot = new Plot(page.width, page.height, page.margin);
  studioSketches.get(id).generate(plot, api, { penWidth: page.nib, text });
  return plot;
}
