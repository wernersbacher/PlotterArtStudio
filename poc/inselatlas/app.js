(() => {
  const byId = id => document.getElementById(id);
  const fields = Object.fromEntries(['seed', 'islands', 'roughness', 'spacing', 'ferries'].map(id => [id, byId(id)]));
  const page = { width: 260, height: 190, margin: 12, nib: 0.3 };
  const numberFormat = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });
  const initialQuery = new URLSearchParams(location.search);
  let plot;
  let lastSeed = fields.seed.valueAsNumber;

  for (const [name, field] of Object.entries(fields)) {
    const value = initialQuery.get(name);
    if (field.type === 'checkbox') {
      field.checked = value !== '0';
    } else if (value !== null && value.trim() !== '' && Number.isFinite(Number(value))) {
      field.value = value;
      if (!field.validity.valid) field.value = field.defaultValue;
    }
  }

  function render() {
    const options = Object.fromEntries(Object.entries(fields).map(([name, field]) => [
      name, field.type === 'checkbox' ? field.checked : field.valueAsNumber,
    ]));
    if (!fields.seed.validity.valid) options.seed = lastSeed;
    lastSeed = options.seed;

    byId('islands-value').value = options.islands;
    byId('roughness-value').value = `${options.roughness} %`;
    byId('spacing-value').value = numberFormat.format(options.spacing);
    plot = ISLAND_ATLAS.render(page, options.seed, options);
    const svg = plot.toSVG(page.nib);
    byId('map').innerHTML = svg.slice(svg.indexOf('<svg'));
    const stats = plot.stats();
    byId('stats').textContent = `${stats.paths} Pfade · ${numberFormat.format(stats.length / 1000)} m Linie`;

    const query = new URLSearchParams();
    for (const [name, field] of Object.entries(fields)) {
      if (field.type === 'checkbox') {
        if (options[name] !== field.defaultChecked) query.set(name, options[name] ? '1' : '0');
      } else if (options[name] !== Number(field.defaultValue)) {
        query.set(name, options[name]);
      }
    }
    const url = new URL(location.href);
    url.search = query.toString();
    if (url.href !== location.href) history.replaceState(null, '', url.href);
  }

  document.querySelector('.controls').addEventListener('input', render);
  document.querySelector('.controls').addEventListener('submit', event => event.preventDefault());
  fields.seed.addEventListener('change', () => {
    if (!fields.seed.validity.valid) fields.seed.value = lastSeed;
  });
  byId('roll').addEventListener('click', () => {
    fields.seed.value = (lastSeed + 1 + Math.floor(Math.random() * 999999)) % 1000000;
    render();
  });
  byId('export').addEventListener('click', () => plot.saveSVG(`inselatlas-${lastSeed}.svg`, page.nib));
  render();
})();
