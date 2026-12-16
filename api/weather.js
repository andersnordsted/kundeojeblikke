// Vejrprognose til vejr-triggerne fra DMI's frie data (HARMONIE DINI, ca. 60 timer frem).
// Hentes via serveren, så brugerens browser ikke kontakter tredjepart. Ingen persondata, intet gemmes.
// Dokumentation: https://www.dmi.dk/friedata/dokumentation/forecast-data-edr-api

const DMI = 'https://opendataapi.dmi.dk/v1/forecastedr/collections/harmonie_dini_sf/position';

const CITIES = {
  'København': [55.6761, 12.5683], 'Aarhus': [56.1629, 10.2039], 'Odense': [55.4038, 10.4024],
  'Aalborg': [57.0488, 9.9217], 'Esbjerg': [55.4765, 8.4594], 'Randers': [56.4607, 10.0364],
  'Kolding': [55.4904, 9.4722], 'Horsens': [55.8607, 9.8503], 'Vejle': [55.7093, 9.5357],
  'Roskilde': [55.6415, 12.0803], 'Herning': [56.1393, 8.9738], 'Silkeborg': [56.1697, 9.5451],
  'Næstved': [55.2299, 11.7609], 'Fredericia': [55.5657, 9.7526], 'Viborg': [56.4532, 9.402],
  'Køge': [55.458, 12.1821], 'Holstebro': [56.3601, 8.6161], 'Slagelse': [55.4028, 11.3546],
  'Hillerød': [55.9267, 12.3109], 'Svendborg': [55.0598, 10.6068], 'Sønderborg': [54.9138, 9.7922],
  'Hjørring': [57.4642, 9.9823], 'Holbæk': [55.7175, 11.7128], 'Frederikshavn': [57.4407, 10.5366],
  'Haderslev': [55.2497, 9.4876], 'Skive': [56.5667, 9.0333], 'Ringkøbing': [56.0898, 8.2438],
  'Nykøbing Falster': [54.7691, 11.8746], 'Rønne': [55.1009, 14.7066], 'Thisted': [56.9552, 8.6946],
  'Aabenraa': [55.0443, 9.4174], 'Helsingør': [56.0361, 12.6136], 'Ribe': [55.3285, 8.7616]
};

const NATIONAL = ['København', 'Aarhus', 'Odense', 'Aalborg', 'Esbjerg'];

const REGIONS = [
  [/hovedstad|storkøbenhavn|kbh|frederiksberg|amager|nordsjælland/i, 'København'],
  [/østjylland|midtjylland/i, 'Aarhus'],
  [/fyn/i, 'Odense'],
  [/nordjylland|vendsyssel/i, 'Aalborg'],
  [/vestjylland/i, 'Esbjerg'],
  [/sydjylland|sønderjylland/i, 'Kolding'],
  [/sjælland/i, 'Roskilde'],
  [/lolland|falster/i, 'Nykøbing Falster'],
  [/bornholm/i, 'Rønne']
];

const norm = (s) => String(s || '').toLowerCase().normalize('NFC');

// Finder et sted i Danmark ud fra profilens område uden at kalde en ekstern tjeneste.
function locate(text) {
  const t = norm(text);
  if (!t.trim()) return null;
  for (const [name, [lat, lon]] of Object.entries(CITIES)) {
    if (t.includes(norm(name)) || (name === 'Aarhus' && t.includes('århus'))) return { navn: name, lat, lon };
  }
  for (const [re, city] of REGIONS) if (re.test(t)) return { navn: city, lat: CITIES[city][0], lon: CITIES[city][1] };
  return null;
}

async function getJson(url, ms = 8000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { accept: 'application/geo+json, application/json' } });
    if (!res.ok) { const e = new Error(`DMI svarede ${res.status}`); e.status = res.status; throw e; }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

const PARAM_SETS = [
  ['temperature-2m', 'total-precipitation', 'gust-wind-speed-10m'],
  ['temperature-2m', 'total-precipitation'],
  ['temperature-2m']
];

async function fetchPoint(loc) {
  let lastErr;
  for (const params of PARAM_SETS) {
    const qs = `coords=${encodeURIComponent(`POINT(${loc.lon} ${loc.lat})`)}&crs=crs84&parameter-name=${params.join(',')}&f=GeoJSON`;
    try {
      const data = await getJson(`${DMI}?${qs}`);
      if (Array.isArray(data.features) && data.features.length) return data.features;
      lastErr = new Error('Ingen data');
    } catch (err) {
      lastErr = err;
      if (err.status && err.status >= 500) break;
    }
  }
  throw lastErr || new Error('Ingen data');
}

const dayKey = (iso) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Copenhagen', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));

// Samler timeværdier til døgn: min/max temperatur, nedbør og max vindstød.
function toDays(features) {
  const steps = features
    .map((f) => ({ t: f.properties?.step, p: f.properties || {} }))
    .filter((x) => x.t)
    .sort((a, b) => a.t.localeCompare(b.t));
  if (!steps.length) return [];
  // Nedbør fra modellen er akkumuleret siden kørslens start. Er serien voksende, bruges forskellen pr. time.
  const prec = steps.map((x) => (typeof x.p['total-precipitation'] === 'number' ? x.p['total-precipitation'] : null));
  const accumulated = prec.every((v, i) => v == null || i === 0 || prec[i - 1] == null || v >= prec[i - 1] - 0.01);
  const days = new Map();
  steps.forEach((x, i) => {
    const k = dayKey(x.t);
    const d = days.get(k) || { dato: k, max: -Infinity, min: Infinity, regn: 0, vindstoed: 0, timer: 0 };
    const temp = x.p['temperature-2m'];
    if (typeof temp === 'number') {
      const c = temp > 150 ? temp - 273.15 : temp;
      d.max = Math.max(d.max, c);
      d.min = Math.min(d.min, c);
    }
    if (prec[i] != null) {
      const add = accumulated ? (i === 0 || prec[i - 1] == null ? 0 : Math.max(0, prec[i] - prec[i - 1])) : prec[i];
      d.regn += add;
    }
    const g = x.p['gust-wind-speed-10m'];
    if (typeof g === 'number') d.vindstoed = Math.max(d.vindstoed, g);
    d.timer += 1;
    days.set(k, d);
  });
  return [...days.values()]
    .filter((d) => d.timer >= 3 && Number.isFinite(d.max))
    .map((d) => ({
      dato: d.dato,
      max: Math.round(d.max * 10) / 10,
      min: Math.round(d.min * 10) / 10,
      regn: Math.round(d.regn * 10) / 10,
      // DMI's punktdata har ikke snefald som parameter: nedbør ved højst 1 grad regnes som sne.
      sne: d.regn >= 0.5 && d.max <= 1 ? Math.round(d.regn * 10) / 10 : 0,
      vindstoed: Math.round(d.vindstoed * 10) / 10,
      timer: d.timer
    }));
}

export default async function handler(req, res) {
  try {
    const q = req.query || {};
    const marked = norm(q.marked);
    let locs = [];
    if (marked && marked !== 'hele landet') {
      const loc = locate(q.omraade);
      if (loc) locs = [loc];
    }
    if (!locs.length) locs = NATIONAL.map((navn) => ({ navn, lat: CITIES[navn][0], lon: CITIES[navn][1] }));
    const steder = (await Promise.all(locs.map(async (l) => {
      try { return { navn: l.navn, dage: toDays(await fetchPoint(l)) }; } catch (err) { console.error('DMI-fejl', l.navn, err.message); return null; }
    }))).filter((s) => s && s.dage.length);
    if (!steder.length) throw new Error('Vejrprognosen fra DMI kunne ikke hentes lige nu.');
    res.setHeader('cache-control', 's-maxage=3600, stale-while-revalidate=7200');
    res.status(200).json({ kilde: 'DMI', hentet: new Date().toISOString(), steder });
  } catch (err) {
    res.status(502).json({ error: err.message || 'Vejrprognosen kunne ikke hentes lige nu.' });
  }
}
