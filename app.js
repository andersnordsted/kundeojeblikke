// Kontekst365: frontend. Ingen frameworks, ingen afhængigheder.
import { DICT, PATTERNS } from '/i18n.js';

// ---------- Sprog (dansk er grundsproget) ----------
const LANG = (() => {
  const q = new URLSearchParams(location.search).get('lang');
  if (q === 'en' || q === 'da') { try { localStorage.setItem('k365-lang', q); } catch {} return q; }
  try { return localStorage.getItem('k365-lang') === 'en' ? 'en' : 'da'; } catch { return 'da'; }
})();
const EN = LANG === 'en';
function tr(s) {
  if (!EN || typeof s !== 'string' || !s) return s;
  if (Object.prototype.hasOwnProperty.call(DICT, s)) return DICT[s];
  for (const [re, out] of PATTERNS) if (re.test(s)) return s.replace(re, out);
  return s;
}
const alert = (m) => window.alert(tr(m));
const confirm = (m) => window.confirm(tr(m));
function setLang(l) {
  try { localStorage.setItem('k365-lang', l); } catch {}
  const u = new URL(location.href); u.searchParams.delete('lang');
  if (state.view === 'start' || !state.profile) { location.href = u.toString(); return; }
  if (window.confirm(l === 'en' ? 'Skift til engelsk? Det, du har lavet, skal laves igen på engelsk.' : 'Switch to Danish? What you have created will need to be generated again in Danish.')) location.href = u.toString();
}
function langSwitch() {
  const head = document.querySelector('header.top');
  if (!head || head.querySelector('.lang')) return;
  const box = document.createElement('div');
  box.className = 'lang';
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', EN ? 'Language' : 'Sprog');
  for (const l of ['da', 'en']) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = l.toUpperCase(); b.lang = l;
    b.setAttribute('aria-pressed', String(LANG === l));
    if (LANG !== l) b.addEventListener('click', () => setLang(l));
    box.append(b);
  }
  head.append(box);
  document.documentElement.lang = LANG;
  if (EN) {
    document.title = 'Kontekst365: relevant marketing, 365 days a year';
    document.querySelectorAll('footer.foot span, footer.foot a').forEach((n) => { for (const c of n.childNodes) if (c.nodeType === 3 && c.textContent.trim()) c.textContent = tr(c.textContent); });
    const lt = document.getElementById('loading-text'); if (lt) lt.textContent = 'Working…';
    document.getElementById('steps')?.setAttribute('aria-label', 'Steps');
  }
}

const PLATFORMS = [
  { id: 'meta', navn: 'Meta feed', note: 'Facebook og Instagram', ic: 'feed' },
  { id: 'stories', navn: 'Stories og Reels', note: 'Lodret video, 9:16', ic: 'phone' },
  { id: 'google', navn: 'Google Søgning', note: 'Responsive søgeannoncer', ic: 'search' },
  { id: 'display', navn: 'Display', note: 'Responsive bannere', ic: 'banner' },
  { id: 'snapchat', navn: 'Snapchat', note: 'Snap Ads', ic: 'chat' },
  { id: 'nyhedsbrev', navn: 'Nyhedsbrev', note: 'E-mail', ic: 'mail' }
];
const state = { view: 'start', url: '', description: '', useDescription: false, profile: null, calendar: null, selectedId: null, packages: {}, packageKey: '', platforms: PLATFORMS.map((x) => x.id), typeIdx: 0, votes: {}, suggestOpen: false, suggestDone: false, pillarFilter: '', onlyBrand: false, edit: {}, showDetails: false, moreOpen: false, channelsOpen: false, channelTab: '', error: '' };
const app = document.getElementById('app');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Maj', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dec'];
const TYPE_NAMES = { fast: 'Fast dato', saeson: 'Sæson', vejr: 'Vejr-trigger', kontekst: 'Tidsskifte', b2b: 'B2B' };

// ---------- Små hjælpere ----------

function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? '' : (EN && (k === 'placeholder' || k === 'aria-label' || k === 'title') ? tr(String(v)) : v));
  }
  for (const kid of kids.flat()) {
    if (kid === null || kid === undefined || kid === false) continue;
    n.append(kid instanceof Node ? kid : document.createTextNode(EN && typeof kid === 'string' ? tr(kid) : String(kid)));
  }
  return n;
}
const txt = (v) => (v === null || v === undefined ? '' : String(v));
const arr = (v) => (Array.isArray(v) ? v : []);

function setView(view) {
  state.view = view;
  state.error = '';
  render();
  window.scrollTo(0, 0);
}

// Forventet ventetid pr. trin i sekunder. Justeres løbende ud fra de faktiske tider i browseren.
const EXPECTED = { personalize: 22, profile: 32, calendar: 85, package: 20, page: 30, landing: 22, brief: 30, competitors: 25 };
const PHASES = {
  profile: ['Henter websitet…', 'Læser udvalgte undersider…', 'Læser brand, produkter og tone of voice…', 'Finder kanaler og argumenter på sitet…', 'Tjekker forsiden mod konteksten lige nu…', 'Samler profilen…'],
  calendar: ['Finder danske kontekster de næste 12 måneder…', 'Kobler konteksterne til brandsøjlerne…', 'Beregner kampagnestart ud fra købsrejsen…', 'Skriver budskaber pr. segment…', 'Finder skæve vinkler…', 'Samler kalenderen…'],
  brief: ['Samler indsigt og kerneidé…', 'Formulerer mål og KPI\'er…', 'Lægger tidsplan ud fra kampagnestart…', 'Skriver kanalernes roller…'],
  page: ['Henter siden…', 'Læser sidens budskaber og struktur…', 'Matcher siden med kontekstkalenderen…', 'Formulerer konkrete ændringer…', 'Laver før og efter…'],
  personalize: ['Finder jeres signaler…', 'Bygger regler pr. segment…', 'Planlægger kontrolgruppe…'],
  competitors: ['Læser konkurrenternes websites…', 'Sammenligner budskaber…', 'Finder jeres ledige pladser…'],
  landing: ['Skitserer landingssiden…', 'Vælger produkter og argumenter…', 'Skriver hero og SEO…'],
  package: ['Formulerer kerneidéen…', 'Finder skæve idéer…', 'Tilpasser copy til hver kanal…', 'Tjekker tegngrænser…']
};

function expectedSeconds(step, payload) {
  let base = EXPECTED[step] || 30;
  if (step === 'package') base += 5 * arr(payload.platforms).length;
  try {
    const learned = Number(localStorage.getItem(`kk-tid-${step}`));
    if (learned > 5 && learned < 300) base = Math.round(base * 0.4 + learned * 0.6);
  } catch {}
  return base;
}

function rememberSeconds(step, secs) {
  try {
    const prev = Number(localStorage.getItem(`kk-tid-${step}`)) || secs;
    localStorage.setItem(`kk-tid-${step}`, String(Math.round(prev * 0.5 + secs * 0.5)));
  } catch {}
}

function progressUi() {
  const box = document.querySelector('#loading .loading-box');
  let wrap = document.getElementById('progress');
  if (!wrap && box) {
    wrap = document.createElement('div');
    wrap.id = 'progress';
    wrap.innerHTML = '<div class="pbar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-label="Fremskridt"><span></span></div><div class="pmeta"><span id="p-phase"></span><span id="p-left"></span></div>';
    box.appendChild(wrap);
  }
  return {
    bar: wrap?.querySelector('.pbar'),
    fill: wrap?.querySelector('.pbar span'),
    phase: document.getElementById('p-phase'),
    left: document.getElementById('p-left')
  };
}

async function postGenerate(step, payload) {
  const res = await fetch('/api/generate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ step, ...payload, lang: LANG }) });
  const data = await res.json().catch(() => ({ error: 'Serveren svarede ikke som ventet.' }));
  if (!res.ok || data.error) { const e = new Error(data.error || 'Noget gik galt.'); e.code = data.code; e.step = step; throw e; }
  return data;
}

// Viser progress bar mens én eller flere forespørgsler kører samtidig.
async function withProgress(steps, message, task, extra = 0) {
  const loading = document.getElementById('loading');
  document.getElementById('loading-text').textContent = tr(message);
  const ui = progressUi();
  const total = Math.max(...steps.map(([st, pl]) => expectedSeconds(st, pl))) + (steps.length > 1 ? 4 : 0) + extra;
  const phases = steps.flatMap(([st]) => PHASES[st] || []);
  const started = Date.now();
  const tick = (done) => {
    const t = (Date.now() - started) / 1000;
    let p = t < total ? (t / total) * 0.9 : 0.9 + 0.08 * (1 - Math.exp(-(t - total) / total));
    if (done) p = 1;
    const pct = Math.round(p * 100);
    if (ui.fill) ui.fill.style.width = pct + '%';
    if (ui.bar) ui.bar.setAttribute('aria-valuenow', String(pct));
    if (ui.phase && phases.length) ui.phase.textContent = tr(phases[Math.min(phases.length - 1, Math.floor((Math.min(t, total) / total) * phases.length))]);
    if (ui.left) {
      const leftSec = Math.ceil(total - t);
      ui.left.textContent = done ? tr('Færdig') : leftSec > 60 ? (EN ? `about ${Math.ceil(leftSec / 60)} min. left` : `ca. ${Math.ceil(leftSec / 60)} min. tilbage`) : leftSec > 3 ? (EN ? `about ${leftSec} sec. left` : `ca. ${leftSec} sek. tilbage`) : tr('Næsten færdig…');
    }
  };
  tick(false);
  const timer = setInterval(() => tick(false), 400);
  loading.hidden = false;
  state.error = '';
  try {
    const out = await task((st) => rememberSeconds(st, (Date.now() - started) / 1000));
    clearInterval(timer);
    tick(true);
    await new Promise((r) => setTimeout(r, 250));
    return out;
  } finally {
    clearInterval(timer);
    loading.hidden = true;
  }
}

async function api(step, payload, message) {
  return withProgress([[step, payload]], message, async (done) => {
    const data = await postGenerate(step, payload);
    done(step);
    return data;
  });
}

function showError(err) {
  state.error = err.message || String(err);
  render();
}

const STEP_LABELS = [['profile', 'Profil'], ['calendar', 'Vælg kontekst'], ['campaign', 'Kampagne'], ['measure', 'Mål og del']];
function updateSteps() {
  const steps = document.getElementById('steps');
  steps.hidden = state.view === 'start';
  if (steps.children.length !== STEP_LABELS.length) {
    steps.replaceChildren(...STEP_LABELS.map(([id, label], i) => el('li', { 'data-step': id }, `${i + 1} ${tr(label)}`)));
  }
  const map = { page: 'calendar', workshop: 'calendar', brief: 'measure', package: 'campaign' };
  const cur = STEP_LABELS.findIndex(([id]) => id === (map[state.view] || state.view));
  steps.querySelectorAll('li').forEach((li, i) => {
    li.className = i < cur ? 'done' : i === cur ? 'current' : '';
    if (i === cur) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
  });
}

function errorBox() {
  return state.error ? el('div', { class: 'error', role: 'alert' }, state.error) : null;
}

// ---------- Ikoner og farver ----------

const ICON_PATHS = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  cloud: '<path d="M17.5 19H7a5 5 0 1 1 1.4-9.8A6 6 0 0 1 20 11a4 4 0 0 1-2.5 8z"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
  print: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 14h12v8H6z"/>',
  doc: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8M8 9h2"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  snow: '<path d="M12 2v20M4 6l16 12M20 6 4 18"/><path d="m9 3 3 2 3-2M9 21l3-2 3 2"/>',
  rain: '<path d="M20 15.5A4.5 4.5 0 0 0 17.5 7 6 6 0 0 0 6 9a4 4 0 0 0 0 8h11"/><path d="M8 19v2M12 19v3M16 19v2"/>',
  thermo: '<path d="M14 14.8V4a2 2 0 1 0-4 0v10.8a4 4 0 1 0 4 0z"/><path d="M12 9v7"/>',
  leaf: '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.5 19 2c1 2 2 4.2 2 8 0 5.5-4.8 10-10 10z"/><path d="M2 21c0-3 1.9-5.4 5.1-6"/>',
  flower: '<circle cx="12" cy="10" r="2.5"/><path d="M12 7.5V4M12 16v6M9.5 10H6M18 10h-3.5M10.2 8.2 8 6M15.8 8.2 18 6M10.2 11.8 8 14M15.8 11.8 18 14"/>',
  heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v9h14v-9M12 8v13M12 8S10.5 3 8 4s0 4 4 4zM12 8s1.5-5 4-4 0 4-4 4z"/>',
  egg: '<path d="M12 22c4 0 7-3 7-8S15.5 2 12 2 5 9 5 14s3 8 7 8z"/>',
  coin: '<circle cx="12" cy="12" r="9"/><path d="M9 8v8M9 12l4-4M10.5 11 14 16"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  book: '<path d="M4 19.5V5a2 2 0 0 1 2-2h14v16H6.5A2.5 2.5 0 0 0 4 21.5 2.5 2.5 0 0 0 6.5 24H20"/>',
  cap: '<path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 2 9 2 12 0v-5"/>',
  tree: '<path d="M12 2 6 10h3l-4 6h14l-4-6h3L12 2zM12 16v6"/>',
  sparkle: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3zM19 17l.8 2.2L22 20l-2.2.8L19 23l-.8-2.2L16 20l2.2-.8L19 17z"/>',
  flag: '<path d="M4 22V3M4 4h14l-2 4 2 4H4"/>',
  tag: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/>',
  chart: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>',
  doc: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
  suitcase: '<rect x="4" y="7" width="16" height="13" rx="2"/><path d="M9 7V4h6v3M9 11v5M15 11v5"/>',
  fire: '<path d="M12 22c4 0 7-2.7 7-6.5 0-3.5-2.5-6-4-8.5-.5 2-1.5 3-3 3.5.5-3-1-6-3-8-.5 4-5 6.5-5 12C4 19.3 8 22 12 22z"/>',
  pumpkin: '<path d="M12 6c-5 0-8 3-8 7s3 7 8 7 8-3 8-7-3-7-8-7z"/><path d="M12 6V3M12 6c-2 2-2 12 0 14M12 6c2 2 2 12 0 14"/>',
  home: '<path d="M3 11 12 3l9 8M5 9.5V21h14V9.5"/>',
  feed: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 14l5-4 4 3 3-2 6 5"/><circle cx="16" cy="8" r="1.5"/>',
  phone: '<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M10 6h4M12 18h0"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  banner: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h8M6 14h5"/><rect x="15" y="9.5" width="4" height="5" rx="1"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L3 21l1.9-6.4A8 8 0 1 1 21 12z"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  pin: '<path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2 21c0-4 3-6.5 7-6.5s7 2.5 7 6.5M16 4.5a3.5 3.5 0 0 1 0 7M22 21c0-3-1.6-5.2-4-6"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  rocket: '<path d="M5 15c-1.5 1.3-2 5-2 5s3.7-.5 5-2c.7-.8.7-2.1-.1-2.9a2.2 2.2 0 0 0-2.9-.1z"/><path d="m12 15-3-3a22 22 0 0 1 2-3.9A12.9 12.9 0 0 1 22 2c0 2.7-.8 7.5-6 11a22.4 22.4 0 0 1-4 2z"/><path d="M9 12H4s.6-3 2-4c1.6-1.1 5 0 5 0M12 15v5s3-.6 4-2c1.1-1.6 0-5 0-5"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3z"/>',
  pillars: '<path d="M3 21h18M4 9h16M12 3 3 9h18L12 3zM6 9v12M10 9v12M14 9v12M18 9v12"/>',
  bulb: '<path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V16h8v-1.3A7 7 0 0 0 12 2z"/>'
};

const ID_ICON = {
  loenningsdag: 'coin', nytaar: 'sparkle', 'lange-januar': 'calendar', vinterferie: 'suitcase', valentinsdag: 'heart', fastelavn: 'gift',
  sommertid: 'clock', paaske: 'egg', 'overskydende-skat': 'coin', 'foerste-foraarsdag': 'sun', havesaeson: 'leaf', konfirmation: 'gift',
  pollen: 'flower', 'mors-dag': 'heart', 'varm-weekend': 'sun', 'kristi-himmelfart': 'flag', pinse: 'flag', 'fars-dag': 'heart',
  studenter: 'cap', sankthans: 'fire', sommerferie: 'suitcase', festival: 'music', varmeboelge: 'thermo', regnvejr: 'rain',
  skolestart: 'book', studiestart: 'home', efteraarsferie: 'leaf', vintertid: 'moon', halloween: 'pumpkin', 'foerste-frost': 'snow',
  'j-dag': 'tree', 'singles-day': 'tag', 'black-friday': 'tag', 'foerste-sne': 'snow', juleindkoeb: 'gift', 'mellem-jul-nytaar': 'tree',
  'kickoff-aarsstart': 'flag', regnskab: 'chart', kvartalsskifte: 'chart', 'nye-regler': 'doc', momsfrister: 'doc', sommerfest: 'music',
  faellesferie: 'suitcase', 'kickoff-efter-sommer': 'flag', budget: 'chart', kommunebudget: 'chart', firmajulegaver: 'gift'
};
const TYPE_ICON = { fast: 'calendar', saeson: 'leaf', vejr: 'sun', kontekst: 'clock', b2b: 'briefcase' };
const KEYWORD_ICON = [[/frost|sne|kulde|vinter/i, 'snow'], [/regn|storm|blæs/i, 'rain'], [/varm|hede/i, 'thermo'], [/sol|forår|sommer/i, 'sun'], [/jul/i, 'tree'], [/løn|skat|penge/i, 'coin'], [/skole|studie/i, 'book'], [/ferie/i, 'suitcase'], [/have|græs|blad|efterår/i, 'leaf'], [/fest|koncert|festival/i, 'music'], [/gave|fødselsdag/i, 'gift'], [/mørk|aften|nat/i, 'moon']];

function iconSvg(name, size = 20) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name] || ICON_PATHS.calendar}</svg>`;
}
function icon(name, size = 20, cls = 'ic') {
  const span = document.createElement('span');
  span.className = cls;
  span.innerHTML = iconSvg(name, size);
  return span;
}
function contextIcon(m) {
  if (ID_ICON[m.id]) return ID_ICON[m.id];
  const hit = KEYWORD_ICON.find(([re]) => re.test(txt(m.navn)));
  return hit ? hit[1] : (TYPE_ICON[m.type] || 'calendar');
}
const SEASON = (month) => (month === 11 || month <= 1 ? ['winter', 'Vinter'] : month <= 4 ? ['spring', 'Forår'] : month <= 7 ? ['summer', 'Sommer'] : ['autumn', 'Efterår']);

// Årshjul til forsiden: 12 måneder i årstidsfarver med eksempler på kontekster
function yearWheel() {
  const cx = 200, cy = 200, rO = 150, rI = 104;
  const col = { winter: '#CFE0F5', spring: '#CBE8D2', summer: '#FBE3A1', autumn: '#F6CFAE' };
  const pt = (r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  let segs = '', labels = '';
  for (let i = 0; i < 12; i++) {
    const a0 = (i / 12) * 2 * Math.PI - Math.PI / 2 + 0.012, a1 = ((i + 1) / 12) * 2 * Math.PI - Math.PI / 2 - 0.012;
    const [x0, y0] = pt(rO, a0), [x1, y1] = pt(rO, a1), [x2, y2] = pt(rI, a1), [x3, y3] = pt(rI, a0);
    segs += `<path d="M${x0} ${y0}A${rO} ${rO} 0 0 1 ${x1} ${y1}L${x2} ${y2}A${rI} ${rI} 0 0 0 ${x3} ${y3}Z" fill="${col[SEASON(i)[0]]}"/>`;
    const [lx, ly] = pt((rO + rI) / 2, (a0 + a1) / 2);
    labels += `<text x="${lx}" y="${ly + 4}" text-anchor="middle" font-size="11" font-weight="600" fill="#3B414C">${tr(MONTHS[i]).toUpperCase()}</text>`;
  }
  const items = [[0.5, 'coin', 'Lønningsdag', '#5B21B6'], [3.3, 'egg', 'Påske', '#5B21B6'], [6.2, 'thermo', 'Varmebølge', '#A84A08'], [7.4, 'book', 'Skolestart', '#165C39'], [9.9, 'snow', 'Første frost', '#A84A08'], [10.8, 'tag', 'Black Friday', '#5B21B6']];
  const bubbles = items.map(([m, ic, label, c]) => {
    const a = (m / 12) * 2 * Math.PI - Math.PI / 2;
    const [bx, by] = pt(rO + 30, a);
    return `<g><circle cx="${bx}" cy="${by}" r="19" fill="#fff" stroke="${c}" stroke-width="1.5"/><g transform="translate(${bx - 10} ${by - 10})" color="${c}">${iconSvg(ic, 20)}</g></g>`;
  }).join('');
  const wrap = document.createElement('div');
  wrap.className = 'wheel';
  const legend = `<div class="wheel-legend">${items.map(([, ic, label, c]) => `<span style="color:${c}">${iconSvg(ic, 14)}<b>${tr(label)}</b></span>`).join('')}</div>`;
  wrap.innerHTML = `<svg viewBox="0 0 400 400" role="img" aria-label="${EN ? 'Year wheel with contexts such as payday, Easter, heatwave, back to school, first frost and Black Friday' : 'Årshjul med kontekster som lønningsdag, påske, varmebølge, skolestart, første frost og Black Friday'}">${segs}${labels}${bubbles}
    <text x="200" y="192" text-anchor="middle" font-family="Space Grotesk, sans-serif" font-size="22" font-weight="700" fill="#15181D">${tr('Dit år')}</text>
    <text x="200" y="216" text-anchor="middle" font-size="12" fill="#4B5260">${tr('i kontekster')}</text></svg>${legend}`;
  return wrap;
}

// ---------- Feedback og forslag ----------

const BRANCHER = ['Mode og tilbehør', 'Sport og fritid', 'Bolig og have', 'Mad og drikke', 'Skønhed og sundhed', 'Rejser og oplevelser', 'Restaurant og café', 'Service og håndværk', 'Børn og familie', 'Elektronik og teknik', 'Bil og transport', 'Uddannelse og kurser', 'Kultur og events', 'Bolig og ejendomshandel', 'Energi og forsyning', 'Organisation og offentlig', 'B2B software og IT', 'B2B rådgivning og services', 'Finans og forsikring', 'Andet'];
const PRIVACY_NOTE = 'Feedback og forslag gemmes anonymt (kun branche og kontekst) og bruges til at gøre værktøjet bedre.';

function sendFeedback(payload) {
  fetch('/api/feedback', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ branche: state.profile?.branche, ...payload }) }).catch(() => {});
}

function voteButtons(key, onVote, labels = ['Relevant', 'Ikke relevant']) {
  const cur = state.votes[key];
  const mk = (dir, label) => {
    const btn = el('button', { type: 'button', class: `vote${cur === dir ? ' on' : ''}`, 'aria-pressed': String(cur === dir), onclick: () => { if (cur === dir) return; state.votes[key] = dir; onVote(dir); render(); } }, label);
    const icon = document.createElement('span');
    icon.setAttribute('aria-hidden', 'true');
    icon.className = dir === 'op' ? 'ico' : 'ico down';
    icon.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 10v11M15 5.9 14 10h5.8a2 2 0 0 1 2 2.3l-1.4 7A2 2 0 0 1 18.4 21H7V10l4.3-8.1A2.1 2.1 0 0 1 15 5.9z"/></svg>';
    btn.prepend(icon);
    return btn;
  };
  return el('div', { class: 'votes' }, mk('op', labels[0]), mk('ned', labels[1]));
}

function suggestForm() {
  if (state.suggestDone) {
    return el('div', { class: 'card suggest' }, el('b', {}, 'Tak for dit forslag.'), el('p', { class: 'muted', style: 'margin:4px 0 0' }, 'Det bliver gennemgået, og godkendte kontekster kommer med i alle nye kontekstkalendere.'),
      el('button', { class: 'linkish', onclick: () => { state.suggestDone = false; state.suggestOpen = true; render(); } }, 'Foreslå en mere'));
  }
  if (!state.suggestOpen) {
    return el('div', { class: 'card suggest' },
      el('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap' },
        el('p', { style: 'margin:0;font-size:15px;flex:1 1 300px' }, 'Kender du en kontekst, der er relevant for din branche, men som ikke er med? Godkendte forslag kommer med i alle nye kontekstkalendere.'),
        el('button', { class: 'btn ghost', onclick: () => { state.suggestOpen = true; render(); } }, 'Foreslå en kontekst')));
  }
  const f = { navn: el('input', { class: 'input sm', id: 'sf-navn', placeholder: 'Fx Første solskinsweekend i påskeferien' }),
    type: el('select', { class: 'input sm', id: 'sf-type' }, ...[['saeson', 'Sæson eller periode'], ['fast', 'Fast dato'], ['vejr', 'Vejr-trigger'], ['kontekst', 'Tidsskifte eller adfærd'], ['b2b', 'B2B']].map(([v, t]) => el('option', { value: v }, t))),
    tidspunkt: el('input', { class: 'input sm', id: 'sf-tid', placeholder: 'Fx Påskeferien, når det er over 15 grader' }),
    geografi: el('select', { class: 'input sm', id: 'sf-geo' }, ...[['national', 'Hele landet'], ['regional', 'Regionalt'], ['lokal', 'Lokalt']].map(([v, t]) => el('option', { value: v }, t))),
    relevans: el('textarea', { id: 'sf-rel', placeholder: 'Hvad ændrer sig for kunderne, og hvorfor er det et godt tidspunkt at kommunikere?' }) };
  const submit = (e) => {
    e.preventDefault();
    if (f.navn.value.trim().length < 3) { f.navn.focus(); return; }
    sendFeedback({ type: 'forslag', kontekst: { navn: f.navn.value, type: f.type.value, tidspunkt: f.tidspunkt.value, geografi: f.geografi.value, relevans: f.relevans.value } });
    state.suggestOpen = false; state.suggestDone = true; render();
  };
  return el('form', { class: 'card suggest', onsubmit: submit },
    el('b', {}, 'Foreslå en ny kontekst'),
    el('div', { class: 'form-grid' },
      el('label', {}, el('span', {}, 'Navn på konteksten'), f.navn),
      el('label', {}, el('span', {}, 'Type'), f.type),
      el('label', {}, el('span', {}, 'Hvornår eller hvad udløser den?'), f.tidspunkt),
      el('label', {}, el('span', {}, 'Geografi'), f.geografi),
      el('label', { class: 'full' }, el('span', {}, 'Hvorfor er den relevant?'), f.relevans)
    ),
    el('div', { style: 'display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:12px' },
      el('button', { class: 'btn', type: 'submit' }, 'Send forslag'),
      el('button', { class: 'btn ghost', type: 'button', onclick: () => { state.suggestOpen = false; render(); } }, 'Annullér')),
    el('p', { class: 'muted', style: 'font-size:13px;margin:10px 0 0' }, PRIVACY_NOTE)
  );
}

// ---------- 1. Start ----------

function renderStart() {
  const urlInput = el('input', { id: 'url', class: 'input', type: 'text', inputmode: 'url', placeholder: 'www.dinvirksomhed.dk', value: state.url, autocomplete: 'url' });
  const desc = el('textarea', { id: 'desc', placeholder: 'Fx: Vi er en tandklinik i Aarhus, et rederi med ruter til Oslo eller en webshop med løbeudstyr. Fortæl, hvad I sælger, til hvem, og hvad der gør jer særlige.' }, state.description);

  const submit = async (e) => {
    e.preventDefault();
    state.url = urlInput.value.trim();
    state.description = desc.value.trim();
    if (!state.useDescription && !state.url) return showError(new Error('Skriv adressen på dit website.'));
    if (state.useDescription && state.description.length < 20) return showError(new Error('Skriv lidt mere om forretningen.'));
    try {
      state.profile = await api('profile', state.useDescription ? { description: state.description } : { url: state.url }, 'Analyserer dit website');
      state.calendar = null; state.packages = {}; state.selectedId = null; state.edit = {}; state.competitors = null; state.sharpenDirty = false;
      state.platforms = platformsFromSignals(state.profile);
      track('profil');
      setView('profile');
    } catch (err) {
      if (err.code === 'blocked') state.useDescription = true;
      showError(err);
    }
  };

  const check = (t) => el('span', { class: 'check-item' }, icon('check', 16), t);
  const feature = (ic, cls, h, p) => el('div', { class: 'feature' }, el('div', { class: `feature-ic ${cls}` }, icon(ic, 22)), el('h3', {}, h), el('p', {}, p));

  return el('div', {},
    el('section', { class: 'hero wrap' },
      el('div', { class: 'hero-text' },
        el('div', { class: 'badge' }, 'Gratis AI-marketingredskab til alle typer virksomheder'),
        el('h1', {}, 'Ram kunden, når det betyder noget.'),
        el('p', { class: 'lead' }, 'Indtast dit website. Kontekst365 finder jeres brand, bygger et år med de øjeblikke, der betyder noget for netop jeres kunder, og laver kampagner til annoncer, nyhedsbrev og jeres website, med en plan for at måle, hvad der virker.'),
        el('ol', { class: 'formula flow', 'aria-label': 'Sådan arbejder Kontekst365' },
          ...[['pillars', 'f-brand', 'Brand', 'Hvem I er'], ['calendar', 'f-ctx', 'Kontekst', 'Hvornår'], ['rocket', 'f-camp', 'Kampagne', 'Alle kanaler'], ['target', 'f-mkt', 'Effekt', 'Hvad virker']]
            .flatMap(([ic, cls, h, sub], i) => [i ? el('li', { class: 'f-op', 'aria-hidden': 'true' }, '→') : null, el('li', { class: `f-item ${cls}` }, icon(ic, 18), el('span', {}, el('b', {}, h), el('small', {}, sub)))]).filter(Boolean)),
        el('form', { onsubmit: submit, class: 'hero-form' },
          state.useDescription
            ? el('div', {}, el('label', { class: 'field-label', for: 'desc' }, 'Beskriv forretningen, produkterne og målgruppen'), desc, el('div', { style: 'margin-top:12px' }, el('button', { class: 'btn big', type: 'submit' }, 'Analysér forretningen →')))
            : el('div', {}, el('label', { class: 'field-label', for: 'url' }, 'Dit website'), el('div', { class: 'url-row' }, urlInput, el('button', { class: 'btn big', type: 'submit' }, 'Analysér website →'))),
          el('button', { type: 'button', class: 'linkish', onclick: () => { state.useDescription = !state.useDescription; render(); } },
            state.useDescription ? 'Brug mit website i stedet' : 'Kan vi ikke læse dit website? Beskriv forretningen i stedet')
        ),
        errorBox(),
        el('p', { class: 'privacy-line' }, icon('check', 14), el('span', {}, 'Vi læser kun offentlige sider: forsiden og et par undersider. Teksten sendes til en AI-tjeneste til analyse og gemmes ikke. Sites, der har frabedt sig automatisk analyse, respekteres. ', el('a', { href: '/bot.html' }, 'Læs mere'))),
        el('div', { class: 'checks' }, check('Gratis'), check('Intet login'), check('Ingen persondata'), check('Klar på 3 minutter'))
      ),
      el('div', { class: 'hero-visual' }, yearWheel())
    ),
    el('section', { class: 'band' },
      el('div', { class: 'wrap' },
        el('div', { class: 'eyebrow-dark' }, 'Det får du'),
        el('h2', { class: 'section-title' }, 'Fra brand til målbar kampagne. Hele året.'),
        el('p', { class: 'section-lead' }, 'Virker for webshops, butikker, klinikker, rejser, restauranter, B2B og organisationer. Værktøjet tilpasser sprog, kanaler og forslag til jeres forretning.'),
        el('div', { class: 'features six' },
          feature('pillars', 't-fast', 'Brandet som rød tråd', 'Brandløfte og brandsøjler fundet på jeres website. De styrer, hvilke kontekster I får, og hvordan I taler.'),
          feature('calendar', 't-saeson', 'Et år med jeres kontekster', 'Højtider, ferier, sæsoner, vejr og branchens egne højdepunkter, udvalgt fordi de giver mening for netop jeres kunder.'),
          feature('clock', 't-vejr', 'Det skal I nu', 'Live-radar med kampagnestart ud fra jeres købsrejse, vejrprognose fra DMI og påmindelser direkte i kalenderen.'),
          feature('rocket', 't-kontekst', 'Kampagner med et klart mål', 'Vælg kendskab, overvejelse, konvertering eller loyalitet, og få kerneidé, skæve idéer og copy til Meta, Google, display, Snapchat og nyhedsbrev.'),
          feature('globe', 't-web', 'Jeres website som kanal', 'Konkrete ændringer til op til 3 sider, før og efter på overskriften, og en skitse til en ny kampagnelandingsside.'),
          feature('target', 't-b2b', 'Effekt og samarbejde', 'Måleplan, UTM-links og effektlog med benchmark fra branchen. Del kalenderen, print workshopark, og lav kampagnebrief.')
        )
      )
    ),
    el('section', { class: 'wrap steps-section' },
      el('div', { class: 'eyebrow-dark' }, 'Sådan virker det'),
      el('div', { class: 'steps-row' },
        ...[['Profil', 'Vi læser jeres website og finder brand, forretning, målgrupper, tone og kanaler. I retter, hvis noget er skævt.', 'search'],
          ['Vælg kontekst', 'Se året, og hvad der haster nu. Vælg den kontekst, I vil lave kampagne til.', 'calendar'],
          ['Kampagne', 'Vælg mål og kanaler, inkl. jeres website, og få én samlet kampagne med samme kerneidé.', 'rocket'],
          ['Mål og del', 'Måleplan, UTM-links og kampagnebrief. Registrér resultatet, og se om det virkede.', 'target']]
          .map(([h, p, ic], i) => el('div', { class: 'step-card' }, el('div', { class: 'step-top' }, el('span', { class: 'num' }, i + 1), icon(ic, 22, 'ic muted-ic')), el('h3', {}, h), el('p', {}, p)))
      )
    ),
    el('section', { class: 'dark', style: 'border-radius:0' },
      el('div', { class: 'wrap', style: 'padding-top:56px;padding-bottom:56px;display:flex;flex-wrap:wrap;gap:32px;align-items:center' },
        el('h2', { style: 'flex:1 1 420px;margin:0;font-size:36px;line-height:1.1' }, 'Relevans kræver ikke kundedata'),
        el('div', { style: 'flex:1 1 420px' }, el('p', { style: 'margin:0 0 16px;font-size:18px;color:#C7CCD6' }, 'Tidspunkt, sted, sæson og vejr er kontekstdata, som alle har adgang til. Kobl dem til dit brand, og du får budskaber, der føles relevante for kunden lige nu, og som bygger brandet over tid.'),
          el('a', { href: '/live.html', class: 'btn', style: 'background:#fff;color:#15181D;display:inline-flex;gap:8px' }, 'Se det virke live ', icon('arrow', 16)))
      )
    )
  );
}

// ---------- 2. Profil ----------

function choiceGroup(label, key, options) {
  return el('div', { role: 'radiogroup', 'aria-label': label, class: 'choices' },
    ...options.map(([value, title, sub]) => el('button', {
      type: 'button', role: 'radio', class: 'choice', 'aria-checked': String(state.profile[key] === value),
      onclick: () => { state.profile[key] = value; render(); }
    }, el('b', {}, title), sub ? el('small', {}, sub) : null))
  );
}

const PILLAR_COLORS = ['p1', 'p2', 'p3'];

function brandOf(p) {
  if (!p.brand || typeof p.brand !== 'object') p.brand = { loefte: '', soejler: [], vision: '' };
  p.brand.soejler = arr(p.brand.soejler);
  return p.brand;
}

function pillarIndex(name) {
  const list = arr(state.profile?.brand?.soejler);
  const n = txt(name).trim().toLowerCase();
  if (!n) return -1;
  return list.findIndex((x) => txt(x.navn).trim().toLowerCase() === n);
}

function pillarTag(name, extraClass) {
  const i = pillarIndex(name);
  if (!txt(name).trim()) return null;
  return el('span', { class: `pillar-tag ${i >= 0 ? PILLAR_COLORS[i] : 'p0'}${extraClass ? ' ' + extraClass : ''}` }, el('i', {}), txt(name));
}

function isBrandMoment(m) { return m && m.prioritet === 'brandmoment'; }

function brandCard(p) {
  const b = brandOf(p);
  const pillars = b.soejler;
  return el('section', { class: 'card brand-card' },
    el('div', { class: 'brand-head' },
      el('h2', { class: 'card-title', style: 'margin:0' }, icon('pillars', 20, 'ic title-ic'), 'Brand-DNA'),
      el('span', { class: 'pill brand-pill' }, 'Fundamentet for hele kalenderen')),
    el('p', { class: 'muted', style: 'margin:6px 0 16px;font-size:15px' }, 'Brandet styrer, konteksten er anledningen. Kalenderen vælger kun kontekster, hvor en brandsøjle kan dyrkes, og det kreative bygger på søjlerne, så der er en rød tråd på tværs af kanaler og over tid.'),
    el('label', { class: 'field-label', for: 'loefte' }, 'Brandløfte'),
    el('input', { id: 'loefte', class: 'input', style: 'height:48px;font-size:16px', placeholder: 'Hvad lover brandet kunden?', value: txt(b.loefte), oninput: (e) => { b.loefte = e.target.value; } }),
    el('div', { class: 'field-label', style: 'margin-top:18px' }, 'Brandsøjler (2-3 kerneværdier)'),
    el('div', { class: 'pillars' },
      ...pillars.map((x, i) => el('div', { class: `pillar ${PILLAR_COLORS[i] || 'p0'}` },
        el('div', { class: 'pillar-top' }, el('span', { class: 'pillar-num' }, i + 1),
          el('input', { value: txt(x.navn), 'aria-label': `Brandsøjle ${i + 1}`, placeholder: 'Navn', oninput: (e) => { x.navn = e.target.value; } }),
          pillars.length > 1 ? el('button', { type: 'button', class: 'pillar-x', 'aria-label': `Fjern brandsøjle ${i + 1}`, onclick: () => { pillars.splice(i, 1); render(); } }, '×') : null),
        el('textarea', { 'aria-label': `Beskrivelse af brandsøjle ${i + 1}`, placeholder: 'Hvad betyder søjlen, og hvordan viser den sig?', oninput: (e) => { x.beskrivelse = e.target.value; } }, txt(x.beskrivelse))
      )),
      pillars.length < 3 ? el('button', { type: 'button', class: 'pillar add', onclick: () => { pillars.push({ navn: '', beskrivelse: '' }); render(); } }, '+ Tilføj brandsøjle') : null
    ),
    el('label', { class: 'field-label', for: 'vision', style: 'margin-top:18px' }, 'Vision og rolle i kundens liv'),
    el('textarea', { id: 'vision', style: 'min-height:64px', placeholder: 'Hvilken rolle vil brandet spille for kunden?', oninput: (e) => { b.vision = e.target.value; } }, txt(b.vision))
  );
}

function platformsFromSignals(p) {
  const sig = p && p.signaler;
  const ids = new Set((sig?.kanaler || []).map((k) => k.id));
  const ads = sig?.annoncering || [];
  const out = new Set();
  if (ids.has('facebook') || ids.has('instagram') || ads.includes('Meta-pixel')) out.add('meta');
  if (ids.has('instagram') || ids.has('tiktok')) out.add('stories');
  if (ads.includes('Google Ads-tag')) out.add('google');
  if (ids.has('snapchat') || ads.includes('Snap-pixel')) out.add('snapchat');
  if (ids.has('nyhedsbrev')) out.add('nyhedsbrev');
  const list = PLATFORMS.map((x) => x.id).filter((id) => out.has(id));
  return list.length ? list : ['meta', 'google', 'nyhedsbrev'];
}

const NOW_STATUS = {
  rammer: ['ok', 'Forsiden rammer konteksten'],
  delvist: ['half', 'Forsiden rammer delvist'],
  mangler: ['miss', 'Forsiden rammer ikke konteksten']
};

function nowCheck(p) {
  const n = p.nuTjek;
  if (!n || !NOW_STATUS[n.status]) return null;
  const [cls, label] = NOW_STATUS[n.status];
  return el('section', { class: `card now-check ${cls}` },
    el('div', { class: 'now-head' }, el('span', { class: 'now-dot' }), el('div', {}, el('div', { class: 'eyebrow-dark' }, 'Lige nu-tjek'), el('h2', {}, label))),
    el('div', { class: 'now-grid' },
      n.forsideTaler ? el('div', {}, el('div', { class: 'label' }, 'Forsiden taler om'), el('p', {}, txt(n.forsideTaler))) : null,
      n.relevantNu ? el('div', {}, el('div', { class: 'label' }, 'Relevant for jer lige nu'), el('p', {}, txt(n.relevantNu))) : null),
    n.forslag ? el('div', { class: 'now-tip' }, icon('bulb', 16), el('span', {}, el('b', {}, 'Hurtig gevinst: '), txt(n.forslag))) : null
  );
}

function foundOnSite(p) {
  const sig = p.signaler || {};
  const kanaler = arr(sig.kanaler);
  const ads = arr(sig.annoncering);
  const args = arr(p.argumenter);
  const temaer = arr(p.indholdstemaer);
  const data = arr(sig.data);
  if (!kanaler.length && !ads.length && !args.length && !temaer.length && !data.length) return null;
  return el('section', { class: 'card found' },
    el('h2', { class: 'card-title', style: 'margin:0 0 4px' }, icon('search', 20, 'ic title-ic'), 'Fundet på sitet'),
    el('p', { class: 'muted', style: 'margin:0 0 14px;font-size:14px' }, 'Bruges til at foreslå kanaler og gøre budskaberne konkrete.'),
    kanaler.length ? [el('div', { class: 'label' }, 'Kanaler I allerede har'), el('div', { class: 'chips', style: 'margin-bottom:12px' }, ...kanaler.map((k) => el('span', { class: 'chip', title: k.kilde }, icon('check', 13), txt(k.navn))))] : null,
    ads.length ? [el('div', { class: 'label' }, 'Annoncering, der ser ud til at være i brug'), el('div', { class: 'chips', style: 'margin-bottom:12px' }, ...ads.map((a) => el('span', { class: 'chip soft' }, txt(a))))] : null,
    data.length ? [el('div', { class: 'label' }, 'Datakilder, I kan aktivere'), el('div', { class: 'chips', style: 'margin-bottom:12px' }, ...data.map((d) => el('span', { class: 'pill data' }, icon('check', 12), txt(d.navn))))] : null,
    temaer.length ? [el('div', { class: 'label' }, 'Temaer, I allerede skriver om'), el('div', { class: 'chips', style: 'margin-bottom:12px' }, ...temaer.map((t) => el('span', { class: 'chip soft' }, txt(t))))] : null,
    args.length ? [el('div', { class: 'label' }, 'Argumenter, copyen kan bruge'), el('ul', { class: 'carriers' }, ...args.map((a) => el('li', {}, icon('check', 16), el('span', {}, txt(a)))))] : null,
    sig.tagManager && !ads.length ? el('p', { class: 'muted', style: 'font-size:13px;margin:10px 0 0' }, 'Sitet bruger Google Tag Manager, så annonceringspixels kan være skjult for analysen.') : null
  );
}

function editSection(key, ic, title, summary, editor, opts = {}) {
  const open = !!state.edit[key];
  return el('section', { class: `card esec${open ? ' open' : ''}${opts.className ? ' ' + opts.className : ''}` },
    el('div', { class: 'esec-head' },
      el('h2', { class: 'card-title', style: 'margin:0' }, icon(ic, 20, 'ic title-ic'), title),
      el('button', { type: 'button', class: 'btn small ghost', 'aria-expanded': String(open), onclick: () => { state.edit[key] = !open; render(); } }, open ? 'Færdig' : 'Ret')),
    open ? el('div', { class: 'esec-body' }, editor()) : el('div', { class: 'esec-sum' }, summary)
  );
}

const FORRETNING_LABEL = { webshop: 'Webshop', butik: 'Fysiske butikker', booking: 'Tidsbestilling og ydelser', rejser: 'Rejser, transport og oplevelser', restaurant: 'Restaurant, café eller hotel', b2b: 'B2B-løsninger og rådgivning', abonnement: 'Abonnement eller software', organisation: 'Organisation eller offentlig', andet: 'Andet' };
const KOEB_LABEL = { spontan: 'Spontant køb (0-7 dage)', planlagt: 'Planlagt køb (2-6 uger)', arrangement: 'Arrangement (2-6 måneder)', b2b: 'B2B med budget (3-12 måneder)' };
const KUNDER_LABEL = { private: 'B2C', virksomheder: 'B2B', begge: 'B2C og B2B' };

function renderProfile() {
  const p = state.profile;
  p.produkter = arr(p.produkter);
  p.kundetyper = arr(p.kundetyper);
  const b = brandOf(p);
  const addInput = el('input', { type: 'text', placeholder: 'Tilføj produkt eller ydelse', 'aria-label': 'Tilføj produkt eller ydelse' });
  const addProduct = () => { const v = addInput.value.trim(); if (v) { p.produkter.push(v); render(); } };

  const go = async () => {
    try {
      p.brand.soejler = p.brand.soejler.filter((x) => txt(x.navn).trim());
      state.calendar = await api('calendar', { profile: p }, 'Laver din kontekstkalender');
      state.sharpenDirty = false; state.campaignResults = {}; state.campaign = null;
      track('kalender'); state.share = null; state.shared = null; state.shareId = null; state.effekt = []; state.effectForm = null; state.benchmark = null; state.benchmarkFailed = false; state.briefs = {}; state.forecast = null; state.forecastFailed = false;
      state.packages = {}; state.votes = {}; state.suggestDone = false; state.suggestOpen = false; state.pillarFilter = ''; state.onlyBrand = false; state.moreOpen = false; state.channelsOpen = false;
      const items = arr(state.calendar.oejeblikke);
      state.selectedId = (items.find((m) => m.dato && m.id !== 'loenningsdag') || items[0] || {}).id || null;
      setView('calendar');
    } catch (err) { showError(err); }
  };

  const pillars = b.soejler.filter((x) => txt(x.navn).trim());
  return el('div', { class: 'wrap', style: 'padding-bottom:64px' },
    el('h1', { class: 'page-title' }, 'Sådan forstår vi ', !state.useDescription && state.url ? state.url.replace(/^https?:\/\//, '').replace(/\/$/, '') : txt(p.navn)),
    el('p', { class: 'muted', style: 'margin:0 0 28px;font-size:18px;max-width:720px' }, txt(p.beskrivelse), ' Ser det rigtigt ud, kan du gå direkte videre. Ellers klik på "Ret" ved det, der skal justeres.'),
    el('div', { class: 'row' },
      el('div', { class: 'grow stack' },
        nowCheck(p),
        editSection('brand', 'pillars', 'Brand-DNA',
          [el('div', { class: 'sum-promise' }, txt(b.loefte) || 'Intet brandløfte endnu'),
            pillars.length ? el('div', { class: 'chips' }, ...pillars.map((x) => pillarTag(x.navn))) : null],
          () => brandCard(p), { className: 'brand-sum' }),
        el('div', { class: 'sum-grid' },
          editSection('segmenter', 'users', 'Målgrupper og segmenter',
            el('ul', { class: 'sum-list' }, ...p.kundetyper.map((k) => el('li', {}, el('b', {}, txt(k.navn)), k.beskrivelse ? el('span', { class: 'muted' }, ' · ', txt(k.beskrivelse)) : null))),
            () => [el('p', { class: 'muted', style: 'margin:0 0 12px;font-size:15px' }, 'Hver kontekst får et budskab pr. segment.'),
              el('div', { class: 'types' }, ...p.kundetyper.map((k) => el('div', { class: 'type' },
                el('input', { value: txt(k.navn), 'aria-label': 'Segment', oninput: (e) => { k.navn = e.target.value; } }),
                el('textarea', { 'aria-label': 'Beskrivelse af segment', oninput: (e) => { k.beskrivelse = e.target.value; } }, txt(k.beskrivelse)))))]),
          editSection('produkter', 'tag', 'Produkter og ydelser',
            el('div', { class: 'chips' }, ...p.produkter.map((x) => el('span', { class: 'chip' }, x))),
            () => [el('div', { class: 'chips' }, ...p.produkter.map((x, i) => el('span', { class: 'chip' }, x, el('button', { type: 'button', 'aria-label': `Fjern ${x}`, onclick: () => { p.produkter.splice(i, 1); render(); } }, '×')))),
              el('div', { class: 'add-chip' }, addInput, el('button', { type: 'button', class: 'btn small ghost', onclick: addProduct }, 'Tilføj'))]),
          editSection('maal', 'target', 'Målretning',
            el('ul', { class: 'sum-list' },
              el('li', {}, el('b', {}, 'Branche: '), txt(p.branche)),
              p.forretning ? el('li', {}, el('b', {}, 'Forretning: '), FORRETNING_LABEL[p.forretning] || txt(p.forretning), p.konvertering ? ` · kunden skal ${txt(p.konvertering)}` : '') : null,
              el('li', {}, el('b', {}, 'Købsrejse: '), KOEB_LABEL[p.koebsrejse] || txt(p.koebsrejse)),
              el('li', {}, el('b', {}, 'Marked: '), txt(p.marked), p.omraade && p.marked !== 'hele landet' ? ` (${p.omraade})` : ''),
              el('li', {}, el('b', {}, 'Kunder: '), KUNDER_LABEL[p.kunder] || txt(p.kunder))),
            () => [
              el('div', { class: 'field-label' }, 'Branche'),
              el('select', { class: 'input sm', style: 'max-width:420px;margin-bottom:16px', 'aria-label': 'Branche', onchange: (e) => { p.branche = e.target.value; } },
                ...BRANCHER.map((x) => el('option', { value: x, selected: p.branche === x }, x))),
              el('div', { class: 'field-label' }, 'Forretningstype'),
              el('p', { class: 'muted', style: 'margin:0 0 8px;font-size:14px' }, 'Styrer sprog, call to action og forslag til jeres sider.'),
              el('select', { class: 'input sm', style: 'max-width:420px;margin-bottom:10px', 'aria-label': 'Forretningstype', onchange: (e) => { p.forretning = e.target.value; } },
                ...Object.entries(FORRETNING_LABEL).map(([v, l]) => el('option', { value: v, selected: p.forretning === v }, l))),
              el('label', { class: 'field-label', for: 'konv', style: 'font-weight:500;font-size:14px' }, 'Det vigtigste, kunden skal gøre'),
              el('input', { id: 'konv', class: 'input', style: 'height:44px;max-width:420px;margin-bottom:16px', placeholder: 'Fx booke en rejse, bestille tid, købe online', value: txt(p.konvertering), oninput: (e) => { p.konvertering = e.target.value; } }),
              el('div', { class: 'field-label' }, 'Købsrejse og lead time'),
              el('p', { class: 'muted', style: 'margin:0 0 8px;font-size:14px' }, 'Bestemmer, hvor tidligt kommunikationen skal starte før hver kontekst.'),
              choiceGroup('Købsrejse', 'koebsrejse', [['spontan', 'Spontant', '0-7 dage før'], ['planlagt', 'Planlagt', '2-6 uger før'], ['arrangement', 'Arrangement', '2-6 måneder før'], ['b2b', 'B2B med budget', '3-12 måneder før']]),
              el('div', { class: 'field-label', style: 'margin-top:16px' }, 'Geografisk målretning'),
              choiceGroup('Markedsområde', 'marked', [['lokalt', 'Lokalt'], ['regionalt', 'Regionalt'], ['hele landet', 'Hele landet']]),
              p.marked !== 'hele landet' ? el('div', { style: 'margin-top:12px;max-width:420px' },
                el('label', { class: 'field-label', for: 'omraade' }, 'By eller landsdel'),
                el('input', { id: 'omraade', class: 'input', style: 'height:48px;font-size:16px', value: txt(p.omraade), oninput: (e) => { p.omraade = e.target.value; } })) : null,
              el('div', { class: 'field-label', style: 'margin-top:16px' }, 'Forretningsmodel'),
              choiceGroup('Kunder', 'kunder', [['private', 'B2C'], ['virksomheder', 'B2B'], ['begge', 'B2C og B2B']])
            ]),
          editSection('tone', 'chat', 'Tone of voice',
            [el('p', { style: 'margin:0' }, txt(p.tone)), p.toneEksempel ? el('p', { class: 'muted', style: 'font-size:14px;margin:8px 0 0' }, 'Fra websitet: "', p.toneEksempel, '"') : null],
            () => [el('textarea', { 'aria-label': 'Tone of voice', style: 'min-height:80px', oninput: (e) => { p.tone = e.target.value; } }, txt(p.tone)),
              p.toneEksempel ? el('p', { class: 'muted', style: 'font-size:14px;margin:10px 0 0' }, 'Eksempel fra websitet: "', p.toneEksempel, '"') : null])
        ),
        foundOnSite(p),
        sharpenSection(p)
      ),
      el('aside', { class: 'side stack sticky-side' },
        el('div', { class: 'dark' },
          el('div', { class: 'display', style: 'font-size:24px;font-weight:700;margin-bottom:6px' }, 'Ser det rigtigt ud?'),
          el('p', { style: 'margin:0 0 16px;color:#C7CCD6;font-size:15px' }, 'Så laver vi din kontekstkalender for de næste 12 måneder, styret af dit brand. Det tager 1-2 minutter.'),
          el('button', { class: 'btn', style: 'width:100%;background:#fff;color:#15181D', onclick: go }, 'Generér kontekstkalender →'),
          errorBox()
        ),
        el('button', { class: 'linkish', onclick: () => setView('start') }, '← Start forfra')
      )
    )
  );
}

// ---------- Gør forslagene skarpere (frivilligt) ----------

const MONTHS_SHORT = ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
const SEASON_LEVELS = { 0: ['–', 'Ikke angivet'], 1: ['Lav', 'Lavsæson'], 2: ['Mellem', 'Mellemsæson'], 3: ['Høj', 'Højsæson'] };

function sharpenCount(e) {
  if (!e) return 0;
  return [arr(e.saeson).some((v) => v), txt(e.maal).trim(), txt(e.datoer).trim(), txt(e.aldrig).trim(), e.budget || txt(e.ressourcer).trim(), txt(e.differentiering).trim()].filter(Boolean).length;
}

function sharpenSection(p) {
  const e = p.ekstra = p.ekstra || { saeson: Array(12).fill(0) };
  if (!Array.isArray(e.saeson) || e.saeson.length !== 12) e.saeson = Array(12).fill(0);
  const open = state.sharpenOpen;
  const n = sharpenCount(e);
  const changed = () => { if (state.calendar) state.sharpenDirty = true; };
  const area = (id, label, hint, key, ph) => el('div', { class: 'sh-field' },
    el('label', { class: 'field-label', for: id }, label), hint ? el('p', { class: 'sh-hint' }, hint) : null,
    el('textarea', { id, placeholder: ph, maxlength: 400, oninput: (ev) => { e[key] = ev.target.value; changed(); } }, txt(e[key])));
  const comp = state.competitors || { urls: arr(e.konkurrentUrls).length ? [...e.konkurrentUrls] : [''] };
  state.competitors = comp;
  const runComp = async () => {
    const urls = comp.urls.map((u) => u.trim()).filter(Boolean);
    if (!urls.length) { comp.error = 'Skriv mindst én adresse.'; return render(); }
    comp.error = '';
    try {
      const r = await api('competitors', { profile: p, urls }, 'Analyserer konkurrenter');
      comp.result = r;
      e.konkurrentUrls = urls;
      e.differentiering = [txt(r.differentiering), arr(r.ledigePladser).length ? `Ledige pladser: ${arr(r.ledigePladser).join('; ')}.` : ''].join(' ').trim();
      changed();
      track('konkurrenter');
      render();
    } catch (err) { comp.error = err.message; render(); }
  };
  return el('section', { class: `card sharpen${open ? ' open' : ''}` },
    el('button', { type: 'button', class: 'sh-head', 'aria-expanded': String(!!open), onclick: () => { state.sharpenOpen = !open; render(); } },
      el('span', { class: 'sh-ic' }, icon('target', 20)),
      el('span', { class: 'sh-title' }, el('b', {}, 'Gør forslagene skarpere'), el('small', {}, n ? `${n} af 6 udfyldt. Alt er frivilligt.` : 'Frivilligt. Det, websitet ikke kan fortælle: sæson, mål, egne datoer, ressourcer og konkurrenter.')),
      el('span', { class: 'sh-chev', 'aria-hidden': 'true' }, open ? '–' : '+')),
    open ? el('div', { class: 'sh-body' },
      state.sharpenDirty ? el('div', { class: 'tip', style: 'margin:0 0 16px' }, el('p', { style: 'margin:0' }, 'Generér kontekstkalenderen igen for at bruge ændringerne.')) : null,
      el('div', { class: 'sh-field' },
        el('div', { class: 'field-label' }, 'Jeres sæson'),
        el('p', { class: 'sh-hint' }, 'Klik på hver måned for at skifte mellem lav, mellem og høj. Så lægges brandmomenter og kampagnestart efter jeres efterspørgsel.'),
        el('div', { class: 'season', role: 'group', 'aria-label': 'Sæson pr. måned' }, ...MONTHS_SHORT.map((mn, i) => {
          const v = e.saeson[i] || 0;
          return el('button', { type: 'button', class: `sz sz-${v}`, 'aria-label': `${mn}: ${SEASON_LEVELS[v][1]}`, onclick: () => { e.saeson[i] = (v + 1) % 4; changed(); render(); } },
            el('span', { class: 'sz-bar', style: `height:${[6, 14, 26, 40][v]}px` }), el('b', {}, mn), el('small', {}, SEASON_LEVELS[v][0]));
        }))),
      area('sh-maal', 'Årets mål og fokus', 'Hvad skal sælge mere, hvad lanceres, hvad er nyt?', 'maal', 'Fx: Flere bookinger i lavsæsonen og lancering af ny rute til Bergen i maj.'),
      area('sh-datoer', 'Egne datoer og begivenheder', 'Jubilæer, events, udsalg og lanceringer. Skriv dato og navn.', 'datoer', 'Fx: 1. april 25-års jubilæum. 15.-17. august sommerfestival om bord.'),
      el('div', { class: 'sh-field' },
        el('label', { class: 'field-label', for: 'sh-aldrig' }, 'Det gør vi aldrig'),
        el('input', { id: 'sh-aldrig', class: 'input', style: 'height:46px', maxlength: 300, placeholder: 'Fx: Vi deltager ikke i Black Friday og giver ikke rabatter.', value: txt(e.aldrig), oninput: (ev) => { e.aldrig = ev.target.value; changed(); } })),
      el('div', { class: 'sh-field' },
        el('div', { class: 'field-label' }, 'Ressourcer'),
        el('p', { class: 'sh-hint' }, 'Mediebudget pr. måned og hvad I selv kan producere.'),
        el('div', { class: 'chips', style: 'margin-bottom:10px' }, ...[['lille', 'Under 10.000 kr.'], ['mellem', '10.000-50.000 kr.'], ['stort', 'Over 50.000 kr.']].map(([v, l]) =>
          el('button', { type: 'button', class: `chip pick${e.budget === v ? ' on' : ''}`, 'aria-pressed': String(e.budget === v), onclick: () => { e.budget = e.budget === v ? '' : v; changed(); render(); } }, l))),
        el('input', { class: 'input', style: 'height:46px', 'aria-label': 'Hvad kan I producere', maxlength: 300, placeholder: 'Fx: Vi er 2 i marketing, laver ikke video, og har ét nyhedsbrev om måneden.', value: txt(e.ressourcer), oninput: (ev) => { e.ressourcer = ev.target.value; changed(); } })),
      el('div', { class: 'sh-field' },
        el('div', { class: 'field-label' }, 'Konkurrenter'),
        el('p', { class: 'sh-hint' }, 'Op til 3 websites. Vi læser forsiderne og finder, hvor I kan skille jer ud. Kun en kort opsummering bruges videre.'),
        ...comp.urls.map((u, i) => el('div', { class: 'web-add', style: 'margin-top:6px' },
          el('input', { class: 'input', 'aria-label': `Konkurrent ${i + 1}`, placeholder: 'konkurrent.dk', value: u, oninput: (ev) => { comp.urls[i] = ev.target.value; } }),
          comp.urls.length > 1 ? el('button', { type: 'button', class: 'btn ghost small', 'aria-label': 'Fjern', onclick: () => { comp.urls.splice(i, 1); render(); } }, '×') : null)),
        el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;margin-top:10px' },
          comp.urls.length < 3 ? el('button', { type: 'button', class: 'btn ghost small', onclick: () => { comp.urls.push(''); render(); } }, '+ Tilføj konkurrent') : null,
          el('button', { type: 'button', class: 'btn small', onclick: runComp }, comp.result || e.differentiering ? 'Analysér igen' : 'Analysér konkurrenter')),
        comp.error ? el('div', { class: 'error', style: 'margin-top:10px' }, comp.error) : null,
        comp.result ? el('div', { class: 'comp-res' },
          ...arr(comp.result.konkurrenter).map((k) => el('div', { class: 'comp-card' }, el('b', {}, txt(k.navn)), el('p', {}, txt(k.positionering)), el('div', { class: 'chips' }, ...arr(k.budskaber).map((b) => el('span', { class: 'pill' }, txt(b)))))),
          el('div', { class: 'comp-diff' }, el('div', { class: 'label', style: 'margin-top:0' }, 'Det kan I eje'), el('p', {}, txt(comp.result.differentiering)),
            arr(comp.result.ledigePladser).length ? el('ul', { class: 'carriers' }, ...arr(comp.result.ledigePladser).map((x) => el('li', {}, icon('sparkle', 15), el('span', {}, txt(x))))) : null),
          ...arr(comp.result.fejl).map((f) => el('p', { class: 'muted', style: 'font-size:13px;margin:6px 0 0' }, `${prettyUrl(f.url)}: ${f.fejl}`)))
          : e.differentiering ? el('div', { class: 'comp-diff' }, el('div', { class: 'label', style: 'margin-top:0' }, 'Det kan I eje'), el('p', {}, txt(e.differentiering))) : null),
      el('p', { class: 'privacy-line', style: 'margin-top:4px' }, icon('check', 14), el('span', {}, 'Skriv aldrig persondata, kundelister eller fortrolige tal. Teksten bruges kun til at lave forslagene og gemmes ikke, medmindre I deler kalenderen.'))
    ) : null);
}

// ---------- 3. Kalender ----------

function selected() {
  return arr(state.calendar?.oejeblikke).find((m) => m.id === state.selectedId) || null;
}

function dimmed(m) {
  if (state.onlyBrand && !isBrandMoment(m)) return true;
  if (state.pillarFilter && txt(m.soejle).trim().toLowerCase() !== state.pillarFilter.toLowerCase()) return true;
  return false;
}

function itemButton(m) {
  const sel = m.id === state.selectedId;
  const big = isBrandMoment(m);
  const wx = m.type === 'vejr' ? weatherHit(m) : null;
  const live = wx && !wx.none;
  return el('button', {
    type: 'button', class: `m-item t-${m.type}${sel ? ' sel' : ''}${big ? ' big' : ''}${dimmed(m) ? ' dim' : ''}`, 'aria-pressed': String(sel),
    onclick: () => { state.selectedId = m.id; render(); }
  }, el('span', { class: 'm-ic' }, icon(contextIcon(m), 18)), el('span', { class: 'm-txt' },
    (isNew(m) || big || live) ? el('span', { class: 'badges' }, live ? el('span', { class: 'wx-badge' }, '● ', txt(wx.label)) : null, big ? el('span', { class: 'bm-badge', title: 'Brandmoment' }, icon('star', 11), el('span', { class: 'bm-txt' }, 'Brandmoment')) : null, isNew(m) ? el('span', { class: 'new-badge', title: 'Fundet specifikt til jer' }, 'Fundet til jer') : null) : null,
    el('b', {}, txt(m.navn)), el('span', {}, txt(m.hvornaar)),
    m.soejle ? pillarTag(m.soejle, 'sm') : null));
}

function secHead(num, id, title, desc, extra) {
  return el('div', { class: 'sec-head', id },
    el('span', { class: 'sec-num' }, String(num)),
    el('div', { class: 'sec-txt' }, el('h2', {}, title), desc ? el('p', {}, desc) : null),
    extra || null);
}

function jumpNav(links) {
  return el('nav', { class: 'jump', 'aria-label': 'Afsnit på siden' },
    el('span', { class: 'jump-label' }, 'På siden:'),
    ...links.filter(Boolean).map(([n, id, t]) => el('a', { href: '#' + id, onclick: (e) => { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }, el('span', {}, String(n)), t)));
}

function hasContentData() { return arr(state.profile?.indholdstemaer).length > 0; }

function contentGaps(items) {
  if (!hasContentData()) return null;
  const relevant = items.filter((m) => m.id !== 'loenningsdag');
  const missing = relevant.filter((m) => !m.harIndhold);
  const covered = relevant.filter((m) => m.harIndhold);
  const missingBig = missing.filter(isBrandMoment);
  const chip = (m) => el('button', { type: 'button', class: `gap-chip${m.id === state.selectedId ? ' sel' : ''}`, onclick: () => { state.selectedId = m.id; render(); document.querySelector('.detail')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }, isBrandMoment(m) ? icon('star', 12) : null, txt(m.navn));
  return el('section', { class: 'card gaps' },
    el('div', { class: 'gaps-head' },
      el('div', {}, el('h3', {}, icon('bulb', 18), 'Indholdshuller'),
        el('p', { class: 'muted' }, EN ? `${missing.length} of ${relevant.length} contexts lack content on your site${missingBig.length ? `, including ${missingBig.length} brand moment${missingBig.length > 1 ? 's' : ''}` : ''}. They are obvious topics for guides, articles or landing pages.` : `${missing.length} af ${relevant.length} kontekster mangler indhold på jeres site${missingBig.length ? `, heriblandt ${missingBig.length} brandmoment${missingBig.length > 1 ? 'er' : ''}` : ''}. Det er oplagte emner til guides, artikler eller landingssider.`)),
      el('div', { class: 'gaps-side' }, el('div', { class: 'gaps-meter', 'aria-hidden': 'true' }, el('span', { style: `width:${relevant.length ? Math.round((covered.length / relevant.length) * 100) : 0}%` })), el('small', {}, `${covered.length} af ${relevant.length} dækket`))),
    el('div', { class: 'gaps-cols' },
      el('div', {}, el('div', { class: 'label' }, 'Mangler indhold'), el('div', { class: 'gap-list' }, ...(missing.length ? missing.map(chip) : [el('span', { class: 'muted' }, 'Ingen. Flot dækket.')]))),
      covered.length ? el('div', {}, el('div', { class: 'label' }, 'Har allerede indhold'), el('div', { class: 'gap-list covered' }, ...covered.map(chip))) : null)
  );
}

function brandThread(items) {
  const p = state.profile;
  const b = brandOf(p);
  const pillars = b.soejler.filter((x) => txt(x.navn).trim());
  const counts = pillars.map((x) => items.filter((m) => txt(m.soejle).trim().toLowerCase() === txt(x.navn).trim().toLowerCase()).length);
  const max = Math.max(1, ...counts);
  const nBrand = items.filter(isBrandMoment).length;
  if (!pillars.length && !state.calendar.roedTraad) return null;
  return el('section', { class: 'thread' },
    el('div', { class: 'thread-main' },
      b.loefte ? el('div', { class: 'thread-promise' }, txt(b.loefte)) : null,
      state.calendar.roedTraad ? el('p', {}, txt(state.calendar.roedTraad)) : null,
      el('div', { class: 'thread-stat' }, icon('star', 16), `${nBrand} brandmomenter samler årets indsats. Resten er taktiske aktiveringer, der holder tråden.`)
    ),
    pillars.length ? el('div', { class: 'thread-pillars' },
      el('div', { class: 'eyebrow' }, 'Brandsøjler i året · klik for at filtrere'),
      ...pillars.map((x, i) => {
        const on = state.pillarFilter.toLowerCase() === txt(x.navn).trim().toLowerCase();
        return el('button', { type: 'button', class: `thread-bar ${PILLAR_COLORS[i]}${on ? ' on' : ''}`, 'aria-pressed': String(on), onclick: () => { state.pillarFilter = on ? '' : txt(x.navn).trim(); render(); } },
          el('span', { class: 'tb-name' }, el('i', {}), txt(x.navn)),
          el('span', { class: 'tb-track' }, el('span', { class: 'tb-fill', style: `width:${Math.round((counts[i] / max) * 100)}%` })),
          el('span', { class: 'tb-n' }, String(counts[i])));
      })
    ) : null
  );
}

function isNew(m) {
  return Boolean(m && (m.nyt || String(m.id).startsWith('ny-')));
}

function downloadFile(name, content, type) {
  const blob = new Blob([content], { type });
  const a = el('a', { href: URL.createObjectURL(blob), download: name });
  document.body.append(a); a.click(); a.remove();
}

function icsEscape(s) { return txt(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n'); }

// ---------- Kampagnestart og deadline-radar ----------

const MONTHS_DA = ['januar', 'februar', 'marts', 'april', 'maj', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'december'];
const LEAD_DAYS = { spontan: 7, planlagt: 28, arrangement: 75, b2b: 120 };

function parseDate(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(txt(iso))) return null;
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function dayDiff(a, b) { return Math.round((Date.UTC(a.getFullYear(), a.getMonth(), a.getDate()) - Date.UTC(b.getFullYear(), b.getMonth(), b.getDate())) / 86400000); }

const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function fmtDate(d) { return EN ? `${d.getDate()} ${MONTHS_EN[d.getMonth()]}` : `${d.getDate()}. ${MONTHS_DA[d.getMonth()]}`; }

// Kampagnestart: læs datoen fra AI'ens tekst ("Fra 8. marts"), ellers træk lead time fra kontekstens dato.
function campaignStart(m) {
  const event = parseDate(m.dato);
  if (!event) return null;
  const low = txt(m.start).toLowerCase();
  const da = low.match(/(\d{1,2})\.\s*(januar|februar|marts|april|maj|juni|juli|august|september|oktober|november|december)/);
  const en = low.match(/(\d{1,2})(?:st|nd|rd|th)?\s+(january|february|march|april|may|june|july|august|september|october|november|december)/) || (() => { const x = low.match(/(january|february|march|april|may|june|july|august|september|october|november|december)\s+(\d{1,2})/); return x ? [x[0], x[2], x[1]] : null; })();
  const hit = da ? [da[0], da[1], MONTHS_DA.indexOf(da[2])] : en ? [en[0], en[1], MONTHS_EN.map((x) => x.toLowerCase()).indexOf(en[2])] : null;
  if (hit && hit[2] >= 0) {
    const mo = hit[2];
    let d = new Date(event.getFullYear(), mo, Number(hit[1]));
    if (d > event) d = new Date(event.getFullYear() - 1, mo, Number(hit[1]));
    if (dayDiff(event, d) <= 365) return d;
  }
  const lead = LEAD_DAYS[state.profile?.koebsrejse] || 28;
  const d = new Date(event); d.setDate(d.getDate() - lead);
  return d;
}

function radarItems() {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  return arr(state.calendar?.oejeblikke)
    .filter((m) => m.id !== 'loenningsdag')
    .map((m) => ({ m, start: campaignStart(m), event: parseDate(m.dato) }))
    .filter((x) => x.start && x.event && dayDiff(x.event, today) >= 0 && dayDiff(x.start, today) <= 30)
    .sort((a, b) => a.start - b.start || (isBrandMoment(b.m) - isBrandMoment(a.m)))
    .slice(0, 6)
    .map((x) => ({ ...x, inDays: dayDiff(x.start, today), toEvent: dayDiff(x.event, today) }));
}

function radar() {
  const list = radarItems();
  const alerts = weatherAlerts();
  if (!list.length && !alerts.length) return null;
  const open = (id) => { state.selectedId = id; render(); document.querySelector('.detail')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  return el('section', { class: 'radar' },
    ...alerts.map((a) => el('button', { type: 'button', class: 'radar-item wx', onclick: () => open(a.m.id) },
      el('span', { class: 'radar-when wx' }, icon(contextIcon(a.m), 16), a.label),
      el('span', { class: 'radar-txt' }, el('b', {}, txt(a.m.navn)), el('span', {}, `${a.detail}${tr(' Gør kreativerne klar nu.')}`)))),
    ...list.map((x) => {
      const late = x.inDays < 0;
      const now = x.inDays === 0;
      const when = late ? 'Start nu' : now ? 'Start i dag' : x.inDays === 1 ? 'I morgen' : `Om ${x.inDays} dage`;
      return el('button', { type: 'button', class: `radar-item${late || now ? ' hot' : ''}${isBrandMoment(x.m) ? ' big' : ''}`, onclick: () => open(x.m.id) },
        el('span', { class: 'radar-when' }, when),
        el('span', { class: 'radar-txt' },
          el('b', {}, isBrandMoment(x.m) ? icon('star', 13) : null, txt(x.m.navn)),
          el('span', {}, late ? `Kampagnen burde være startet ${fmtDate(x.start)}. ${txt(x.m.navn)} er om ${x.toEvent} dage.` : `Kampagnestart ${fmtDate(x.start)}. Selve konteksten er ${fmtDate(x.event)}.`)));
    })
  );
}

// ---------- Live vejr ----------

const DAYS_DA = EN ? ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] : ['søndag', 'mandag', 'tirsdag', 'onsdag', 'torsdag', 'fredag', 'lørdag'];
const WX_RULES = [
  { re: /sne|snevejr|hvid|snow/i, test: (d) => d.sne >= 0.5, label: 'Sne', detail: (d, st) => (EN ? `Forecast: snow in ${st} ${dayName(d.dato)}.` : `Prognose: sne i ${st} ${dayName(d.dato)}.`) },
  { re: /frost|nattefrost|glat|isvejr|minus|freez|icy/i, test: (d) => d.min < 0, label: 'Frost', detail: (d, st) => (EN ? `Forecast: down to ${deg(d.min)}° in ${st} ${dayName(d.dato)}.` : `Prognose: ned til ${deg(d.min)}° i ${st} ${dayName(d.dato)}.`) },
  { re: /storm|blæs|vind|wind|gale/i, test: (d) => d.vindstoed >= 20, label: 'Blæst', detail: (d, st) => (EN ? `Forecast: gusts up to ${Math.round(d.vindstoed)} m/s in ${st} ${dayName(d.dato)}.` : `Prognose: vindstød op til ${Math.round(d.vindstoed)} m/s i ${st} ${dayName(d.dato)}.`) },
  { re: /hedebølge|hede|varmebølge|tropenat|heatwave|heat wave|hot/i, test: (d) => d.max >= 25, label: 'Varme', detail: (d, st) => (EN ? `Forecast: up to ${deg(d.max)}° in ${st} ${dayName(d.dato)}.` : `Prognose: op til ${deg(d.max)}° i ${st} ${dayName(d.dato)}.`) },
  { re: /første (varme|lune|sol)|forårsdag|sommerdag|solskin|grill|varm|first (warm|sunny|spring)|sunny|sunshine|barbecue|bbq|warm/i, test: (d) => d.max >= 15, label: 'Lunt', detail: (d, st) => (EN ? `Forecast: up to ${deg(d.max)}° in ${st} ${dayName(d.dato)}.` : `Prognose: op til ${deg(d.max)}° i ${st} ${dayName(d.dato)}.`) },
  { re: /regn|byge|skybrud|våd|gråvejr|rain|shower|downpour|wet/i, test: (d) => d.regn >= 5, label: 'Regn', detail: (d, st) => (EN ? `Forecast: ${Math.round(d.regn)} mm of rain in ${st} ${dayName(d.dato)}.` : `Prognose: ${Math.round(d.regn)} mm regn i ${st} ${dayName(d.dato)}.`) },
  { re: /kulde|koldt|vinterkulde|cold|chill/i, test: (d) => d.max <= 3, label: 'Kulde', detail: (d, st) => (EN ? `Forecast: at most ${deg(d.max)}° in ${st} ${dayName(d.dato)}.` : `Prognose: højst ${deg(d.max)}° i ${st} ${dayName(d.dato)}.`) }
];

function deg(v) { return Math.abs(v) < 1 ? (EN ? v.toFixed(1) : v.toFixed(1).replace('.', ',')) : String(Math.round(v)); }

function dayShort(iso) {
  const d = parseDate(iso); if (!d) return '';
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const n = dayDiff(d, today);
  return n === 0 ? tr('i dag') : n === 1 ? tr('i morgen') : DAYS_DA[d.getDay()];
}

function dayName(iso) {
  const d = parseDate(iso); if (!d) return '';
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const n = dayDiff(d, today);
  return n === 0 ? tr('i dag') : n === 1 ? tr('i morgen') : EN ? `on ${DAYS_DA[d.getDay()]} (${fmtDate(d)})` : `på ${DAYS_DA[d.getDay()]} (${fmtDate(d)})`;
}

function loadForecast() {
  if (state.forecast || state.forecastLoading || state.forecastFailed) return;
  if (!arr(state.calendar?.oejeblikke).some((m) => m.type === 'vejr')) return;
  state.forecastLoading = true;
  const p = state.profile || {};
  const qs = new URLSearchParams({ marked: txt(p.marked), omraade: txt(p.omraade) });
  fetch(`/api/weather?${qs}`).then((r) => r.ok ? r.json() : Promise.reject())
    .then((data) => { state.forecast = data; })
    .catch(() => { state.forecastFailed = true; })
    .finally(() => { state.forecastLoading = false; if (state.view === 'calendar') render(); });
}

// Første dag i DMI's prognose, hvor en vejr-trigger rammer, på tværs af stederne.
function weatherHit(m) {
  const f = state.forecast;
  if (!f || m.type !== 'vejr') return null;
  const textOf = `${txt(m.navn)} ${txt(m.hvornaar)}`;
  const rule = WX_RULES.find((r) => r.re.test(textOf));
  if (!rule) return null;
  let best = null;
  for (const st of arr(f.steder)) for (const d of arr(st.dage)) {
    if (d.max == null) continue;
    if (rule.test(d) && (!best || d.dato < best.d.dato)) best = { d, st: st.navn };
  }
  return best ? { m, rule, label: `${rule.label} ${dayShort(best.d.dato)}`, detail: rule.detail(best.d, best.st) } : { m, rule, none: true };
}

function weatherAlerts() {
  return arr(state.calendar?.oejeblikke).map(weatherHit).filter((x) => x && !x.none);
}

function forecastStrip() {
  const f = state.forecast;
  if (!f) return state.forecastLoading ? el('p', { class: 'muted', style: 'font-size:14px;margin:0 0 12px' }, 'Henter vejrprognosen…') : null;
  const st = arr(f.steder)[0];
  if (!st) return null;
  return el('div', { class: 'wx-strip' },
    el('div', { class: 'wx-strip-head' }, el('b', {}, `${EN ? 'Forecast for' : 'Prognose for'} ${arr(f.steder).length > 1 ? tr('Danmark') : st.navn}`), el('span', { class: 'muted' }, arr(f.steder).length > 1 ? (EN ? `Shown for ${st.navn}. Triggers are checked in ${arr(f.steder).map((x) => x.navn).join(', ')}.` : `Vist for ${st.navn}. Triggerne tjekkes i ${arr(f.steder).map((x) => x.navn).join(', ')}.`) : 'De næste 2-3 døgn')),
    el('div', { class: 'wx-days' }, ...arr(st.dage).map((d) => {
      const dt = parseDate(d.dato);
      const ic = d.sne >= 0.5 ? 'snow' : d.min < 0 ? 'snow' : d.regn >= 2 ? 'rain' : d.max >= 20 ? 'sun' : 'cloud';
      return el('div', { class: 'wx-day' },
        el('span', { class: 'wx-dn' }, dt ? DAYS_DA[dt.getDay()].slice(0, 3) : ''),
        icon(ic, 18),
        el('b', {}, `${Math.round(d.max)}°`), el('span', { class: 'muted' }, `${Math.round(d.min)}°`),
        d.regn >= 1 ? el('span', { class: 'wx-rain' }, `${Math.round(d.regn)} mm`) : null);
    })),
    el('p', { class: 'muted', style: 'font-size:12px;margin:8px 0 0' }, 'Vejrdata: DMI (Danmarks Meteorologiske Institut), frie data. Prognosen rækker ca. 2,5 døgn frem og opdateres flere gange i døgnet.')
  );
}

function trackVisit() {
  try { if (sessionStorage.getItem('k365-besoeg')) return; sessionStorage.setItem('k365-besoeg', '1'); } catch {}
  track('besoeg');
}

function track(name) {
  try { fetch('/api/feedback', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type: 'event', name }), keepalive: true }).catch(() => {}); } catch {}
}

// ---------- Kalendereksport ----------

function icsFold(line) {
  const out = [];
  let cur = '';
  for (const ch of line) {
    if (new TextEncoder().encode(cur + ch).length > 73) { out.push(cur); cur = ' ' + ch; } else cur += ch;
  }
  out.push(cur);
  return out.join('\r\n');
}

function icsDate(d) { return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`; }

function downloadIcs() {
  const items = arr(state.calendar.oejeblikke).filter((m) => parseDate(m.dato));
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kontekst365//DA', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${icsEscape('Kontekstkalender: ' + txt(state.profile?.navn))}`];
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const event = (uid, day, summary, desc, alarm) => {
    const next = new Date(day); next.setDate(next.getDate() + 1);
    lines.push('BEGIN:VEVENT', `UID:${uid}@kontekst365`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${icsDate(day)}`, `DTEND;VALUE=DATE:${icsDate(next)}`, 'TRANSP:TRANSPARENT', `SUMMARY:${icsEscape(summary)}`, `DESCRIPTION:${icsEscape(desc)}`);
    if (alarm) lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEscape(summary)}`, 'TRIGGER:-PT15H', 'END:VALARM');
    lines.push('END:VEVENT');
  };
  for (const m of items) {
    const day = parseDate(m.dato);
    const start = campaignStart(m);
    const desc = [
      isBrandMoment(m) ? (EN ? 'BRAND MOMENT' : 'BRANDMOMENT') : tr('Taktisk aktivering'),
      m.soejle ? `${tr('Brandsøjle')}: ${txt(m.soejle)}` : '',
      `${tr('Kundeindsigt')}: ${txt(m.behov)}`,
      `Headline: ${txt(m.tekstforslag)}`,
      m.skaevVinkel ? `${tr('Skæv vinkel')}: ${txt(m.skaevVinkel)}` : '',
      ...arr(m.budskaber).map((b) => `${txt(b.kundetype)}: ${txt(b.budskab)}`),
      `${tr('Kanaler')}: ${arr(m.kanaler).join(', ')}`,
      '', EN ? 'From Kontekst365' : 'Fra Kontekst365'
    ].filter((x) => x !== '').join('\n');
    event(`${m.id}-${icsDate(day)}`, day, `${isBrandMoment(m) ? '★ ' : ''}${txt(m.navn)}`, desc, false);
    if (start && start < day) event(`${m.id}-start-${icsDate(start)}`, start, `${tr('Kampagnestart')}: ${txt(m.navn)}`, `${EN ? `Start communicating now. ${txt(m.navn)} is on ${fmtDate(day)}.` : `Start kommunikationen nu. ${txt(m.navn)} er ${fmtDate(day)}.`}\n\n${desc}`, true);
  }
  lines.push('END:VCALENDAR');
  downloadFile('kontekstkalender.ics', lines.map(icsFold).join('\r\n') + '\r\n', 'text/calendar;charset=utf-8');
  track('ics');
}

function weatherGuide() {
  return el('details', { class: 'guide' },
    el('summary', {}, 'Sådan bruger du vejr-triggere i dine kampagner'),
    el('p', {}, 'Vejret ændrer, hvad kunderne har brug for og lyst til, ofte fra den ene dag til den anden. Når budskabet matcher vejret lige nu, opleves det som relevant, uden at du skal bruge kundedata. Det kræver bare, at kreativerne er klar, før vejret skifter.'),
    el('ol', {},
      el('li', {}, el('b', {}, 'Forbered kreativerne på forhånd. '), 'Lav 1-2 annoncevarianter pr. trigger, fx til første frost eller varmebølge, og læg dem klar som pausede annoncer eller annoncesæt.'),
      el('li', {}, el('b', {}, 'Følg prognosen for dit marked. '), 'DMI\'s prognoser på dmi.dk viser vejret flere dage frem. Vil du automatisere, har DMI gratis åbne data, som en udvikler kan koble på.'),
      el('li', {}, el('b', {}, 'Aktivér, når triggeren rammer. '), 'Start kampagnen manuelt 1-2 dage før, prognosen rammer. I Google Ads kan et script læse en vejrprognose og starte eller pause kampagner automatisk.'),
      el('li', {}, el('b', {}, 'Målret geografisk. '), 'Vis kun annoncerne i de områder, hvor vejret faktisk skifter, så budskabet passer til det, kunden oplever.'),
      el('li', {}, el('b', {}, 'Brug vejret i det kreative. '), 'Nævn det, kunden kan mærke ("Frost i nat?"), og vis produktet i den situation. Hold budskabet kort, så det kan skiftes hurtigt ud.')
    )
  );
}

function weatherActivation(s) {
  return el('div', { class: 'tip' },
    el('b', {}, 'Sådan aktiverer du triggeren'),
    el('p', {}, `Hold øje med prognosen for dit marked (${txt(s.geografi)}). Når triggeren rammer (${txt(s.hvornaar)}), starter du de forberedte annoncer i de berørte områder og stopper dem igen, når vejret skifter.`)
  );
}

function creativePicker(makePackage) {
  const n = state.platforms.length;
  const names = PLATFORMS.filter((x) => state.platforms.includes(x.id)).map((x) => x.navn);
  const fromSite = arr(state.profile?.signaler?.kanaler).length > 0;
  return el('div', { class: 'picker' },
    el('div', { class: 'label', style: 'margin-top:16px' }, 'Kreativt input til kanaler'),
    !state.channelsOpen ? el('div', { class: 'ch-sum' },
      el('p', { style: 'margin:0;font-size:14px' }, el('b', {}, n ? names.join(', ') : 'Ingen kanaler valgt')),
      el('p', { class: 'muted', style: 'margin:2px 0 0;font-size:13px' }, fromSite ? 'Valgt ud fra de kanaler, vi fandt på jeres site.' : 'Et godt udgangspunkt for de fleste.'),
      el('button', { type: 'button', class: 'linkish', style: 'margin:4px 0 0', onclick: () => { state.channelsOpen = true; render(); } }, 'Skift kanaler')
    ) : el('div', { class: 'checks-grid' }, ...PLATFORMS.map((pl) => el('label', { class: 'check' },
      el('input', { type: 'checkbox', checked: state.platforms.includes(pl.id), onchange: (e) => {
        state.platforms = e.target.checked ? PLATFORMS.map((x) => x.id).filter((id) => id === pl.id || state.platforms.includes(id)) : state.platforms.filter((id) => id !== pl.id);
        render();
      } }),
      icon(pl.ic, 18, 'ic ch-ic'), el('span', {}, el('b', {}, pl.navn), el('small', {}, pl.note))
    ))),
    el('button', { class: 'btn big', style: 'width:100%;margin-top:12px', disabled: n === 0, onclick: makePackage }, n ? `Generér input til ${n} kanal${n > 1 ? 'er' : ''} →` : 'Vælg mindst én kanal')
  );
}

function renderCalendar() {
  const items = arr(state.calendar.oejeblikke);
  loadForecast();
  loadBenchmark();
  const now = new Date();
  const base = now.getFullYear() * 12 + now.getMonth();
  const cols = Array.from({ length: 12 }, (_, i) => ({ idx: base + i, items: [] }));
  const weather = [];
  const undated = [];
  let monthly = null;
  for (const m of items) {
    if (m.id === 'loenningsdag') { monthly = m; continue; }
    if (!m.dato) { (m.type === 'vejr' ? weather : undated).push(m); continue; }
    const [y, mo] = m.dato.split('-').map(Number);
    const col = cols.find((c) => c.idx === y * 12 + mo - 1);
    if (col) col.items.push(m); else (m.type === 'vejr' ? weather : undated).push(m);
  }
  const s = selected();
  const p = state.profile;

  const makePackage = async () => {
    if (!state.platforms.length) return showError(new Error('Vælg mindst én kanal.'));
    const key = `${s.id}|${state.platforms.join(',')}`;
    state.packageKey = key;
    if (state.packages[key]) { state.typeIdx = 0; state.channelTab = ''; return setView('package'); }
    try {
      state.packages[key] = await api('package', { profile: p, moment: s, platforms: state.platforms }, `Laver kreativt input til ${state.platforms.length} kanal${state.platforms.length > 1 ? 'er' : ''}`);
      state.typeIdx = 0; state.channelTab = '';
      track('pakke');
      setView('package');
    } catch (err) { showError(err); }
  };

  return el('div', { class: 'wrap', style: 'padding-bottom:64px' },
    el('div', { style: 'display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:16px;margin-bottom:20px' },
      el('div', {},
        el('h1', { class: 'page-title' }, `Kontekstkalender for ${txt(p.navn)}`),
        el('p', { class: 'muted', style: 'margin:0;font-size:17px' }, `${items.length} kontekster · ${txt(p.marked)}${p.omraade && p.marked !== 'hele landet' ? ' (' + p.omraade + ')' : ''} · de næste 12 måneder`)
      ),
      el('div', { class: 'cal-actions' },
        state.shared ? null : el('button', { class: 'btn ghost', onclick: () => setView('profile') }, '← Justér profil'),
        el('button', { class: 'btn ghost', onclick: shareCalendar }, icon('share', 16), 'Del'),
        el('button', { class: 'btn ghost', onclick: () => { track('workshop'); setView('workshop'); } }, icon('print', 16), 'Workshopark'),
        el('button', { class: 'btn ghost', onclick: downloadIcs }, icon('download', 16), 'Til kalender')
      )
    ),
    state.shared ? el('div', { class: 'shared-banner' }, icon('share', 16), el('span', {}, el('b', {}, 'Du ser en delt kontekstkalender. '), `Linket virker til ${fmtDate(new Date(state.shared.udloeber))}.`), el('a', { href: '/', class: 'linkish', style: 'margin:0 0 0 auto' }, 'Lav din egen →')) : null,
    state.share ? el('div', { class: 'share-box', role: 'status' },
      el('div', { class: 'share-row' },
        el('input', { class: 'input', readonly: true, value: state.share.url, 'aria-label': 'Delbart link', onfocus: (e) => e.target.select() }),
        el('button', { class: 'btn', onclick: async () => { try { await navigator.clipboard.writeText(state.share.url); state.share.copied = true; render(); } catch { alert('Kopiering blev blokeret af browseren. Markér linket, og kopiér det selv.'); } } }, state.share.copied ? 'Kopieret ✓' : 'Kopiér link'),
        el('button', { class: 'linkish', style: 'margin:0', 'aria-label': 'Luk', onclick: () => { state.share = null; render(); } }, 'Luk')),
      el('p', { class: 'muted', style: 'margin:8px 0 0;font-size:13px' }, `Alle med linket kan se kalenderen. Den gemmes anonymt og slettes automatisk ${fmtDate(new Date(state.share.udloeber))}.`)) : null,
    (() => {
      const tab = state.calTab || 'kalender';
      const rd = radar();
      const tabs = [['kalender', 'calendar', 'Kalender'], ['aar', 'pillars', 'Årsoverblik'], ['effekt', 'chart', 'Effekt']];
      return [
        el('div', { class: 'cal-tabs', role: 'tablist', 'aria-label': 'Visning' }, ...tabs.map(([id, ic, label]) =>
          el('button', { type: 'button', role: 'tab', class: 'cal-tab', 'aria-selected': String(tab === id), onclick: () => { state.calTab = id; render(); } }, icon(ic, 16), label))),
        tab === 'kalender' ? el('p', { class: 'how-to slim' }, icon('bulb', 16), el('span', {}, 'Vælg en kontekst, og lav en kampagne til den.')) : null,
        tab === 'kalender' && rd ? [el('h2', { class: 'sub-h' }, 'Det skal I nu'), rd] : null
      ].flat();
    })(),
    state.calTab === 'aar' ? el('div', { class: 'row' }, el('div', { class: 'grow' },
      (() => { const t = brandThread(items); return t ? [el('h2', { class: 'sub-h', style: 'margin-top:0' }, 'Årets røde tråd'), el('p', { class: 'muted sub-p' }, 'Brandet styrer, konteksterne er anledningen. Klik på en brandsøjle for at filtrere kalenderen.'), t] : []; })(),
      contentGaps(items),
      weather.length ? [el('h2', { class: 'sub-h' }, 'Vejr-triggere'), el('p', { class: 'muted sub-p' }, 'Ingen fast dato. Aktiveres, når vejret ændrer sig i dit marked.'),
        el('div', { class: 'card weather', style: 'margin-top:0' }, forecastStrip(), el('div', { class: 'weather-list compact' }, ...weather.map(itemButton)), weatherGuide())] : null,
      undated.length ? [el('h2', { class: 'sub-h' }, 'Perioder og nye forslag'), el('p', { class: 'muted sub-p' }, 'Kontekster uden fast dato og nye kontekster foreslået af AI.'),
        el('div', { class: 'card' }, el('div', { class: 'weather-list undated compact', style: 'margin-top:0' }, ...undated.map(itemButton)))] : null,
      el('h2', { class: 'sub-h' }, 'Mangler der en kontekst?'), suggestForm()
    ), s ? detailPanel() : null) : null,
    state.calTab === 'effekt' ? el('div', {}, el('p', { class: 'muted', style: 'margin:0 0 14px' }, 'Registrér resultaterne af jeres tests, og se om kontekstvinklen faktisk skaber værdi.'), effectSection()) : null,
    (state.calTab || 'kalender') !== 'kalender' ? null : el('div', { class: 'cal-main' },
    el('div', { class: 'legend' },
      ...[['fast', 'calendar', 'Fast dato'], ['saeson', 'leaf', 'Sæson'], ['kontekst', 'clock', 'Tidsskifte'], ['vejr', 'sun', 'Vejr-trigger'], ['b2b', 'briefcase', 'B2B']]
        .map(([t, ic, label]) => el('span', { class: `legend-item t-${t}` }, icon(ic, 14), label)),
      el('label', { class: 'toggle' }, el('input', { type: 'checkbox', checked: state.showDetails, onchange: (e) => { state.showDetails = e.target.checked; render(); } }), icon('list', 14), 'Vis detaljer'),
      el('label', { class: 'toggle', style: 'margin-left:0' }, el('input', { type: 'checkbox', checked: state.onlyBrand, onchange: (e) => { state.onlyBrand = e.target.checked; render(); } }), icon('star', 14), 'Fremhæv kun brandmomenter'),
      state.pillarFilter ? el('button', { type: 'button', class: 'linkish', style: 'margin:0', onclick: () => { state.pillarFilter = ''; render(); } }, `Ryd filter (${state.pillarFilter}) ×`) : null
    ),
    el('div', { class: 'row' },
      el('div', { class: 'grow' },
        monthly ? el('div', { class: 'card monthly', style: 'padding:12px 16px' }, el('span', { class: 'pill t-fast', style: 'display:inline-flex;gap:6px;align-items:center' }, icon('coin', 14), 'Hver måned'), el('span', {}, el('b', {}, txt(monthly.navn)), ' · ', txt(monthly.budskaber?.[0]?.budskab || monthly.tekstforslag))) : null,
        el('div', { class: `months-box${state.showDetails ? '' : ' compact'}` },
          el('div', { class: 'months' }, ...cols.map((c) => el('div', { class: 'month' },
            el('h3', { class: `season-${SEASON(c.idx % 12)[0]}` }, el('span', {}, MONTHS[c.idx % 12], c.idx % 12 === 0 || c.idx === base ? ` ${Math.floor(c.idx / 12)}` : ''), c.idx === base ? el('span', { class: 'now' }, 'Nu') : el('span', { class: 'season-label' }, SEASON(c.idx % 12)[1])),
            c.items.length ? null : el('span', { class: 'empty' }, '–'),
            ...c.items.map(itemButton)
          )))
        ),
        weather.length || undated.length ? el('p', { class: 'muted', style: 'font-size:14px;margin:12px 0 0' }, `Plus ${weather.length ? weather.length + ' vejr-triggere' : ''}${weather.length && undated.length ? ' og ' : ''}${undated.length ? undated.length + ' perioder og nye forslag' : ''} under `, el('button', { type: 'button', class: 'linkish', style: 'margin:0', onclick: () => { state.calTab = 'aar'; render(); } }, 'Årsoverblik'), '.') : null
      ),
      s ? detailPanel() : null
    )));

  function detailPanel() {
    return el('aside', { class: 'side card detail', 'aria-label': 'Valgt kontekst' },
        el('div', { class: `detail-head t-${s.type}` }, icon(contextIcon(s), 32, 'ic detail-ic'),
          el('div', { style: 'min-width:0' }, el('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;margin-bottom:4px' }, el('span', { class: 'pill on-tint' }, TYPE_NAMES[s.type] || s.type), isNew(s) ? el('span', { class: 'pill on-tint found', title: 'Ikke en standarddato, men fundet ud fra jeres forretning og branche' }, icon('sparkle', 12), 'Fundet til jer') : null),
            el('h2', {}, txt(s.navn)))),
        el('div', { class: 'meta-lines' },
          el('p', {}, icon('calendar', 15), el('span', {}, el('b', {}, 'Hvornår: '), txt(s.hvornaar))),
          txt(s.geografi) ? el('p', {}, icon('pin', 15), el('span', {}, el('b', {}, 'Hvor: '), txt(s.geografi))) : null),
        (s.soejle || s.prioritet) ? el('div', { class: 'role-line' },
          isBrandMoment(s) ? el('span', { class: 'bm-badge' }, icon('star', 11), el('span', { class: 'bm-txt' }, 'Brandmoment')) : el('span', { class: 'pill' }, 'Taktisk'),
          s.soejle ? pillarTag(s.soejle) : null) : null,
        hasContentData() ? el('p', { class: `content-line ${s.harIndhold ? 'has' : 'gap'}` }, icon(s.harIndhold ? 'check' : 'bulb', 15), s.harIndhold ? 'I har allerede indhold på sitet, der passer til konteksten.' : 'Mangler indhold på sitet. Oplagt emne til en guide eller artikel.') : null,
        el('div', { class: 'label' }, 'Kundeindsigt'), el('p', {}, txt(s.behov)),
        s.match ? el('p', { class: 'match-line' }, icon('target', 15), el('span', {}, el('b', {}, 'Hvorfor jer: '), txt(s.match))) : null,
        el('div', { class: 'dark', style: 'padding:18px' }, el('div', { class: 'eyebrow' }, 'Headline-forslag'), el('div', { class: 'quote' }, txt(s.tekstforslag))),
        s.skaevVinkel ? el('div', { class: 'wild' }, el('div', { class: 'wild-head' }, icon('rocket', 16), 'Skæv vinkel'), el('p', {}, txt(s.skaevVinkel))) : null,
        effectLine(s),
        (() => {
          if (s.type !== 'vejr') return null;
          const wx = weatherHit(s);
          if (!state.forecast) return null;
          if (!wx) return el('p', { class: 'content-line has', style: 'margin-top:12px' }, icon('cloud', 15), 'Vi kan ikke koble denne trigger til prognosen automatisk. Hold øje med vejret selv.');
          return wx.none
            ? el('p', { class: 'content-line has', style: 'margin-top:12px' }, icon('cloud', 15), 'Live-prognose fra DMI: Triggeren rammer ikke de næste 2-3 døgn.')
            : el('p', { class: 'content-line gap', style: 'margin-top:12px' }, icon('thermo', 15), el('span', {}, el('b', {}, 'Live-prognose fra DMI: '), wx.detail, ' Gør kreativerne klar nu.'));
        })(),
        el('button', { class: 'btn big cta-camp', onclick: () => startCampaign(s) }, state.campaignResults?.[s.id] ? 'Åbn kampagnen ' : 'Lav kampagne ', icon('arrow', 18)),
        el('p', { class: 'muted', style: 'font-size:13px;margin:6px 0 0;text-align:center' }, 'Annoncer, nyhedsbrev og optimering af jeres website'),
        el('button', { type: 'button', class: 'more-btn', 'aria-expanded': String(state.moreOpen), onclick: () => { state.moreOpen = !state.moreOpen; render(); } },
          el('span', {}, state.moreOpen ? 'Færre detaljer' : 'Flere detaljer'), el('small', {}, state.moreOpen ? '' : 'Kampagnestart, budskab pr. segment, produkter, kanaler'), el('i', { class: state.moreOpen ? 'up' : '' })),
        state.moreOpen ? el('div', { class: 'more' },
          el('div', { class: 'timebox' }, el('div', {}, el('b', {}, 'Kampagnestart: '), txt(s.start))),
          (s.soejle || s.prioritet) ? el('p', { style: 'font-size:14px' }, isBrandMoment(s) ? [el('b', {}, 'Brandmoment. '), 'En af årets store indsatser: Saml budget og kreativ kraft her.'] : [el('b', {}, 'Taktisk aktivering. '), 'Mindre indsats, der holder den røde tråd mellem brandmomenterne.']) : null,
          el('div', { class: 'label' }, 'Budskab pr. segment'),
          el('div', { style: 'margin:0 0 14px;display:flex;flex-direction:column;gap:6px' }, ...arr(s.budskaber).map((b) => el('div', {}, el('b', {}, txt(b.kundetype), ': '), txt(b.budskab)))),
          arr(s.produkter).length ? [el('div', { class: 'label' }, 'Relevante produkter'), el('p', {}, arr(s.produkter).join(', '))] : null,
          el('div', { class: 'label' }, 'Anbefalede kanaler'), el('p', {}, arr(s.kanaler).join(', ')),
          s.type === 'vejr' ? weatherActivation(s) : null
        ) : null,
        el('div', { class: 'vote-row' },
          el('span', {}, 'Relevant for jer?', el('small', { class: 'vote-why' }, isNew(s) ? 'Konteksten er fundet specifikt til jer. Jeres svar afgør, om den foreslås til andre i branchen.' : 'Jeres svar gør forslagene bedre for jer og andre i branchen.')),
          voteButtons(`k:${s.id}`, (dir) => sendFeedback({ type: 'stem-kontekst', id: s.id, vote: dir, kontekst: isNew(s) ? { navn: s.navn, type: s.type, tidspunkt: s.hvornaar, geografi: /hele landet/i.test(txt(s.geografi)) ? 'national' : 'regional', relevans: s.behov } : null }))),
        el('p', { class: 'muted', style: 'font-size:12px;margin:4px 0 0' }, PRIVACY_NOTE),
        errorBox()
      );
  }
}

// ---------- 4. Kreativ pakke ----------

function field(label, value, limit) {
  const v = txt(value);
  return el('div', { class: 'field' },
    el('div', { class: 'field-top' }, el('b', {}, label), limit ? el('span', { class: v.length > limit ? 'over' : '' }, `${v.length} / ${limit}`) : null),
    el('div', { class: 'box' }, v)
  );
}
function list(label, values, limit) {
  return el('div', { class: 'field' }, el('div', { class: 'field-top' }, el('b', {}, label)),
    ...arr(values).map((v) => el('div', { class: 'box', style: 'display:flex;justify-content:space-between;gap:12px;margin-bottom:6px' }, el('span', {}, txt(v)), limit ? el('span', { class: txt(v).length > limit ? 'over' : 'muted', style: 'font-size:13px;flex-shrink:0' }, `${txt(v).length} / ${limit}`) : null)));
}
function direction(label, value) {
  return value ? el('div', { class: 'direction' }, el('b', {}, label), el('div', { class: 'muted' }, txt(value))) : null;
}
function platform(name, format, ...kids) {
  const ic = (PLATFORMS.find((p) => p.navn === name) || {}).ic || 'feed';
  return el('section', { class: 'card platform' }, el('header', {}, el('div', { class: 'pf-title' }, el('span', { class: 'pf-ic' }, icon(ic, 20)), el('h2', {}, name)), el('span', { class: 'muted', style: 'font-size:13px' }, format)), ...kids);
}

function packageRows(pkg) {
  const rows = [['Brandsøjle', '', pkg.soejle], ['Kerneidé', '', pkg.kernebudskab], ...arr(pkg.brandbaerer).map((x, i) => ['Brandbærer', String(i + 1), x]), ...arr(pkg.udAfBoksen).map((w) => ['Ud af boksen', w.titel, `${w.ide} ${w.hvorfor || ''}`.trim()]), ['Kanalfokus', arr(pkg.kanalfokus?.kanaler).join(', '), pkg.kanalfokus?.begrundelse]];
  for (const k of arr(pkg.kundetyper)) {
    const t = txt(k.kundetype);
    const add = (pl, f, v) => rows.push([`${pl} (${t})`, f, txt(v)]);
    add('Meta', 'Primær tekst', k.meta?.primaer); add('Meta', 'Overskrift', k.meta?.overskrift); add('Meta', 'Knap', k.meta?.knap); add('Meta', 'Kreativ retning', k.meta?.retning);
    add('Stories', 'Hook', k.stories?.hook); arr(k.stories?.skaerm).forEach((x, i) => add('Stories', `Skærm ${i + 1}`, x)); add('Stories', 'Kreativ retning', k.stories?.retning);
    arr(k.google?.overskrifter).forEach((x, i) => add('Google', `Overskrift ${i + 1}`, x)); arr(k.google?.beskrivelser).forEach((x, i) => add('Google', `Beskrivelse ${i + 1}`, x)); add('Google', 'Søgeord', arr(k.google?.soegeord).join(', '));
    add('Display', 'Kort overskrift', k.display?.kort); add('Display', 'Lang overskrift', k.display?.lang); add('Display', 'Beskrivelse', k.display?.beskrivelse); add('Display', 'Kreativ retning', k.display?.retning);
    add('Snapchat', 'Overskrift', k.snapchat?.overskrift); add('Snapchat', 'Kreativ retning', k.snapchat?.retning);
    add('Nyhedsbrev', 'Emnelinje', k.nyhedsbrev?.emne); add('Nyhedsbrev', 'Preheader', k.nyhedsbrev?.preheader); add('Nyhedsbrev', 'Indholdsidé', k.nyhedsbrev?.ide);
  }
  return rows.filter((row) => txt(row[2]).trim());
}

// ---------- Effektmåling ----------

function normCdf(z) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp((-z * z) / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}

function evaluate(a, b) {
  const n1 = Number(a?.n), x1 = Number(a?.x), n2 = Number(b?.n), x2 = Number(b?.x);
  if (![n1, x1, n2, x2].every((v) => Number.isFinite(v) && v >= 0) || n1 <= 0 || n2 <= 0 || x1 > n1 || x2 > n2) return null;
  const p1 = x1 / n1, p2 = x2 / n2;
  const lift = p2 > 0 ? (p1 - p2) / p2 : null;
  const pool = (x1 + x2) / (n1 + n2);
  const se = Math.sqrt(pool * (1 - pool) * (1 / n1 + 1 / n2));
  const z = se > 0 ? (p1 - p2) / se : 0;
  const pValue = se > 0 ? 2 * (1 - normCdf(Math.abs(z))) : 1;
  const dom = pValue < 0.05 && p1 > p2 ? 'sikker-bedre' : pValue < 0.05 && p1 < p2 ? 'sikker-daarligere' : pValue < 0.2 ? 'tendens' : 'usikker';
  return { p1, p2, lift, pValue, dom, nok: n1 >= 100 && n2 >= 100 && x1 + x2 >= 10 };
}

const VERDICT = { 'sikker-bedre': 'Sikker forbedring', 'sikker-daarligere': 'Kontrollen klarede sig bedre', tendens: 'Tendens, men ikke sikker endnu', usikker: 'Ingen sikker forskel' };
const MAAL = {
  klikrate: ['Klikrate', 'Visninger', 'Klik'], konvertering: ['Konverteringsrate', 'Besøg', 'Køb, bookinger eller leads'],
  aabningsrate: ['Åbningsrate', 'Modtagere', 'Åbninger'], andet: ['Succesrate', 'Antal i alt', 'Succeser']
};
const KONTROL = { generisk: 'Generisk version i samme periode (anbefalet)', 'sidste-aar': 'Samme periode sidste år', foer: 'Perioden før (mindst præcist)', andet: 'Andet' };
const EFFECT_KANALER = ['Meta', 'Stories og Reels', 'Google Søgning', 'Display', 'Snapchat', 'Nyhedsbrev', 'Website', 'SMS', 'Butik', 'Andet'];

const pct = (v, d = 1) => `${(v * 100).toFixed(d).replace('.', ',')} %`;
const signedPct = (v) => (v == null ? '–' : `${v >= 0 ? '+' : ''}${Math.round(v * 100)} %`);

function ctxKey(m) { return m.id && !String(m.id).startsWith('ny-') ? m.id : `ny-${utmSlug(m.navn)}`; }

function loadBenchmark() {
  if (state.benchmark || state.benchmarkLoading || state.benchmarkFailed) return;
  state.benchmarkLoading = true;
  fetch(`/api/effect?benchmark=${encodeURIComponent(txt(state.profile?.branche))}`).then((r) => r.ok ? r.json() : Promise.reject())
    .then((d) => { state.benchmark = d; })
    .catch(() => { state.benchmarkFailed = true; })
    .finally(() => { state.benchmarkLoading = false; if (state.view === 'calendar' && Object.keys(state.benchmark?.kontekster || {}).length) render(); });
}

function effectLine(m) {
  const bm = state.benchmark?.kontekster?.[ctxKey(m)];
  const own = arr(state.effekt).filter((e) => e.kontekstId === m.id || e.kontekst === m.navn);
  if (!bm && !own.length) return null;
  return el('div', { class: 'eff-line' },
    bm ? el('p', {}, icon('target', 15), el('span', {}, el('b', {}, 'Målt i jeres branche: '), `${signedPct(bm.snitLoeft)} i snit hos ${bm.n} virksomheder${bm.sikre ? `, heraf ${bm.sikre} med sikker forbedring` : ''}.`)) : null,
    own.length ? el('p', {}, icon('check', 15), el('span', {}, el('b', {}, 'Jeres resultat: '), own.map((e) => `${signedPct(e.loeft)} på ${e.kanal} (${VERDICT[e.dom]?.toLowerCase()})`).join('; '), '.')) : null);
}

function effectSection() {
  const list = arr(state.effekt);
  const f = state.effectForm;
  const items = arr(state.calendar?.oejeblikke);
  const good = list.filter((e) => e.dom === 'sikker-bedre').length;
  const lifts = list.map((e) => e.loeft).filter((v) => typeof v === 'number' && Number.isFinite(v));
  const avg = lifts.length ? lifts.reduce((a, b) => a + b, 0) / lifts.length : null;
  return el('section', { class: 'card eff' },
    list.length ? el('div', { class: 'eff-sum' },
      el('div', {}, el('b', {}, String(list.length)), el('span', {}, list.length === 1 ? 'test registreret' : 'tests registreret')),
      el('div', {}, el('b', {}, String(good)), el('span', {}, 'med sikker forbedring')),
      el('div', {}, el('b', {}, signedPct(avg)), el('span', {}, 'gennemsnitligt løft'))) : el('p', { style: 'margin:0 0 12px;font-size:15px' }, 'Har I testet en kontekstvinkel mod en generisk version? Indtast tallene, så beregner vi løftet, og om forskellen er statistisk sikker. Det tager et minut.'),
    list.length ? el('div', { class: 'eff-list' }, ...list.map(effectCard)) : null,
    state.shareId && list.length ? el('p', { class: 'muted', style: 'font-size:13px;margin:12px 0 0' }, 'Resultaterne er gemt på kalenderens anonyme link. ', el('button', { class: 'linkish', style: 'margin:0', onclick: () => shareCalendar() }, 'Vis linket'), ' Gem det, så I kan vende tilbage.') : null,
    f?.open ? effectForm(items) : el('button', { class: 'btn', style: 'margin-top:14px', onclick: () => { state.effectForm = { open: true, kontekstId: state.selectedId }; render(); } }, '+ Registrér et resultat'),
    f?.message ? el('div', { class: 'share-box', style: 'margin-top:14px' },
      el('p', { style: 'margin:0 0 8px' }, el('b', {}, 'Gemt. '), 'Resultaterne ligger på et anonymt link. Gem linket, så I kan vende tilbage og tilføje flere resultater.'),
      el('div', { class: 'share-row' }, el('input', { class: 'input', readonly: true, value: f.message, onfocus: (e) => e.target.select(), 'aria-label': 'Link til resultaterne' }),
        el('button', { class: 'btn', onclick: async () => { try { await navigator.clipboard.writeText(f.message); alert('Linket er kopieret.'); } catch { alert('Markér linket, og kopiér det selv.'); } } }, 'Kopiér link'))) : null
  );
}

function effectCard(e) {
  const [label] = MAAL[e.maal] || MAAL.andet;
  const r = evaluate(e.a, e.b) || {};
  return el('div', { class: `eff-card ${e.dom}` },
    el('div', { class: 'eff-top' },
      el('div', {}, el('b', {}, txt(e.kontekst)), el('span', { class: 'muted' }, ` · ${txt(e.kanal)}${e.periode ? ' · ' + txt(e.periode) : ''}`)),
      state.shareId ? el('button', { class: 'pillar-x', 'aria-label': 'Slet resultat', title: 'Slet', onclick: () => removeEffect(e.id) }, '×') : null),
    el('div', { class: 'eff-nums' },
      el('div', {}, el('span', {}, 'Kontekstversion'), el('b', {}, r.p1 != null ? pct(r.p1, 2) : '–')),
      el('div', {}, el('span', {}, KONTROL[e.kontrol]?.split(' (')[0] || 'Kontrol'), el('b', {}, r.p2 != null ? pct(r.p2, 2) : '–')),
      el('div', {}, el('span', {}, 'Løft'), el('b', { class: 'eff-lift' }, signedPct(e.loeft)))),
    el('p', { class: 'eff-verdict' }, el('b', {}, VERDICT[e.dom] || ''), ` · ${label}. `, e.dom === 'sikker-bedre' || e.dom === 'sikker-daarligere' ? `Forskellen er statistisk signifikant (p = ${e.pVaerdi < 0.001 ? '< 0,001' : e.pVaerdi.toFixed(3).replace('.', ',')}), så det er usandsynligt, at den skyldes tilfældigheder.` : !e.nok ? 'For få tal til et sikkert svar. Lad testen køre længere, eller saml flere perioder.' : 'Forskellen kan skyldes tilfældigheder.'),
    e.kontrol === 'foer' ? el('p', { class: 'muted', style: 'font-size:12px;margin:4px 0 0' }, 'Sammenlignet med perioden før. Sæsonen kan forklare en del af forskellen.') : null,
    e.note ? el('p', { class: 'muted', style: 'font-size:13px;margin:4px 0 0' }, txt(e.note)) : null);
}

function effectForm(items) {
  const f = state.effectForm;
  f.maal = f.maal || 'klikrate';
  f.kanal = f.kanal || 'Meta';
  f.kontrol = f.kontrol || 'generisk';
  f.a = f.a || {}; f.b = f.b || {};
  const [, nLabel, xLabel] = MAAL[f.maal];
  const r = evaluate(f.a, f.b);
  const upd = (fn) => (e) => { fn(e.target.value); render(); };
  const numInput = (obj, k, label) => el('label', {}, el('span', {}, label), el('input', { class: 'input sm', type: 'number', min: '0', inputmode: 'numeric', value: obj[k] ?? '', onchange: upd((v) => { obj[k] = v === '' ? undefined : Number(v); }) }));
  const submit = async () => {
    if (!r) { f.error = 'Udfyld tallene for begge varianter. Klik eller køb kan ikke være flere end visninger eller besøg.'; return render(); }
    const m = items.find((x) => x.id === f.kontekstId);
    const entry = { kontekstId: m ? m.id : '', kontekst: m ? m.navn : txt(f.andenKontekst), kanal: f.kanal, maal: f.maal, kontrol: f.kontrol, periode: f.periode, note: f.note, a: f.a, b: f.b };
    if (!entry.kontekst) { f.error = 'Vælg en kontekst.'; return render(); }
    f.busy = true; f.error = ''; render();
    try {
      const res = await fetch('/api/effect', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: state.shareId, profile: state.profile, calendar: state.calendar, branche: state.profile?.branche, entry, del: !!f.del }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.error) throw new Error(data.error || 'Resultatet kunne ikke gemmes.');
      state.effekt = data.effekt;
      const firstTime = !state.shareId || data.created;
      state.shareId = data.id;
      state.shareUdloeber = data.udloeber;
      if (state.shared) state.shared.udloeber = data.udloeber;
      state.effectForm = firstTime ? { open: false, message: `${location.origin}/?del=${data.id}` } : null;
            render();
    } catch (err) { f.busy = false; f.error = err.message; render(); }
  };
  return el('div', { class: 'eff-form' },
    el('div', { class: 'form-grid', style: 'margin-top:0' },
      el('label', {}, el('span', {}, 'Kontekst'), el('select', { class: 'input sm', onchange: upd((v) => { f.kontekstId = v; }) },
        ...items.map((m) => el('option', { value: m.id, selected: f.kontekstId === m.id }, txt(m.navn))), el('option', { value: '__anden', selected: f.kontekstId === '__anden' }, 'Anden kontekst…'))),
      f.kontekstId === '__anden' ? el('label', {}, el('span', {}, 'Navn på konteksten'), el('input', { class: 'input sm', value: f.andenKontekst || '', onchange: upd((v) => { f.andenKontekst = v; }) })) : null,
      el('label', {}, el('span', {}, 'Kanal'), el('select', { class: 'input sm', onchange: upd((v) => { f.kanal = v; }) }, ...EFFECT_KANALER.map((k) => el('option', { value: k, selected: f.kanal === k }, k)))),
      el('label', {}, el('span', {}, 'Hvad måler I?'), el('select', { class: 'input sm', onchange: upd((v) => { f.maal = v; }) }, ...Object.entries(MAAL).map(([k, [l]]) => el('option', { value: k, selected: f.maal === k }, l)))),
      el('label', {}, el('span', {}, 'Hvad sammenligner I med?'), el('select', { class: 'input sm', onchange: upd((v) => { f.kontrol = v; }) }, ...Object.entries(KONTROL).map(([k, l]) => el('option', { value: k, selected: f.kontrol === k }, l)))),
      el('label', {}, el('span', {}, 'Periode (valgfri)'), el('input', { class: 'input sm', placeholder: 'Fx uge 44-45', value: f.periode || '', onchange: upd((v) => { f.periode = v; }) }))),
    f.kontrol === 'foer' ? el('p', { class: 'content-line gap', style: 'margin:12px 0 0' }, icon('bulb', 15), 'Før/efter påvirkes af sæsonen. Brug hellere en generisk version i samme periode, hvis I kan.') : null,
    el('div', { class: 'eff-inputs' },
      el('div', { class: 'eff-var ctx' }, el('b', {}, 'Kontekstversion'), numInput(f.a, 'n', nLabel), numInput(f.a, 'x', xLabel)),
      el('div', { class: 'eff-var' }, el('b', {}, 'Kontrol'), numInput(f.b, 'n', nLabel), numInput(f.b, 'x', xLabel))),
    r ? el('div', { class: `eff-preview ${r.dom}` },
      el('span', {}, `${pct(r.p1, 2)} mod ${pct(r.p2, 2)}`), el('b', {}, signedPct(r.lift)), el('span', {}, VERDICT[r.dom], !r.nok ? ' · få tal' : '')) : null,
    el('label', { class: 'field-label', style: 'margin-top:12px' }, 'Note (valgfri)'),
    el('input', { class: 'input sm', placeholder: 'Fx hvilken annonce der blev testet. Skriv ikke persondata.', value: f.note || '', onchange: upd((v) => { f.note = v; }) }),
    el('label', { class: 'check eff-share' }, el('input', { type: 'checkbox', checked: !!f.del, onchange: (e) => { f.del = e.target.checked; } }),
      el('span', {}, el('b', {}, 'Del resultatet anonymt i branchens benchmark. '), 'Kun branche, kontekst, kanal og løft gemmes, aldrig navn eller website. Tal vises først, når mindst 3 virksomheder har bidraget.')),
    f.error ? el('div', { class: 'error', role: 'alert', style: 'margin-top:12px' }, f.error) : null,
    el('div', { style: 'display:flex;gap:10px;margin-top:14px;flex-wrap:wrap' },
      el('button', { class: 'btn', disabled: !!f.busy, onclick: submit }, f.busy ? 'Gemmer…' : 'Gem resultat'),
      el('button', { class: 'btn ghost', onclick: () => { state.effectForm = null; render(); } }, 'Annullér')),
    el('p', { class: 'muted', style: 'font-size:12px;margin:10px 0 0' }, 'Resultaterne gemmes på kalenderens anonyme link i 400 dage. Alle med linket kan se og tilføje resultater.')
  );
}

async function removeEffect(entryId) {
  if (!confirm('Slet resultatet?')) return;
  try {
    const res = await fetch('/api/effect', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'remove', id: state.shareId, entryId }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.error) throw new Error(data.error || 'Resultatet kunne ikke slettes.');
    state.effekt = data.effekt;
    render();
  } catch (err) { alert(err.message); }
}

// ---------- Måleplan og UTM ----------

const UTM = {
  meta: ['facebook', 'paid-social'], stories: ['instagram', 'paid-social'], google: ['google', 'cpc'],
  display: ['google', 'display'], snapchat: ['snapchat', 'paid-social'], nyhedsbrev: ['nyhedsbrev', 'email']
};

function utmSlug(v) {
  return txt(v).toLowerCase().replace(/æ/g, 'ae').replace(/ø/g, 'oe').replace(/å/g, 'aa').normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50);
}

function utmUrl(base, platform, campaign, content) {
  let u;
  try { u = new URL(/^https?:\/\//i.test(base) ? base : `https://${base}`); } catch { return ''; }
  const [source, medium] = UTM[platform] || ['andet', 'other'];
  u.searchParams.set('utm_source', source);
  u.searchParams.set('utm_medium', medium);
  u.searchParams.set('utm_campaign', campaign);
  u.searchParams.set('utm_content', content);
  const host = u.hostname.split('.').map(punyDecode).join('.');
  return u.toString().replace(u.hostname, host);
}

function measurePlan(pkg, m) {
  const mp = pkg.maaleplan || {};
  const ev = parseDate(m.dato);
  const campaign = `${utmSlug(m.navn)}-${(ev || new Date()).getFullYear()}`;
  if (state.utmBase === undefined || state.utmBaseFor !== state.packageKey) { state.utmBase = campaignLanding() || state.profile?.url || ''; state.utmBaseFor = state.packageKey; }
  const plats = state.packageKey.split('|')[1]?.split(',').filter((id) => UTM[id]) || [];
  const rows = plats.flatMap((id) => {
    const pl = PLATFORMS.find((x) => x.id === id) || { navn: id };
    return [['kontekst', 'Kontekstversion'], ['kontrol', 'Kontrol (generisk)']].map(([c, label]) => ({ pl: pl.navn, label, url: utmUrl(state.utmBase, id, campaign, c) }));
  });
  const copy = async (t) => { try { await navigator.clipboard.writeText(t); alert('Kopieret.'); } catch { alert('Kopiering blev blokeret af browseren.'); } };
  return el('div', { class: 'stack' },
    (mp.hypotese || mp.design) ? el('section', { class: 'card mplan' },
      el('div', { class: 'mplan-grid' },
        mp.hypotese ? el('div', {}, el('div', { class: 'label' }, 'Hypotese'), el('p', { class: 'mplan-h' }, txt(mp.hypotese))) : null,
        el('div', { class: 'mplan-facts' },
          mp.kpi ? el('div', {}, el('span', {}, 'Primær KPI'), el('b', {}, txt(mp.kpi))) : null,
          mp.succes ? el('div', {}, el('span', {}, 'Succes'), el('b', {}, txt(mp.succes))) : null,
          mp.varighed ? el('div', {}, el('span', {}, 'Testperiode'), el('b', {}, txt(mp.varighed))) : null)),
      mp.design ? el('div', { class: 'mplan-design' }, icon('target', 16), el('span', {}, el('b', {}, 'Testdesign: '), txt(mp.design))) : null,
      el('p', { class: 'muted', style: 'font-size:13px;margin:10px 0 0' }, 'Kontekster er sæsonbetonede. Sammenlign derfor med en kontrol i samme periode, ikke med perioden før. Ellers måler I sæsonen og ikke idéen.')) : null,
    rows.length ? el('section', { class: 'card' },
      el('h3', { class: 'card-title', style: 'margin:0 0 4px;font-size:18px' }, icon('download', 18, 'ic title-ic'), 'UTM-links til GA4'),
      el('p', { class: 'muted', style: 'margin:0 0 12px;font-size:14px' }, `Brug ét link til kontekstversionen og ét til kontrollen. Så kan I se resultatet i GA4 under kampagnen "${campaign}".`),
      el('label', { class: 'field-label', for: 'utm-base' }, 'Landingsside'),
      el('input', { id: 'utm-base', class: 'input', style: 'height:44px;margin-bottom:12px', value: state.utmBase, placeholder: 'https://www.dinvirksomhed.dk/kampagne', onchange: (e) => { state.utmBase = e.target.value; render(); } }),
      el('div', { class: 'utm-list' }, ...rows.map((r) => el('div', { class: 'utm-row' },
        el('div', { class: 'utm-meta' }, el('b', {}, r.pl), el('span', { class: r.label.startsWith('Kontekst') ? 'utm-tag ctx' : 'utm-tag' }, r.label)),
        el('code', {}, r.url || 'Skriv en gyldig adresse'),
        r.url ? el('button', { type: 'button', class: 'btn small ghost', onclick: () => copy(r.url) }, 'Kopiér') : null))),
      el('div', { style: 'display:flex;gap:10px;flex-wrap:wrap;margin-top:12px' },
        el('button', { type: 'button', class: 'btn ghost', onclick: () => copy(rows.map((r) => `${r.pl} · ${r.label}\n${r.url}`).join('\n\n')) }, 'Kopiér alle links'),
        el('button', { type: 'button', class: 'btn', onclick: () => { state.effectForm = { kontekstId: m.id, open: true }; setView('calendar'); setTimeout(() => document.getElementById('sec-effekt')?.scrollIntoView({ block: 'start' }), 50); } }, 'Registrér resultatet, når testen er kørt →'))) : null
  );
}

function renderPackage() {
  const s = selected();
  const pkg = state.packages[state.packageKey];
  if (!s || !pkg) return el('div', { class: 'wrap' }, el('p', {}, 'Intet kreativt input endnu. '), el('button', { class: 'btn', onclick: () => setView('calendar') }, 'Tilbage til kontekstkalenderen'));
  const types = arr(pkg.kundetyper);
  const k = types[state.typeIdx] || types[0] || {};

  const copyAll = async () => {
    const text = packageRows(pkg).map(([a, b, c]) => `${a}${b ? ' · ' + b : ''}: ${c}`).join('\n');
    try { await navigator.clipboard.writeText(`${s.navn}\n\n${text}`); alert('Alt kreativt input er kopieret.'); } catch { alert('Kopiering blev blokeret af browseren.'); }
  };
  const csv = () => {
    const q = (v) => `"${txt(v).replace(/"/g, '""')}"`;
    const body = [['Platform', 'Felt', 'Tekst', 'Tegn'], ...packageRows(pkg).map((r) => [...r, txt(r[2]).length])].map((r) => r.map(q).join(';')).join('\r\n');
    downloadFile(`kreativt-input-${s.id}.csv`, '\ufeff' + body, 'text/csv');
  };

  return el('div', { class: 'wrap', style: 'padding-bottom:64px' },
    el('div', { style: 'display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:16px;margin-bottom:24px' },
      el('div', {},
        el('button', { class: 'linkish', style: 'margin:0 0 8px', onclick: () => setView('calendar') }, '← Tilbage til kontekstkalenderen'),
        el('h1', { class: 'page-title with-ic' }, el('span', { class: `title-badge t-${s.type}` }, icon(contextIcon(s), 26)), `Kreativt input: ${txt(s.navn)}`),
        el('p', { class: 'muted', style: 'margin:0;font-size:17px' }, `${txt(s.hvornaar)} · Kampagnestart: ${txt(s.start)} · ${txt(s.geografi)}`)
      ),
      el('div', { style: 'display:flex;gap:10px;flex-wrap:wrap' },
        el('button', { class: 'btn ghost', onclick: csv }, 'Download som CSV'),
        el('button', { class: 'btn ghost', onclick: () => makeBrief(selected()) }, icon('doc', 16), 'Lav kampagnebrief'),
        el('button', { class: 'btn', onclick: copyAll }, 'Kopiér alt')
      )
    ),
    (() => {
      const wild = arr(pkg.udAfBoksen).length > 0;
      const brandRow = arr(pkg.brandbaerer).length > 0 || !!pkg.kanalfokus;
      let n = 0;
      const sec = { ide: ++n };
      if (wild) sec.wild = ++n;
      if (brandRow) sec.brand = ++n;
      sec.copy = ++n;
      sec.maal = ++n;
      state._psec = sec;
      return [
        jumpNav([[sec.ide, 'p-ide', 'Idéen'], wild && [sec.wild, 'p-wild', 'Ud af boksen'], brandRow && [sec.brand, 'p-brand', 'Brand og kanalfokus'], [sec.copy, 'p-copy', 'Copy pr. kanal'], [sec.maal, 'p-maal', 'Mål effekten']]),
        secHead(sec.ide, 'p-ide', 'Idéen', 'Kerneidé og kreative vinkler. Brug dem som afsæt for briefen eller brainstormen.')
      ];
    })(),
    el('section', { class: 'dark', style: 'padding:32px;display:flex;flex-wrap:wrap;gap:32px' },
      el('div', { style: 'flex:1 1 420px;min-width:0' },
        pkg.soejle ? el('div', { style: 'margin-bottom:14px' }, pillarTag(pkg.soejle, 'on-dark')) : null,
        el('div', { class: 'eyebrow' }, 'Kerneidé'), el('div', { class: 'display', style: 'font-size:32px;font-weight:700;line-height:1.15' }, txt(pkg.kernebudskab)),
        state.profile?.brand?.loefte ? el('p', { style: 'margin:14px 0 0;color:#A9B0BD;font-size:14px' }, 'Brandløfte: ', txt(state.profile.brand.loefte)) : null),
      el('div', { style: 'flex:1 1 320px;min-width:0' }, el('div', { class: 'eyebrow' }, 'Kreative vinkler'),
        el('div', { class: 'angles' }, ...arr(pkg.vinkler).map((v) => el('div', {}, el('b', {}, txt(v.navn), ': '), txt(v.tekst)))))
    ),
    arr(pkg.udAfBoksen).length ? [
      secHead(state._psec.wild, 'p-wild', 'Ud af boksen', 'Skæve idéer, man sjældent selv kommer på. Ikke alle passer, men de kan sætte en god diskussion i gang.'),
      el('div', { class: 'wild-row' }, ...arr(pkg.udAfBoksen).map((w) => el('section', { class: 'card wild-card' },
        el('div', { class: 'wild-head' }, icon('rocket', 16), 'Skæv idé'),
        el('h3', {}, txt(w.titel)),
        el('p', {}, txt(w.ide)),
        w.hvorfor ? el('p', { class: 'wild-why' }, el('b', {}, 'Derfor virker det: '), txt(w.hvorfor)) : null)))
    ] : null,
    (arr(pkg.brandbaerer).length || pkg.kanalfokus) ? secHead(state._psec.brand, 'p-brand', 'Brand og kanalfokus', 'Det, der skal gå igen overalt, og hvor indsatsen bør samles.') : null,
    (arr(pkg.brandbaerer).length || pkg.kanalfokus) ? el('div', { class: 'brand-row' },
      arr(pkg.brandbaerer).length ? el('section', { class: 'card' },
        el('h2', { class: 'card-title', style: 'margin:0 0 4px' }, icon('pillars', 20, 'ic title-ic'), 'Sådan bærer vi brandet'),
        el('p', { class: 'muted', style: 'margin:0 0 12px;font-size:14px' }, 'Skal være genkendeligt i alle kanaler, så indsatsen bygger brand over tid.'),
        el('ul', { class: 'carriers' }, ...arr(pkg.brandbaerer).map((x) => el('li', {}, icon('check', 16), el('span', {}, txt(x)))))) : null,
      pkg.kanalfokus ? el('section', { class: 'card' },
        el('h2', { class: 'card-title', style: 'margin:0 0 4px' }, icon('target', 20, 'ic title-ic'), 'Kanalfokus'),
        el('p', { class: 'muted', style: 'margin:0 0 12px;font-size:14px' }, 'Er budgettet begrænset, så prioritér disse. Hellere få kanaler med tryk end mange med lidt.'),
        el('div', { class: 'chips', style: 'margin-bottom:10px' }, ...arr(pkg.kanalfokus.kanaler).map((x) => el('span', { class: 'chip focus' }, icon('star', 13), txt(x)))),
        el('p', { style: 'margin:0' }, txt(pkg.kanalfokus.begrundelse))) : null
    ) : null,
    secHead(state._psec.copy, 'p-copy', 'Copy pr. kanal', 'Udkast tilpasset hver kanals format og tegngrænser. Vælg segment for at se copy til netop dem.'),
    types.length > 1 ? el('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Segment' },
      el('b', { style: 'font-size:14px;margin-right:4px' }, 'Copy til segment'),
      ...types.map((t, i) => el('button', { class: 'tab', role: 'tab', 'aria-selected': String(i === state.typeIdx), onclick: () => { state.typeIdx = i; render(); } }, txt(t.kundetype)))
    ) : el('div', { style: 'height:24px' }),
    (() => {
      const cards = [
      ['meta', k.meta && platform('Meta feed', 'Facebook og Instagram', field('Primær tekst', k.meta?.primaer, 125), field('Overskrift', k.meta?.overskrift, 40), field('Knap', k.meta?.knap), direction('Kreativ retning', k.meta?.retning))],
      ['stories', k.stories && platform('Stories og Reels', 'Instagram og Facebook · 9:16', field('Hook, første 2 sekunder', k.stories?.hook, 40), list('Tekst på skærmen', k.stories?.skaerm), direction('Kreativ retning', k.stories?.retning))],
      ['google', k.google && platform('Google Søgning', 'Responsiv søgeannonce', list('Overskrifter', k.google?.overskrifter, 30), list('Beskrivelser', k.google?.beskrivelser, 90), direction('Søgeord at byde på', arr(k.google?.soegeord).join(', ')))],
      ['display', k.display && platform('Display', 'Responsive bannere', field('Kort overskrift', k.display?.kort, 30), field('Lang overskrift', k.display?.lang, 90), field('Beskrivelse', k.display?.beskrivelse, 90), direction('Kreativ retning', k.display?.retning))],
      ['snapchat', k.snapchat && platform('Snapchat', 'Snap Ads · 9:16', field('Overskrift', k.snapchat?.overskrift, 34), direction('Kreativ retning', k.snapchat?.retning))],
      ['nyhedsbrev', k.nyhedsbrev && platform('Nyhedsbrev', `Udsendes: ${txt(s.start)}`, field('Emnelinje', k.nyhedsbrev?.emne, 50), field('Preheader', k.nyhedsbrev?.preheader, 90), direction('Indholdsidé', k.nyhedsbrev?.ide))]
      ].filter(([id, node]) => node);
      if (!cards.length) return null;
      const focus = arr(pkg.kanalfokus?.kanaler).join(' ').toLowerCase();
      const ids = cards.map(([id]) => id);
      if (state.channelTab !== 'alle' && !ids.includes(state.channelTab)) {
        state.channelTab = ids.find((id) => focus.includes((PLATFORMS.find((x) => x.id === id)?.navn || '').toLowerCase().split(' ')[0])) || ids[0];
      }
      const shown = state.channelTab === 'alle' ? cards : cards.filter(([id]) => id === state.channelTab);
      return [
        cards.length > 1 ? el('div', { class: 'ch-tabs', role: 'tablist', 'aria-label': 'Kanal' },
          ...cards.map(([id]) => {
            const pl = PLATFORMS.find((x) => x.id === id) || { navn: id, ic: 'feed' };
            return el('button', { type: 'button', role: 'tab', class: 'ch-tab', 'aria-selected': String(state.channelTab === id), onclick: () => { state.channelTab = id; render(); } }, icon(pl.ic, 16), pl.navn);
          }),
          el('button', { type: 'button', role: 'tab', class: 'ch-tab all', 'aria-selected': String(state.channelTab === 'alle'), onclick: () => { state.channelTab = 'alle'; render(); } }, 'Vis alle')) : null,
        el('div', { class: `platforms${shown.length === 1 ? ' single' : ''}` }, ...shown.map(([, node]) => node))
      ];
    })(),
    secHead(state._psec.maal, 'p-maal', 'Mål effekten', 'Sådan finder I ud af, om kontekstvinklen faktisk skaber værdi.'),
    measurePlan(pkg, s),
    el('div', { class: 'card', style: 'margin-top:24px;display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap' },
      el('div', {}, el('b', {}, 'Var det kreative input brugbart?'), el('p', { class: 'muted', style: 'margin:2px 0 0;font-size:13px' }, PRIVACY_NOTE)),
      voteButtons(`i:${state.packageKey}`, (dir) => sendFeedback({ type: 'stem-input', vote: dir, kontekst: s.navn, kernebudskab: pkg.kernebudskab, vinkler: arr(pkg.vinkler).map((v) => txt(v.navn)) }), ['Brugbart', 'Ikke brugbart'])
    ),
    el('p', { class: 'muted', style: 'font-size:14px;margin-top:24px' }, 'Brug input som inspiration og afsæt, ikke som færdigt materiale. Tegngrænserne følger platformenes anbefalinger. Gennemgå copy og fakta, før noget går i produktion.')
  );
}

// ---------- Render ----------

// ---------- Sideanalyse ----------

// Viser domæner med æ, ø og å i stedet for xn--formen (punycode).
function punyDecode(label) {
  if (!/^xn--/i.test(label)) return label;
  const input = label.slice(4).toLowerCase();
  const base = 36, tMin = 1, tMax = 26, skew = 38, damp = 700;
  let n = 128, i = 0, bias = 72;
  const basic = input.lastIndexOf('-');
  const out = basic > 0 ? input.slice(0, basic).split('') : [];
  const adapt = (delta, num, first) => {
    delta = first ? Math.floor(delta / damp) : delta >> 1;
    delta += Math.floor(delta / num);
    let k = 0;
    while (delta > ((base - tMin) * tMax) >> 1) { delta = Math.floor(delta / (base - tMin)); k += base; }
    return k + Math.floor(((base - tMin + 1) * delta) / (delta + skew));
  };
  try {
    for (let idx = basic > 0 ? basic + 1 : 0; idx < input.length;) {
      const oldi = i;
      for (let w = 1, k = base; ; k += base) {
        const c = input.charCodeAt(idx++);
        const digit = c - 48 < 10 ? c - 22 : c - 97 < 26 ? c - 97 : base;
        if (digit >= base) return label;
        i += digit * w;
        const t = k <= bias ? tMin : k >= bias + tMax ? tMax : k - bias;
        if (digit < t) break;
        w *= base - t;
      }
      bias = adapt(i - oldi, out.length + 1, oldi === 0);
      n += Math.floor(i / (out.length + 1));
      i %= out.length + 1;
      out.splice(i++, 0, String.fromCodePoint(n));
    }
    return out.join('');
  } catch { return label; }
}

function prettyUrl(u) {
  const raw = String(u || '').replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');
  const [host, ...rest] = raw.split('/');
  let path = rest.length ? '/' + rest.join('/') : '';
  try { path = decodeURI(path); } catch {}
  return host.split('.').map(punyDecode).join('.') + path;
}

function ctxIconByName(navn) {
  const n = txt(navn).trim().toLowerCase();
  const m = arr(state.calendar?.oejeblikke).find((x) => txt(x.navn).trim().toLowerCase() === n);
  return contextIcon(m || { navn, id: '' });
}

function siteOrigin() {
  return state.profile?.url ? prettyUrl(state.profile.url).split('/')[0] : '';
}

async function runPageCheck(url) {
  const value = String(url || '').trim();
  if (!value) { state.pageError = 'Skriv adressen på den side, du vil tjekke.'; render(); return; }
  state.pageError = '';
  try {
    const kontekster = arr(state.calendar?.oejeblikke).map((m) => ({ navn: m.navn, hvornaar: m.hvornaar, dato: m.dato, soejle: m.soejle, prioritet: m.prioritet }));
    const result = await api('page', { profile: state.profile, url: value, kontekster }, 'Tjekker siden');
    state.pageResult = result;
    state.pageHistory = [result, ...arr(state.pageHistory).filter((r) => r.url !== result.url)].slice(0, 5);
    track('sidetjek');
    setView('page');
  } catch (err) {
    state.pageError = err.message || String(err);
    render();
    document.getElementById('sec-side')?.scrollIntoView({ block: 'start' });
  }
}

function pageCheckCard() {
  const domain = siteOrigin();
  const input = el('input', { id: 'page-url', class: 'input', type: 'text', inputmode: 'url', autocomplete: 'off', placeholder: domain ? `${domain}/kampagneside` : 'dinvirksomhed.dk/kampagneside', value: state.pageDraft || '', 'aria-label': 'Adresse på siden', oninput: (e) => { state.pageDraft = e.target.value; } });
  return el('section', { class: 'card page-check' },
    el('form', { class: 'page-form', onsubmit: (e) => { e.preventDefault(); runPageCheck(input.value); } },
      input,
      el('button', { class: 'btn' }, 'Tjek siden →')),
    domain ? el('p', { class: 'muted', style: 'font-size:13px;margin:8px 0 0' }, `Siden skal ligge på ${domain}.`) : null,
    state.pageError ? el('div', { class: 'error', role: 'alert', style: 'margin-top:12px' }, state.pageError) : null,
    el('div', { class: 'pc-gets' },
      ...[['calendar', 'De mest relevante kontekster for siden'], ['bulb', 'Før og efter på overskriften'], ['list', 'Prioriterede ændringer, du kan lave i jeres CMS']]
        .map(([ic, t]) => el('span', {}, icon(ic, 15), t))),
    arr(state.pageHistory).length ? el('div', { class: 'pc-history' }, el('span', { class: 'muted' }, 'Tidligere tjek:'),
      ...arr(state.pageHistory).map((r) => el('button', { type: 'button', class: 'linkish', style: 'margin:0', onclick: () => { state.pageResult = r; setView('page'); } }, prettyUrl(r.url)))) : null
  );
}

function pageAsText(r) {
  const lines = [`Kontekst-tjek: ${r.url}`, `Sidetype: ${r.sidetype}`, '', r.opsummering, '', 'MEST RELEVANTE KONTEKSTER'];
  arr(r.kontekster).forEach((k) => lines.push(`- ${k.navn} (${k.hvornaar}): ${k.hvorfor}`));
  if (r.foerEfter) lines.push('', 'FØR OG EFTER', `Før: ${r.foerEfter.foer}`, `Efter: ${r.foerEfter.efter}`, `Underrubrik: ${r.foerEfter.underrubrik}`, `Kontekst: ${r.foerEfter.kontekst}`);
  lines.push('', 'ÆNDRINGER');
  arr(r.aendringer).forEach((a, i) => lines.push(`${i + 1}. ${a.omraade} (${a.kontekst})`, `   Nu: ${a.nu}`, `   Forslag: ${a.forslag}`, `   Mål: ${a.maal}`));
  lines.push('', 'PLAN');
  arr(r.plan).forEach((p) => lines.push(`- ${p.periode}: ${p.fokus}`));
  return lines.join('\n');
}

function renderPage() {
  const r = state.pageResult;
  const short = prettyUrl(r.url);
  const copy = async () => { try { await navigator.clipboard.writeText(pageAsText(r)); alert('Kontekst-tjekket er kopieret.'); } catch { alert('Kopiering blev blokeret af browseren.'); } };
  const fe = r.foerEfter || {};
  return el('div', { class: 'wrap', style: 'padding-bottom:64px' },
    el('button', { class: 'linkish', style: 'margin:0 0 16px', onclick: () => setView('calendar') }, '← Tilbage til kontekstkalenderen'),
    el('div', { class: 'page-head' },
      el('div', {},
        el('div', { class: 'chips', style: 'margin-bottom:10px' }, el('span', { class: 'pill' }, icon('search', 13), ' Kontekst-tjek'), r.sidetype ? el('span', { class: 'pill' }, txt(r.sidetype)) : null),
        el('h1', { class: 'page-title', style: 'margin:0 0 8px;overflow-wrap:anywhere' }, short),
        el('p', { class: 'muted', style: 'margin:0;font-size:18px;max-width:760px' }, txt(r.opsummering))),
      el('button', { class: 'btn ghost', onclick: copy }, 'Kopiér tjekket')),

    secHead(1, 'pg-ctx', 'Mest relevante kontekster for siden', 'De næste 3 måneder, valgt ud fra jeres kontekstkalender.'),
    el('div', { class: 'pg-ctx' }, ...arr(r.kontekster).map((k) => el('section', { class: 'card pg-ctx-card' },
      el('div', { class: 'pg-ctx-top' }, el('span', { class: 'm-ic' }, icon(ctxIconByName(k.navn), 18)), el('div', {}, el('b', {}, txt(k.navn)), el('div', { class: 'muted', style: 'font-size:13px' }, txt(k.hvornaar)))),
      el('p', {}, txt(k.hvorfor))))),

    (fe.foer || fe.efter) ? [
      secHead(2, 'pg-fe', 'Før og efter', fe.kontekst ? `Den vigtigste ændring, bygget på konteksten "${fe.kontekst}".` : 'Den vigtigste ændring.'),
      el('div', { class: 'fe' },
        el('section', { class: 'fe-before' }, el('div', { class: 'eyebrow-dark' }, 'Før'), el('div', { class: 'fe-h' }, txt(fe.foer) || '–')),
        el('div', { class: 'fe-arrow', 'aria-hidden': 'true' }, '→'),
        el('section', { class: 'fe-after' }, el('div', { class: 'eyebrow' }, 'Efter'), el('div', { class: 'fe-h' }, txt(fe.efter)), fe.underrubrik ? el('p', {}, txt(fe.underrubrik)) : null))
    ] : null,

    secHead((fe.foer || fe.efter) ? 3 : 2, 'pg-chg', 'Konkrete ændringer', 'I prioriteret rækkefølge. De fleste kan laves i jeres CMS uden udviklere.'),
    el('ol', { class: 'chg' }, ...arr(r.aendringer).map((a, i) => el('li', { class: 'card chg-item' },
      el('span', { class: 'chg-num' }, String(i + 1)),
      el('div', { class: 'chg-body' },
        el('div', { class: 'chips', style: 'margin-bottom:8px' }, el('span', { class: 'pill' }, txt(a.omraade)), a.kontekst ? el('span', { class: 'chip soft' }, icon(ctxIconByName(a.kontekst), 13), txt(a.kontekst)) : null),
        el('p', { class: 'chg-forslag' }, txt(a.forslag)),
        a.nu ? el('p', { class: 'chg-nu' }, el('b', {}, 'Nu: '), txt(a.nu)) : null,
        a.maal ? el('p', { class: 'chg-maal' }, icon('target', 14), el('span', {}, el('b', {}, 'Mål: '), txt(a.maal))) : null)))),

    arr(r.plan).length ? [
      secHead((fe.foer || fe.efter) ? 4 : 3, 'pg-plan', 'Plan for siden', 'Sådan skifter sidens fokus de næste måneder.'),
      el('div', { class: 'plan' }, ...arr(r.plan).map((p) => el('div', { class: 'plan-step' }, el('span', { class: 'plan-dot' }), el('b', {}, txt(p.periode)), el('p', {}, txt(p.fokus)))))
    ] : null,

    el('h2', { class: 'card-title', style: 'margin:40px 0 12px' }, icon('search', 20, 'ic title-ic'), 'Tjek en anden side'),
    pageCheckCard(),
    el('p', { class: 'muted', style: 'font-size:13px;margin-top:16px' }, 'Brug tjekket som inspiration og afsæt. Gennemgå forslagene, før noget ændres på sitet.')
  );
}

// ---------- Deling ----------

async function shareCalendar() {
  if (state.shareId) {
    state.share = { url: `${location.origin}/?del=${state.shareId}`, udloeber: state.shareUdloeber || state.shared?.udloeber || new Date(Date.now() + 90 * 864e5).toISOString() };
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  try {
    const res = await fetch('/api/share', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ profile: state.profile, calendar: state.calendar }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.error) throw new Error(data.error || 'Kalenderen kunne ikke deles lige nu.');
    state.share = { url: `${location.origin}/?del=${data.id}`, udloeber: data.udloeber };
    state.shareId = data.id; state.shareUdloeber = data.udloeber;
    track('delt');
    render();
  } catch (err) { alert(err.message); }
}

async function openShared(id) {
  document.getElementById('loading-text').textContent = tr('Henter den delte kalender');
  const loading = document.getElementById('loading');
  loading.hidden = false;
  try {
    const res = await fetch(`/api/share?id=${encodeURIComponent(id)}`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.error) throw new Error(data.error || 'Kalenderen kunne ikke hentes.');
    state.profile = data.profile;
    state.calendar = data.calendar;
    state.shared = { udloeber: data.udloeber };
    state.shareId = id;
    state.shareUdloeber = data.udloeber;
    state.effekt = arr(data.effekt);
    state.platforms = platformsFromSignals(state.profile);
    const items = arr(state.calendar.oejeblikke);
    state.selectedId = (items.find((m) => m.dato && m.id !== 'loenningsdag') || items[0] || {}).id || null;
    state.view = 'calendar';
    track('delt-aabnet');
  } catch (err) {
    state.view = 'start';
    state.error = err.message;
  } finally {
    loading.hidden = true;
    render();
  }
}

// ---------- Workshopark ----------

function renderWorkshop() {
  const p = state.profile;
  const b = brandOf(p);
  const items = arr(state.calendar.oejeblikke).filter((m) => m.id !== 'loenningsdag');
  const dated = items.filter((m) => parseDate(m.dato)).sort((a, c) => a.dato.localeCompare(c.dato));
  const big = items.filter(isBrandMoment);
  const rd = radarItems();
  const lines = (n) => el('div', { class: 'ws-lines' }, ...Array.from({ length: n }, () => el('span', {})));
  return el('div', { class: 'wrap ws' },
    el('div', { class: 'no-print ws-bar' },
      el('button', { class: 'linkish', style: 'margin:0', onclick: () => setView('calendar') }, '← Tilbage til kontekstkalenderen'),
      el('button', { class: 'btn', onclick: () => window.print() }, icon('print', 16), 'Print eller gem som PDF')),
    el('section', { class: 'ws-page' },
      el('div', { class: 'eyebrow-dark' }, 'Workshop · Kontekst365'),
      el('h1', {}, `Årsplan for ${txt(p.navn)}`),
      el('p', { class: 'muted' }, `Udarbejdet ${fmtDate(new Date())} ${new Date().getFullYear()} · ${items.length} kontekster · ${big.length} brandmomenter`),
      el('div', { class: 'ws-grid' },
        el('div', {},
          el('h2', {}, 'Brandet'),
          b.loefte ? el('p', { class: 'ws-promise' }, txt(b.loefte)) : null,
          el('ul', {}, ...b.soejler.filter((x) => txt(x.navn)).map((x) => el('li', {}, el('b', {}, txt(x.navn)), x.beskrivelse ? `: ${txt(x.beskrivelse)}` : ''))),
          state.calendar.roedTraad ? [el('h2', {}, 'Årets røde tråd'), el('p', {}, txt(state.calendar.roedTraad))] : null),
        el('div', {},
          el('h2', {}, 'Forslag til dagsorden (90 min.)'),
          el('ol', { class: 'ws-agenda' },
            el('li', {}, el('b', {}, '10 min. Brandet: '), 'Er brandløfte og søjler skarpe nok? Ret dem til.'),
            el('li', {}, el('b', {}, '30 min. Brandmomenter: '), 'Gennemgå årets store indsatser. Hvilke skal vi satse på?'),
            el('li', {}, el('b', {}, '20 min. Skæve vinkler: '), 'Vælg én modig idé pr. brandmoment, og byg videre på den.'),
            el('li', {}, el('b', {}, '20 min. Prioritering: '), 'Fordel ansvar, deadlines og budget.'),
            el('li', {}, el('b', {}, '10 min. Næste skridt: '), 'Hvad skal i gang de næste 30 dage?')),
          rd.length ? [el('h2', {}, 'Det skal i gang de næste 30 dage'), el('ul', {}, ...rd.map((x) => el('li', {}, el('b', {}, txt(x.m.navn)), `: kampagnestart ${fmtDate(x.start)}`)))] : null))),
    el('section', { class: 'ws-page' },
      el('h2', {}, 'Årsoverblik'),
      el('table', { class: 'ws-table' },
        el('thead', {}, el('tr', {}, ...['Dato', 'Kontekst', 'Brandsøjle', 'Kampagnestart', 'Prioritet'].map((h) => el('th', {}, h)))),
        el('tbody', {}, ...dated.map((m) => {
          const st = campaignStart(m);
          return el('tr', { class: isBrandMoment(m) ? 'big' : '' }, el('td', {}, fmtDate(parseDate(m.dato))), el('td', {}, txt(m.navn)), el('td', {}, txt(m.soejle)), el('td', {}, st ? fmtDate(st) : ''), el('td', {}, isBrandMoment(m) ? '★ Brandmoment' : 'Taktisk'));
        }))),
      items.some((m) => !parseDate(m.dato)) ? [el('h2', {}, 'Vejr-triggere og perioder'), el('ul', {}, ...items.filter((m) => !parseDate(m.dato)).map((m) => el('li', {}, el('b', {}, txt(m.navn)), `: ${txt(m.hvornaar)}`)))] : null),
    ...(big.length ? big : items.slice(0, 5)).map((m) => el('section', { class: 'ws-page ws-moment' },
      el('div', { class: 'eyebrow-dark' }, isBrandMoment(m) ? '★ Brandmoment' : 'Kontekst', m.soejle ? ` · ${txt(m.soejle)}` : ''),
      el('h2', { class: 'ws-mh' }, txt(m.navn)),
      el('p', { class: 'muted' }, txt(m.hvornaar), campaignStart(m) ? ` · Kampagnestart ${fmtDate(campaignStart(m))}` : ''),
      el('div', { class: 'ws-grid' },
        el('div', {},
          el('h3', {}, 'Kundeindsigt'), el('p', {}, txt(m.behov)),
          el('h3', {}, 'Headline-forslag'), el('p', { class: 'ws-promise' }, txt(m.tekstforslag)),
          m.skaevVinkel ? [el('h3', {}, 'Skæv vinkel'), el('p', {}, txt(m.skaevVinkel))] : null,
          el('h3', {}, 'Budskab pr. segment'), el('ul', {}, ...arr(m.budskaber).map((x) => el('li', {}, el('b', {}, txt(x.kundetype)), `: ${txt(x.budskab)}`)))),
        el('div', {},
          el('h3', {}, 'Vores idéer'), lines(8),
          el('div', { class: 'ws-fields' }, ...['Ansvarlig', 'Deadline', 'Budget', 'Kanaler'].map((f) => el('div', {}, el('span', {}, f), el('i', {})))))))),
    el('p', { class: 'muted ws-foot' }, 'Lavet med Kontekst365 · Brug det som inspiration og afsæt.')
  );
}

// ---------- Kampagnebrief ----------

async function makeBrief(m) {
  if (!m) return;
  const pkgKey = Object.keys(state.packages || {}).find((k) => k.startsWith(`${m.id}|`));
  const pkg = pkgKey ? state.packages[pkgKey] : null;
  state.briefs = state.briefs || {};
  if (state.briefs[m.id]) { state.briefId = m.id; return setView('brief'); }
  try {
    state.briefs[m.id] = await api('brief', { profile: state.profile, moment: { ...m, kampagnestart: campaignStart(m) ? fmtDate(campaignStart(m)) : '', funnel: state.campaignResults?.[m.id]?.funnel || '' }, pakke: pkg ? { kernebudskab: pkg.kernebudskab, vinkler: pkg.vinkler, brandbaerer: pkg.brandbaerer, kanalfokus: pkg.kanalfokus } : null, platforms: state.platforms }, 'Skriver kampagnebrief');
    state.briefId = m.id;
    track('brief');
    setView('brief');
  } catch (err) { showError(err); }
}

function briefAsText(br) {
  const L = [br.titel, '', 'BAGGRUND', br.baggrund, '', 'MÅL', `Forretning: ${br.forretningsmaal}`, `Kommunikation: ${br.kommunikationsmaal}`, '', 'MÅLGRUPPE'];
  arr(br.maalgruppe).forEach((x) => L.push(`- ${x.segment}: ${x.indsigt}`));
  L.push('', 'KERNEIDÉ', br.kerneide, '', 'REASONS TO BELIEVE', ...arr(br.reasonsToBelieve).map((x) => `- ${x}`), '', 'TONE', br.tone, '', 'MANDATORIES', ...arr(br.mandatories).map((x) => `- ${x}`), '', 'KANALER');
  arr(br.kanaler).forEach((x) => L.push(`- ${x.kanal}: ${x.rolle}`));
  L.push('', 'TIDSPLAN');
  arr(br.tidsplan).forEach((x) => L.push(`- ${x.fase} (${x.periode}): ${x.aktivitet}`));
  L.push('', 'KPI\'ER');
  arr(br.kpier).forEach((x) => L.push(`- ${x.kpi}: ${x.hvorfor}`));
  L.push('', 'LEVERANCER', ...arr(br.leverancer).map((x) => `- ${x}`), '', 'ÅBNE SPØRGSMÅL', ...arr(br.aabneSpoergsmaal).map((x) => `- ${x}`));
  return L.join('\n');
}

function renderBrief() {
  const br = state.briefs[state.briefId];
  const m = arr(state.calendar?.oejeblikke).find((x) => x.id === state.briefId) || {};
  const copy = async () => { try { await navigator.clipboard.writeText(briefAsText(br)); alert('Briefen er kopieret.'); } catch { alert('Kopiering blev blokeret af browseren.'); } };
  const sec = (t, ...c) => el('section', { class: 'br-sec' }, el('h2', {}, t), ...c);
  const list = (xs) => el('ul', {}, ...arr(xs).map((x) => el('li', {}, txt(x))));
  return el('div', { class: 'wrap brief' },
    el('div', { class: 'no-print ws-bar' },
      el('button', { class: 'linkish', style: 'margin:0', onclick: () => setView(state.campaign?.id === state.briefId && campaignResult() ? 'measure' : 'calendar') }, state.campaign?.id === state.briefId && campaignResult() ? '← Tilbage til Mål og del' : '← Tilbage til kontekstkalenderen'),
      el('div', { style: 'display:flex;gap:10px;flex-wrap:wrap' },
        el('button', { class: 'btn ghost', onclick: copy }, 'Kopiér briefen'),
        el('button', { class: 'btn', onclick: () => window.print() }, icon('print', 16), 'Print eller gem som PDF'))),
    el('article', { class: 'br-doc' },
      el('div', { class: 'eyebrow-dark' }, 'Kampagnebrief', isBrandMoment(m) ? ' · ★ Brandmoment' : '', m.soejle ? ` · ${txt(m.soejle)}` : ''),
      el('h1', {}, txt(br.titel)),
      el('p', { class: 'muted' }, txt(state.profile?.navn), ' · ', txt(m.hvornaar)),
      el('div', { class: 'br-core' }, el('div', { class: 'eyebrow' }, 'Kerneidé'), el('div', { class: 'br-idea' }, txt(br.kerneide))),
      sec('Baggrund', el('p', {}, txt(br.baggrund))),
      el('div', { class: 'br-two' },
        sec('Forretningsmål', el('p', {}, txt(br.forretningsmaal))),
        sec('Kommunikationsmål', el('p', {}, txt(br.kommunikationsmaal)))),
      sec('Målgruppe og indsigt', el('ul', {}, ...arr(br.maalgruppe).map((x) => el('li', {}, el('b', {}, txt(x.segment)), `: ${txt(x.indsigt)}`)))),
      el('div', { class: 'br-two' },
        sec('Reasons to believe', list(br.reasonsToBelieve)),
        sec('Mandatories', list(br.mandatories))),
      sec('Tone', el('p', {}, txt(br.tone))),
      sec('Kanaler og roller', el('table', { class: 'ws-table' }, el('tbody', {}, ...arr(br.kanaler).map((x) => el('tr', {}, el('td', {}, el('b', {}, txt(x.kanal))), el('td', {}, txt(x.rolle))))))),
      sec('Tidsplan', el('table', { class: 'ws-table' }, el('tbody', {}, ...arr(br.tidsplan).map((x) => el('tr', {}, el('td', {}, el('b', {}, txt(x.fase))), el('td', {}, txt(x.periode)), el('td', {}, txt(x.aktivitet))))))),
      sec('KPI\'er', el('ul', {}, ...arr(br.kpier).map((x) => el('li', {}, el('b', {}, txt(x.kpi)), `: ${txt(x.hvorfor)}`)))),
      el('div', { class: 'br-two' },
        sec('Leverancer', list(br.leverancer)),
        sec('Åbne spørgsmål', list(br.aabneSpoergsmaal))),
      el('p', { class: 'muted', style: 'font-size:13px;margin-top:24px' }, 'Udkast fra Kontekst365. Tilpas budget, deadlines og ansvar, før briefen sendes videre.'))
  );
}

// ---------- Trin 3: Kampagne ----------

const CHANNELS = [
  ...PLATFORMS,
  { id: 'website', navn: 'Website', note: 'Optimér op til 3 sider, og få evt. en ny kampagnelandingsside', ic: 'globe' }
];

function suggestedPage() {
  const sider = arr(state.profile?.sider);
  const pick = sider.find((x) => x.navn !== 'Forside') || sider[0];
  return pick ? pick.url : (state.profile?.url || '');
}

function startCampaign(m) {
  if (!m) return;
  const prev = state.campaign && state.campaign.id === m.id ? state.campaign : null;
  state.campaign = prev || { id: m.id, channels: [...state.platforms, ...(state.profile?.url ? ['website'] : [])], webUrls: suggestedPage() ? [suggestedPage()] : [], landing: false, personalize: true, funnel: suggestFunnel(m), addUrl: '', phase: 'setup', tab: '', seg: 0 };
  if (!prev && state.campaignResults?.[m.id]) state.campaign.phase = 'result';
  setView('campaign');
}

function campaignMoment() { return arr(state.calendar?.oejeblikke).find((x) => x.id === state.campaign?.id); }
function campaignResult() { return state.campaignResults?.[state.campaign?.id]; }

const MAX_PAGES = 3;
const FUNNEL = [
  { id: 'kendskab', navn: 'Kendskab', sub: 'Bliv set og husket af nye kunder', ic: 'users', kanaler: ['meta', 'stories', 'display', 'snapchat'] },
  { id: 'overvejelse', navn: 'Overvejelse', sub: 'Få dem til at vælge jer', ic: 'search', kanaler: ['meta', 'google', 'nyhedsbrev', 'website'] },
  { id: 'konvertering', navn: 'Konvertering', sub: 'Få kunden til at handle nu', ic: 'target', kanaler: ['google', 'meta', 'nyhedsbrev', 'website'] },
  { id: 'loyalitet', navn: 'Loyalitet', sub: 'Få kunderne til at komme igen', ic: 'heart', kanaler: ['nyhedsbrev', 'meta', 'stories', 'website'] }
];
function suggestFunnel(m) {
  if (isBrandMoment(m)) return 'kendskab';
  if (m.type === 'vejr' || state.profile?.koebsrejse === 'spontan') return 'konvertering';
  return 'overvejelse';
}
function funnelPicker(c, m) {
  const rec = suggestFunnel(m);
  return el('div', { class: 'funnel', role: 'radiogroup', 'aria-label': 'Kampagnens mål' }, ...FUNNEL.map((f, i) =>
    el('button', { type: 'button', role: 'radio', 'aria-checked': String(c.funnel === f.id), class: `funnel-opt${c.funnel === f.id ? ' on' : ''}`, onclick: () => { c.funnel = f.id; render(); } },
      el('span', { class: 'funnel-bar', style: `--w:${100 - i * 14}%` }),
      el('span', { class: 'funnel-top' }, icon(f.ic, 18), el('b', {}, f.navn), f.id === rec ? el('span', { class: 'rec' }, 'Anbefalet') : null),
      el('small', {}, f.sub))));
}
function pageName(url) {
  const hit = arr(state.profile?.sider).find((x) => x.url === url);
  if (hit) return tr(txt(hit.navn));
  try { const u = new URL(url); const seg = u.pathname.split('/').filter(Boolean).pop(); return seg ? decodeURIComponent(seg).replace(/[-_]+/g, ' ').replace(/^./, (c) => c.toUpperCase()).slice(0, 28) : 'Forside'; } catch { return 'Side'; }
}
function campaignLanding() {
  const r = campaignResult();
  if (!r || !r.channels.includes('website')) return '';
  if (r.landing?.urlForslag && state.profile?.url) { try { return new URL(r.landing.urlForslag, state.profile.url).href; } catch {} }
  const ok = arr(r.pages).find((x) => x.data);
  return ok ? ok.url : '';
}
function addCampaignUrl(c, raw) {
  let v = txt(raw).trim();
  if (!v) return;
  if (!/^https?:\/\//i.test(v)) v = 'https://' + v;
  if (c.webUrls.length >= MAX_PAGES) { c.error = `Du kan vælge op til ${MAX_PAGES} sider pr. kampagne.`; return render(); }
  if (!c.webUrls.includes(v)) c.webUrls = [...c.webUrls, v];
  c.addUrl = '';
  c.error = '';
  render();
}

async function runCampaign() {
  const c = state.campaign;
  const m = campaignMoment();
  const social = c.channels.filter((id) => id !== 'website');
  const web = c.channels.includes('website');
  if (web && txt(c.addUrl).trim()) addCampaignUrl(c, c.addUrl);
  const urls = web ? c.webUrls.slice(0, MAX_PAGES) : [];
  const landing = web && c.landing;
  if (!social.length && !web) { c.error = 'Vælg mindst én kanal.'; return render(); }
  if (web && !urls.length && !landing) { c.error = 'Vælg mindst én side, eller slå "Ny kampagnelandingsside" til.'; return render(); }
  c.error = '';
  const kontekster = arr(state.calendar?.oejeblikke).map((x) => ({ navn: x.navn, hvornaar: x.hvornaar, dato: x.dato, soejle: x.soejle, prioritet: x.prioritet }));
  const start = campaignStart(m);
  const moment = { ...m, kampagnestart: start ? fmtDate(start) : '', funnel: c.funnel };
  const steps = [];
  if (social.length) steps.push(['package', { platforms: social }]);
  if (urls.length) steps.push(['page', {}]);
  const chained = landing && social.length;
  if (landing && !chained) steps.push(['landing', {}]);
  const n = social.length + urls.length + (landing ? 1 : 0);
  try {
    const result = await withProgress(steps, `Laver kampagne til ${n} kanal${n > 1 ? 'er og sider' : ''}`, async (done) => {
      const pkgJob = social.length ? postGenerate('package', { profile: state.profile, moment: { ...m, funnel: c.funnel }, platforms: social }).then((d) => { done('package'); return d; }) : Promise.resolve(null);
      const pageJobs = urls.map((url) => postGenerate('page', { profile: state.profile, url, moment, kontekster }).then((d) => ({ url, data: d }), (err) => ({ url, error: err.message })));
      const landingJob = landing ? pkgJob.then((pkg) => postGenerate('landing', { profile: state.profile, moment, kernebudskab: pkg?.kernebudskab || m.tekstforslag, sider: state.profile?.sider }))
        .then((d) => ({ data: d }), (err) => ({ error: err.message })) : Promise.resolve(null);
      const persJob = c.personalize && social.length ? pkgJob.then((pkg) => pkg ? postGenerate('personalize', {
        profile: state.profile, moment: { ...m, funnel: c.funnel },
        pakke: { kernebudskab: pkg.kernebudskab, kundetyper: arr(pkg.kundetyper).map((k) => txt(k.kundetype)) },
        kanaler: c.channels.map((id) => CHANNELS.find((x) => x.id === id)?.navn).filter(Boolean)
      }) : null).catch(() => null) : Promise.resolve(null);
      const [pkg, pages, land, pers] = await Promise.all([pkgJob, Promise.all(pageJobs), landingJob, persJob]);
      if (pages.some((x) => x.data)) done('page');
      if (pers) done('personalize');
      return { pkg, pages, landing: land?.data || null, landingError: land?.error || '', pers: pers || null, persHas: pers ? persDefaults(pers) : null };
    }, Math.max(chained ? EXPECTED.landing : 0, c.personalize && social.length ? EXPECTED.personalize : 0));
    state.campaignResults = state.campaignResults || {};
    state.campaignResults[m.id] = { ...result, channels: [...c.channels], funnel: c.funnel };
    if (result.pkg) { state.packageKey = `${m.id}|${social.join(',')}`; state.packages[state.packageKey] = result.pkg; }
    for (const pg of result.pages) if (pg.data) state.pageHistory = [pg.data, ...arr(state.pageHistory).filter((x) => x.url !== pg.data.url)].slice(0, 5);
    c.phase = 'result';
    c.tab = '';
    c.webTab = 0;
    c.seg = 0;
    if (result.pkg) track('pakke');
    if (result.pages.some((x) => x.data)) track('sidetjek');
    if (result.pers) track('personalisering');
    render();
    window.scrollTo(0, 0);
  } catch (err) {
    c.error = err.message;
    render();
  }
}

function contextStrip(m) {
  const start = campaignStart(m);
  return el('div', { class: 'ctx-strip' },
    el('span', { class: `title-badge t-${m.type}` }, icon(contextIcon(m), 24)),
    el('div', { class: 'ctx-strip-txt' },
      el('div', { class: 'ctx-strip-top' }, isBrandMoment(m) ? el('span', { class: 'bm-badge' }, icon('star', 11), el('span', { class: 'bm-txt' }, 'Brandmoment')) : null, m.soejle ? pillarTag(m.soejle) : null),
      el('h1', { class: 'page-title', style: 'margin:2px 0 2px' }, txt(m.navn)),
      el('p', { class: 'muted', style: 'margin:0' }, txt(m.hvornaar), start ? ` · Kampagnestart ${fmtDate(start)}` : '')));
}

function channelTiles(c) {
  const domain = siteOrigin();
  const toggle = (id) => { c.channels = c.channels.includes(id) ? c.channels.filter((x) => x !== id) : [...c.channels, id]; if (id !== 'website') state.platforms = c.channels.filter((x) => x !== 'website'); render(); };
  const sider = arr(state.profile?.sider);
  return el('div', {},
    el('div', { class: 'ch-grid' }, ...CHANNELS.map((ch) => {
      const on = c.channels.includes(ch.id);
      return el('button', { type: 'button', class: `ch-tile${on ? ' on' : ''}${ch.id === 'website' ? ' web' : ''}`, 'aria-pressed': String(on), onclick: () => toggle(ch.id) },
        el('span', { class: 'ch-tile-ic' }, icon(ch.ic, 22)),
        el('span', { class: 'ch-tile-txt' }, el('b', {}, ch.navn), el('small', {}, ch.note), (FUNNEL.find((f) => f.id === c.funnel)?.kanaler || []).includes(ch.id) ? el('span', { class: 'fit', title: 'Passer godt til kampagnens mål' }, icon('check', 12), 'Passer til målet') : null),
        el('span', { class: 'ch-tile-check', 'aria-hidden': 'true' }, on ? icon('check', 16) : null));
    })),
    c.channels.includes('website') ? el('div', { class: 'web-pick' },
      el('div', { class: 'field-label' }, `Hvilke sider skal optimeres til konteksten? `, el('span', { class: 'muted', style: 'font-weight:400' }, `(op til ${MAX_PAGES})`)),
      c.webUrls.length ? el('div', { class: 'web-chosen' }, ...c.webUrls.map((u) => el('span', { class: 'web-page' }, icon('globe', 14), el('b', {}, pageName(u)), el('small', {}, prettyUrl(u)),
        el('button', { type: 'button', 'aria-label': `Fjern ${pageName(u)}`, onclick: () => { c.webUrls = c.webUrls.filter((x) => x !== u); render(); } }, '×')))) : null,
      sider.filter((x) => !c.webUrls.includes(x.url)).length && c.webUrls.length < MAX_PAGES ? el('div', { class: 'chips', style: 'margin-top:8px' }, el('span', { class: 'muted', style: 'font-size:13px' }, 'Forslag fra jeres site:'),
        ...sider.filter((x) => !c.webUrls.includes(x.url)).map((x) => el('button', { type: 'button', class: 'chip pick', onclick: () => addCampaignUrl(c, x.url) }, '+ ', txt(x.navn)))) : null,
      c.webUrls.length < MAX_PAGES ? el('form', { class: 'web-add', onsubmit: (e) => { e.preventDefault(); addCampaignUrl(c, c.addUrl); } },
        el('input', { class: 'input', 'aria-label': 'Tilføj en anden side', value: c.addUrl || '', placeholder: domain ? `Anden side, fx ${domain}/kampagneside` : 'Anden side, fx dinvirksomhed.dk/kampagneside', oninput: (e) => { c.addUrl = e.target.value; } }),
        el('button', { type: 'submit', class: 'btn ghost small' }, 'Tilføj')) : null,
      el('label', { class: `web-landing${c.landing ? ' on' : ''}` },
        el('input', { type: 'checkbox', checked: c.landing, onchange: (e) => { c.landing = e.target.checked; render(); } }),
        el('span', { class: 'ch-tile-ic' }, icon('rocket', 20)),
        el('span', {}, el('b', {}, 'Ny kampagnelandingsside'), el('small', {}, 'Få en skitse til en ny side, som annoncerne kan lande på: hero, sektioner, produkter, interne links og SEO.'))),
      domain ? el('p', { class: 'muted', style: 'font-size:13px;margin:8px 0 0' }, `Siderne skal ligge på ${domain}.`) : null) : null
  );
}

function websiteResult(r, err) {
  if (err) return el('section', { class: 'card' }, el('h2', { class: 'card-title' }, icon('globe', 20, 'ic title-ic'), 'Website'), el('div', { class: 'error' }, txt(err)), el('p', { class: 'muted' }, 'De øvrige kanaler er lavet. Prøv en anden side under "Skift kanaler".'));
  if (!r) return null;
  const fe = r.foerEfter || {};
  return el('div', { class: 'stack' },
    el('section', { class: 'card platform' },
      el('header', {}, el('div', { class: 'pf-title' }, el('span', { class: 'pf-ic' }, icon('globe', 20)), el('h2', {}, pageName(r.url))), el('span', { class: 'muted', style: 'font-size:13px;overflow-wrap:anywhere' }, `${prettyUrl(r.url)}${r.sidetype ? ' · ' + txt(r.sidetype) : ''}`)),
      el('p', { style: 'margin:0 0 14px' }, txt(r.opsummering)),
      (fe.foer || fe.efter) ? el('div', { class: 'fe' },
        el('section', { class: 'fe-before' }, el('div', { class: 'eyebrow-dark' }, 'Før'), el('div', { class: 'fe-h' }, txt(fe.foer) || '–')),
        el('div', { class: 'fe-arrow', 'aria-hidden': 'true' }, '→'),
        el('section', { class: 'fe-after' }, el('div', { class: 'eyebrow' }, 'Efter'), el('div', { class: 'fe-h' }, txt(fe.efter)), fe.underrubrik ? el('p', {}, txt(fe.underrubrik)) : null)) : null),
    el('section', { class: 'card' },
      el('h3', { class: 'card-title', style: 'margin:0 0 12px;font-size:18px' }, icon('list', 18, 'ic title-ic'), 'Ændringer på siden'),
      el('ol', { class: 'chg' }, ...arr(r.aendringer).map((a, i) => el('li', { class: 'chg-item flat' },
        el('span', { class: 'chg-num' }, String(i + 1)),
        el('div', { class: 'chg-body' },
          el('div', { class: 'chips', style: 'margin-bottom:6px' }, el('span', { class: 'pill' }, txt(a.omraade))),
          el('p', { class: 'chg-forslag' }, txt(a.forslag)),
          a.nu ? el('p', { class: 'chg-nu' }, el('b', {}, 'Nu: '), txt(a.nu)) : null,
          a.maal ? el('p', { class: 'chg-maal' }, icon('target', 14), el('span', {}, el('b', {}, 'Mål: '), txt(a.maal))) : null))))),
    arr(r.plan).length ? el('section', { class: 'card' },
      el('h3', { class: 'card-title', style: 'margin:0 0 16px;font-size:18px' }, icon('calendar', 18, 'ic title-ic'), 'Plan for siden'),
      el('div', { class: 'plan' }, ...arr(r.plan).map((p) => el('div', { class: 'plan-step' }, el('span', { class: 'plan-dot' }), el('b', {}, txt(p.periode)), el('p', {}, txt(p.fokus)))))) : null
  );
}

function landingResult(l, err) {
  if (err) return el('section', { class: 'card' }, el('div', { class: 'error' }, txt(err)));
  if (!l) return null;
  const base = siteOrigin();
  return el('div', { class: 'stack' },
    el('section', { class: 'card platform' },
      el('header', {}, el('div', { class: 'pf-title' }, el('span', { class: 'pf-ic new' }, icon('rocket', 20)), el('h2', {}, txt(l.sidenavn) || 'Ny landingsside')), el('span', { class: 'muted', style: 'font-size:13px' }, `${base || ''}${txt(l.urlForslag)}`)),
      el('p', { style: 'margin:0 0 14px' }, txt(l.formaal)),
      el('div', { class: 'lp-hero' },
        el('div', { class: 'eyebrow' }, 'Hero'),
        el('div', { class: 'lp-h' }, txt(l.hero?.overskrift)),
        el('p', {}, txt(l.hero?.underrubrik)),
        l.hero?.knap ? el('span', { class: 'lp-btn' }, txt(l.hero.knap)) : null,
        l.hero?.billede ? el('p', { class: 'lp-img' }, icon('sparkle', 14), el('span', {}, el('b', {}, 'Billede: '), txt(l.hero.billede))) : null)),
    el('section', { class: 'card' },
      el('h3', { class: 'card-title', style: 'margin:0 0 12px;font-size:18px' }, icon('list', 18, 'ic title-ic'), 'Sidens opbygning'),
      el('ol', { class: 'chg' }, ...arr(l.sektioner).map((x, i) => el('li', { class: 'chg-item flat' }, el('span', { class: 'chg-num' }, String(i + 1)),
        el('div', { class: 'chg-body' }, el('div', { class: 'chips', style: 'margin-bottom:6px' }, el('span', { class: 'pill' }, txt(x.type))), el('p', { class: 'chg-forslag' }, txt(x.titel)), el('p', { class: 'chg-nu' }, txt(x.indhold))))))),
    el('section', { class: 'card lp-grid' },
      arr(l.produkter).length ? el('div', {}, el('div', { class: 'label' }, 'Fremhæv'), el('ul', { class: 'carriers' }, ...arr(l.produkter).map((x) => el('li', {}, icon('tag', 15), el('span', {}, txt(x)))))) : null,
      arr(l.tillid).length ? el('div', {}, el('div', { class: 'label' }, 'Tillid'), el('ul', { class: 'carriers' }, ...arr(l.tillid).map((x) => el('li', {}, icon('check', 15), el('span', {}, txt(x)))))) : null,
      arr(l.interneLinks).length ? el('div', {}, el('div', { class: 'label' }, 'Interne links'), el('ul', { class: 'carriers' }, ...arr(l.interneLinks).map((x) => el('li', {}, icon('arrow', 15), el('span', {}, txt(x.tekst), el('small', { class: 'muted', style: 'display:block' }, prettyUrl(txt(x.til))))))) ) : null),
    el('section', { class: 'card' },
      el('h3', { class: 'card-title', style: 'margin:0 0 10px;font-size:18px' }, icon('search', 18, 'ic title-ic'), 'SEO og levetid'),
      field('Meta-titel', l.seo?.titel, 60), field('Meta-beskrivelse', l.seo?.beskrivelse, 155),
      l.levetid ? el('p', { class: 'content-line has', style: 'margin-top:12px' }, icon('clock', 15), txt(l.levetid)) : null));
}

function landingAsText(l) {
  return [`NY LANDINGSSIDE: ${txt(l.sidenavn)} (${txt(l.urlForslag)})`, txt(l.formaal), `Hero: ${txt(l.hero?.overskrift)} / ${txt(l.hero?.underrubrik)} / Knap: ${txt(l.hero?.knap)}`, ...arr(l.sektioner).map((x, i) => `${i + 1}. ${txt(x.type)}: ${txt(x.titel)}. ${txt(x.indhold)}`), `Produkter: ${arr(l.produkter).join(', ')}`, `Meta-titel: ${txt(l.seo?.titel)}`, `Meta-beskrivelse: ${txt(l.seo?.beskrivelse)}`, txt(l.levetid)].join('\n');
}

function websiteSection(r, c) {
  const tabs = [...arr(r.pages).map((x) => ({ navn: pageName(x.url), kind: 'page', x })), ...(r.landing || r.landingError ? [{ navn: 'Ny landingsside', kind: 'landing' }] : [])];
  if (!tabs.length) return null;
  const i = Math.min(c.webTab || 0, tabs.length - 1);
  const t = tabs[i];
  const okPages = arr(r.pages).filter((x) => x.data).map((x) => pageName(x.url));
  const flow = r.landing ? `Annoncerne lander på den nye landingsside${okPages.length ? `, som linker videre til ${okPages.join(' og ')}` : ''}. Kerneidéen går igen på alle sider.`
    : okPages.length > 1 ? `Annoncerne lander på ${okPages[0]}. ${okPages.slice(1).join(' og ')} bærer samme kerneidé, så kunden møder konteksten hele vejen.` : '';
  return el('div', {},
    tabs.length > 1 ? el('div', { class: 'seg-tabs', role: 'tablist', 'aria-label': 'Sider' }, el('span', { class: 'muted', style: 'font-size:13px;margin-right:4px' }, 'Side:'),
      ...tabs.map((x, j) => el('button', { type: 'button', role: 'tab', class: 'seg-tab', 'aria-selected': String(i === j), onclick: () => { c.webTab = j; render(); } }, x.kind === 'landing' ? '✦ ' : '', x.navn, x.x?.error ? ' !' : ''))) : null,
    flow && tabs.length > 1 ? el('p', { class: 'web-flow' }, icon('arrow', 15), el('span', {}, flow)) : null,
    t.kind === 'landing' ? landingResult(r.landing, r.landingError) : websiteResult(t.x.data, t.x.error));
}

function socialResult(pkg, id, seg, m) {
  const types = arr(pkg.kundetyper);
  const k = types[seg] || types[0] || {};
  const cards = {
    meta: () => k.meta && platform('Meta feed', 'Facebook og Instagram', field('Primær tekst', k.meta?.primaer, 125), field('Overskrift', k.meta?.overskrift, 40), field('Knap', k.meta?.knap), direction('Kreativ retning', k.meta?.retning)),
    stories: () => k.stories && platform('Stories og Reels', 'Instagram og Facebook · 9:16', field('Hook, første 2 sekunder', k.stories?.hook, 40), list('Tekst på skærmen', k.stories?.skaerm), direction('Kreativ retning', k.stories?.retning)),
    google: () => k.google && platform('Google Søgning', 'Responsiv søgeannonce', list('Overskrifter', k.google?.overskrifter, 30), list('Beskrivelser', k.google?.beskrivelser, 90), direction('Søgeord at byde på', arr(k.google?.soegeord).join(', '))),
    display: () => k.display && platform('Display', 'Responsive bannere', field('Kort overskrift', k.display?.kort, 30), field('Lang overskrift', k.display?.lang, 90), field('Beskrivelse', k.display?.beskrivelse, 90), direction('Kreativ retning', k.display?.retning)),
    snapchat: () => k.snapchat && platform('Snapchat', 'Snap Ads · 9:16', field('Overskrift', k.snapchat?.overskrift, 34), direction('Kreativ retning', k.snapchat?.retning)),
    nyhedsbrev: () => k.nyhedsbrev && platform('Nyhedsbrev', `Udsendes: ${txt(m.start)}`, field('Emnelinje', k.nyhedsbrev?.emne, 50), field('Preheader', k.nyhedsbrev?.preheader, 90), direction('Indholdsidé', k.nyhedsbrev?.ide))
  };
  const card = cards[id] ? cards[id]() : null;
  return el('div', {},
    types.length > 1 ? el('div', { class: 'seg-tabs', role: 'tablist', 'aria-label': 'Segment' },
      el('span', { class: 'muted', style: 'font-size:13px;margin-right:4px' }, 'Segment:'),
      ...types.map((t, i) => el('button', { type: 'button', role: 'tab', class: 'seg-tab', 'aria-selected': String(i === seg), onclick: () => { state.campaign.seg = i; render(); } }, txt(t.kundetype)))) : null,
    card || el('p', { class: 'muted' }, 'Ingen copy til denne kanal.'));
}

// ---------- Personalisering ----------

const VALUE_LABEL = { hoej: 'Høj værdi', mellem: 'Mellem værdi', lav: 'Lav værdi' };

async function runPersonalization(r, m) {
  try {
    const res = await api('personalize', {
      profile: state.profile,
      moment: { ...m, funnel: r.funnel },
      pakke: { kernebudskab: r.pkg?.kernebudskab, kundetyper: arr(r.pkg?.kundetyper).map((k) => txt(k.kundetype)) },
      kanaler: r.channels.map((id) => CHANNELS.find((x) => x.id === id)?.navn).filter(Boolean)
    }, 'Laver personaliseringsplan');
    r.pers = res;
    r.persHas = persDefaults(res);
    track('personalisering');
    render();
  } catch (err) { showError(err); }
}

function persDefaults(res) {
    const f = arr(res.fundet).join(' ').toLowerCase();
    const has = (k) => {
      const kilde = txt(k.kilde).toLowerCase();
      if (!k.kraeverLogin) return true;
      if (/login|konto/.test(f)) return true;
      return (/mail|nyhedsbrev/.test(kilde) && /nyhedsbrev|mailsystem/.test(f)) || (/webshop|køb|ordre/.test(kilde) && /onlinekøb/.test(f))
        || (/booking/.test(kilde) && /booking/.test(f)) || (/klub|loyal|medlem/.test(kilde) && /kundeklub/.test(f)) || (/app/.test(kilde) && /\bapp\b/.test(f));
    };
    return Object.fromEntries(arr(res.signaler).map((x) => [x.id, has(x)]));
}

function persRulesCsv(r, m) {
  const q = (v) => `"${txt(v).replace(/"/g, '""')}"`;
  const sig = Object.fromEntries(arr(r.pers.signaler).map((x) => [x.id, x]));
  const rows = [['Prioritet', 'Segment', 'Hvis', 'Når', 'Budskab', 'Kanal', 'Signal', 'Kilde', 'Aktiv'],
    ...arr(r.pers.regler).map((x, i) => [i + 1, x.segment, x.hvis, x.naar, x.budskab, x.kanal, sig[x.signalId]?.navn || '', sig[x.signalId]?.kilde || '', !x.signalId || r.persHas[x.signalId] ? 'Ja' : 'Nej'])];
  downloadFile(`personalisering-${m.id}.csv`, '\ufeff' + rows.map((row) => row.map(q).join(';')).join('\r\n'), 'text/csv');
}

function personalizationView(r, m) {
  const p = r.pers;
  const fundet = arr(state.profile?.signaler?.data).map((x) => txt(x.navn));
  const intro = el('section', { class: 'card pers-intro' },
    el('div', { class: 'step-eyebrow' }, 'Personalisering'),
    el('h2', { style: 'margin:2px 0 6px' }, 'Samme kampagne. Den rigtige version til hver kunde.'),
    el('p', { class: 'muted', style: 'margin:0 0 14px' }, 'Planen viser, hvilke af jeres egne kundedata og kontekstsignaler der kan aktiveres, som hvis/så-regler, I kan sætte op i jeres mailsystem, CDP eller annonceplatform. Værktøjet ser og gemmer aldrig jeres data.'),
    el('div', { class: 'label', style: 'margin:0 0 6px' }, 'Fundet på jeres website'),
    fundet.length ? el('div', { class: 'chips' }, ...fundet.map((x) => el('span', { class: 'pill data' }, icon('check', 12), x)))
      : el('p', { class: 'muted', style: 'margin:0;font-size:14px' }, 'Vi fandt ingen login, app eller kundeklub på forsiden. Planen viser derfor også, hvad I kan gøre uden kendte kunder.'));
  if (!p) return el('div', { class: 'stack' }, intro,
    el('section', { class: 'card', style: 'text-align:center;padding:32px' },
      el('button', { class: 'btn big', onclick: () => runPersonalization(r, m) }, 'Lav personaliseringsplan ', icon('arrow', 18)),
      el('p', { class: 'muted', style: 'margin:10px 0 0;font-size:13px' }, 'Tager cirka 20 sekunder. Bygger på kampagnens kerneidé, segmenter, mål og kanaler.')));

  const sig = Object.fromEntries(arr(p.signaler).map((x) => [x.id, x]));
  const active = (x) => !x.signalId || !sig[x.signalId] || r.persHas[x.signalId];
  const copy = async () => {
    const t = arr(p.regler).map((x, i) => `${i + 1}. ${txt(x.segment)}: HVIS ${txt(x.hvis)} OG ${txt(x.naar)} SÅ "${txt(x.budskab)}" i ${txt(x.kanal)}`).join('\n')
      + `\n\nKontrolgruppe: ${txt(p.kontrolgruppe?.andel)}. ${txt(p.kontrolgruppe?.hvordan)} KPI: ${txt(p.kontrolgruppe?.kpi)}`;
    try { await navigator.clipboard.writeText(`${m.navn}: personaliseringsplan\n\n${t}`); alert('Reglerne er kopieret.'); } catch { alert('Kopiering blev blokeret af browseren.'); }
  };
  return el('div', { class: 'stack' }, intro,
    el('section', { class: 'card' },
      el('h3', { class: 'card-title', style: 'margin:0 0 4px;font-size:18px' }, icon('list', 18, 'ic title-ic'), 'Jeres signaler'),
      el('p', { class: 'muted', style: 'margin:0 0 12px;font-size:14px' }, 'Fjern fluebenet ved det, I ikke har. Reglerne nedenfor tilpasser sig.'),
      el('div', { class: 'sig-list' }, ...arr(p.signaler).map((x) => el('label', { class: `sig${r.persHas[x.id] ? ' on' : ''}` },
        el('input', { type: 'checkbox', checked: !!r.persHas[x.id], onchange: (e) => { r.persHas[x.id] = e.target.checked; render(); } }),
        el('span', {}, el('b', {}, txt(x.navn)), el('small', {}, `${txt(x.kilde)}${x.kraeverLogin ? tr(' · kræver kendt kunde') : ''}`), el('span', { class: 'sig-brug' }, txt(x.brug))))))),
    el('section', { class: 'card' },
      el('div', { class: 'pers-head' },
        el('h3', { class: 'card-title', style: 'margin:0;font-size:18px' }, icon('target', 18, 'ic title-ic'), 'Regler i prioriteret rækkefølge'),
        el('div', { style: 'display:flex;gap:8px' }, el('button', { class: 'btn ghost small', onclick: () => persRulesCsv(r, m) }, icon('download', 15), 'CSV'), el('button', { class: 'btn ghost small', onclick: copy }, 'Kopiér'))),
      el('p', { class: 'muted', style: 'margin:4px 0 14px;font-size:14px' }, 'Kunden får den første regel, der passer. Den sidste er standardvisningen til alle andre.'),
      el('ol', { class: 'rules' }, ...arr(p.regler).map((x, i) => {
        const on = active(x);
        return el('li', { class: `rule${on ? '' : ' off'}${!x.signalId ? ' fallback' : ''}` },
          el('span', { class: 'rule-n' }, String(i + 1)),
          el('div', { class: 'rule-body' },
            el('div', { class: 'rule-top' }, el('b', {}, txt(x.segment)), x.vaerdi && x.signalId ? el('span', { class: `val v-${x.vaerdi}` }, VALUE_LABEL[x.vaerdi]) : null, el('span', { class: 'pill' }, txt(x.kanal))),
            el('div', { class: 'rule-logic' },
              el('span', {}, el('em', {}, 'Hvis '), txt(x.hvis)),
              x.naar ? el('span', {}, el('em', {}, 'Når '), txt(x.naar)) : null),
            el('div', { class: 'rule-msg' }, el('em', {}, 'Så vis '), `"${txt(x.budskab)}"`),
            on ? null : el('p', { class: 'rule-need' }, `Kræver: ${txt(sig[x.signalId]?.navn)}. Indtil da får segmentet standardvisningen.`)));
      }))),
    arr(p.udenData).length ? el('section', { class: 'card' },
      el('h3', { class: 'card-title', style: 'margin:0 0 4px;font-size:18px' }, icon('sun', 18, 'ic title-ic'), 'Personalisering uden kundedata'),
      el('p', { class: 'muted', style: 'margin:0 0 12px;font-size:14px' }, 'Virker for alle besøgende, også dem I ikke kender.'),
      el('ul', { class: 'carriers' }, ...arr(p.udenData).map((x) => el('li', {}, icon('sparkle', 15), el('span', {}, el('b', {}, txt(x.signal) + ': '), txt(x.ide)))))) : null,
    el('div', { class: 'pers-grid' },
      el('section', { class: 'card ctrl' },
        el('h3', { class: 'card-title', style: 'margin:0 0 8px;font-size:18px' }, icon('chart', 18, 'ic title-ic'), 'Bevis effekten'),
        el('div', { class: 'ctrl-n' }, txt(p.kontrolgruppe?.andel)), el('div', { class: 'muted', style: 'font-size:13px;margin-bottom:8px' }, 'i kontrolgruppe'),
        el('p', { style: 'margin:0 0 8px' }, txt(p.kontrolgruppe?.hvordan)),
        el('p', { style: 'margin:0;font-size:14px' }, el('b', {}, 'Sammenlign: '), txt(p.kontrolgruppe?.kpi)),
        el('p', { class: 'muted', style: 'margin:10px 0 0;font-size:13px' }, 'Registrér resultatet under Mål og del, så beregner værktøjet, om forskellen er statistisk sikker.')),
      arr(p.privatliv).length ? el('section', { class: 'card' },
        el('h3', { class: 'card-title', style: 'margin:0 0 8px;font-size:18px' }, icon('check', 18, 'ic title-ic'), 'Hensyn til kunden'),
        el('ul', { class: 'carriers' }, ...arr(p.privatliv).map((x) => el('li', {}, icon('check', 15), el('span', {}, txt(x)))))) : null),
    el('button', { class: 'linkish', style: 'margin:0', onclick: () => { r.pers = null; runPersonalization(r, m); } }, 'Lav en ny plan'));
}

function renderCampaign() {
  const c = state.campaign;
  const m = campaignMoment();
  if (!c || !m) { state.view = 'calendar'; return renderCalendar(); }
  const r = c.phase === 'result' ? campaignResult() : null;
  const back = el('button', { class: 'linkish', style: 'margin:0 0 10px', onclick: () => setView('calendar') }, '← Vælg en anden kontekst');

  if (!r) {
    const n = c.channels.length;
    return el('div', { class: 'wrap', style: 'padding-bottom:64px' },
      back,
      contextStrip(m),
      el('div', { class: 'camp-setup' },
        el('section', { class: 'card camp-main' },
          el('div', { class: 'step-eyebrow' }, '1 · Mål'),
          el('h2', { style: 'margin:2px 0 4px' }, 'Hvad skal kampagnen?'),
          el('p', { class: 'muted', style: 'margin:0 0 14px' }, 'Vælg, hvor i kunderejsen kampagnen skal virke. Det styrer budskab, call to action, kanaler og måling.'),
          funnelPicker(c, m),
          el('div', { class: 'step-eyebrow', style: 'margin-top:28px' }, '2 · Kanaler'),
          el('h2', { style: 'margin:2px 0 4px' }, 'Hvor skal kampagnen ud?'),
          el('p', { class: 'muted', style: 'margin:0 0 16px' }, 'Alle kanaler får den samme kerneidé, tilpasset formatet. Vælg Website for at optimere sider på jeres site eller få en ny kampagnelandingsside.'),
          channelTiles(c),
          el('div', { class: 'step-eyebrow', style: 'margin-top:28px' }, '3 · Aktivering'),
          el('h2', { style: 'margin:2px 0 4px' }, 'Skal kampagnen personaliseres?'),
          el('label', { class: `web-landing pers-opt${c.personalize ? ' on' : ''}`, style: 'margin-top:10px' },
            el('input', { type: 'checkbox', checked: c.personalize, onchange: (e) => { c.personalize = e.target.checked; render(); } }),
            el('span', { class: 'ch-tile-ic' }, icon('users', 20)),
            el('span', {}, el('b', {}, 'Lav en personaliseringsplan'), el('small', {}, 'Hvis/så-regler, der giver hvert segment sin egen version ud fra jeres egne kundedata og kontekst, plus en kontrolgruppe, der beviser effekten. Kræver mindst én annoncekanal eller nyhedsbrev.'))),
          c.error ? el('div', { class: 'error', role: 'alert', style: 'margin-top:14px' }, c.error) : null,
          el('div', { class: 'camp-go' },
            el('span', { class: 'muted' }, n ? `${n} kanal${n > 1 ? 'er' : ''} valgt` : 'Ingen kanaler valgt'),
            el('button', { class: 'btn big', disabled: !n, onclick: runCampaign }, 'Lav kampagne ', icon('arrow', 18)))),
        el('aside', { class: 'card camp-side' },
          el('div', { class: 'label' }, 'Kundeindsigt'), el('p', {}, txt(m.behov)),
          m.match ? el('p', { class: 'match-line' }, icon('target', 15), el('span', {}, el('b', {}, 'Hvorfor jer: '), txt(m.match))) : null,
          el('div', { class: 'dark', style: 'padding:16px' }, el('div', { class: 'eyebrow' }, 'Headline-forslag'), el('div', { class: 'quote', style: 'font-size:18px' }, txt(m.tekstforslag))),
          m.skaevVinkel ? el('div', { class: 'wild' }, el('div', { class: 'wild-head' }, icon('rocket', 16), 'Skæv vinkel'), el('p', {}, txt(m.skaevVinkel))) : null,
          effectLine(m))));
  }

  const pkg = r.pkg;
  const ids = r.channels.filter((id) => id === 'website' || (pkg && arr(pkg.kundetyper).some((k) => k[id])));
  const focus = arr(pkg?.kanalfokus?.kanaler).join(' ').toLowerCase();
  const isFocus = (id) => { const nm = (CHANNELS.find((x) => x.id === id)?.navn || '').toLowerCase(); return focus && (focus.includes(nm) || focus.includes(nm.split(' ')[0])); };
  if (!ids.includes(c.tab) && c.tab !== 'personalisering') c.tab = ids.find(isFocus) || ids[0];
  const copyAll = async () => {
    const parts = [];
    if (pkg) parts.push(packageRows(pkg).filter(([, , v]) => txt(v)).map(([a, b, v]) => `${a}${b ? ' · ' + b : ''}: ${v}`).join('\n'));
    for (const pg of arr(r.pages)) if (pg.data) parts.push(pageAsText(pg.data));
    if (r.landing) parts.push(landingAsText(r.landing));
    try { await navigator.clipboard.writeText(`${m.navn}\n\n${parts.join('\n\n')}`); alert('Hele kampagnen er kopieret.'); } catch { alert('Kopiering blev blokeret af browseren.'); }
  };
  const csv = () => {
    if (!pkg) return;
    const q = (v) => `"${txt(v).replace(/"/g, '""')}"`;
    const body = [['Kanal', 'Felt', 'Tekst', 'Tegn'], ...packageRows(pkg).filter(([, , v]) => txt(v)).map((row) => [...row, txt(row[2]).length])].map((row) => row.map(q).join(';')).join('\r\n');
    downloadFile(`kampagne-${m.id}.csv`, '﻿' + body, 'text/csv');
  };

  return el('div', { class: 'wrap', style: 'padding-bottom:64px' },
    back,
    el('div', { class: 'camp-head' }, contextStrip(m),
      el('div', { class: 'camp-actions' },
        el('button', { class: 'btn ghost small', onclick: () => { c.phase = 'setup'; render(); } }, 'Skift kanaler'),
        pkg ? el('button', { class: 'btn ghost small', onclick: csv }, icon('download', 15), 'CSV') : null,
        el('button', { class: 'btn ghost small', onclick: copyAll }, 'Kopiér alt'))),
    pkg ? el('section', { class: 'dark camp-hero' },
      el('div', { class: 'camp-hero-main' },
        el('div', { class: 'eyebrow' }, 'Kerneidé', r.funnel ? el('span', { class: 'funnel-chip' }, icon((FUNNEL.find((f) => f.id === r.funnel) || {}).ic || 'target', 13), 'Mål: ', (FUNNEL.find((f) => f.id === r.funnel) || {}).navn) : null),
        el('div', { class: 'display camp-idea' }, txt(pkg.kernebudskab)),
        arr(pkg.vinkler).length ? el('div', { class: 'camp-angles' }, ...arr(pkg.vinkler).map((v) => el('span', { title: txt(v.tekst) }, txt(v.navn)))) : null),
      arr(pkg.udAfBoksen).length ? el('div', { class: 'camp-wild' },
        el('div', { class: 'wild-head', style: 'color:#FCD34D' }, icon('rocket', 16), 'Skæve idéer'),
        ...arr(pkg.udAfBoksen).map((w) => el('details', {}, el('summary', {}, txt(w.titel)), el('p', {}, txt(w.ide)), w.hvorfor ? el('p', { class: 'camp-why' }, txt(w.hvorfor)) : null))) : null) : null,
    el('div', { class: 'camp-body' },
      el('nav', { class: 'camp-nav', 'aria-label': 'Kanaler' },
        el('div', { class: 'label', style: 'margin:0 0 8px' }, 'Kanaler'),
        ...ids.map((id) => {
          const ch = CHANNELS.find((x) => x.id === id);
          return el('button', { type: 'button', class: `camp-nav-item${c.tab === id ? ' on' : ''}`, 'aria-current': c.tab === id ? 'true' : null, onclick: () => { c.tab = id; render(); } },
            icon(ch.ic, 18), el('span', {}, ch.navn), isFocus(id) ? el('span', { class: 'focus-dot', title: 'Prioritér ved begrænset budget' }, icon('star', 12)) : null);
        }),
        pkg ? el('div', { class: 'camp-nav-sep' }, 'Aktivering') : null,
        pkg ? el('button', { type: 'button', class: `camp-nav-item pers${c.tab === 'personalisering' ? ' on' : ''}`, 'aria-current': c.tab === 'personalisering' ? 'true' : null, onclick: () => { c.tab = 'personalisering'; render(); } },
          icon('users', 18), el('span', {}, 'Personalisering'), r.pers ? el('span', { class: 'focus-dot', style: 'color:#00a37a' }, icon('check', 12)) : el('span', { class: 'new-pill' }, 'Ny')) : null,
        pkg?.kanalfokus ? el('p', { class: 'camp-focus' }, icon('star', 13), el('span', {}, el('b', {}, 'Kanalfokus: '), txt(pkg.kanalfokus.begrundelse))) : null),
      el('div', { class: 'camp-content' },
        c.tab === 'personalisering' ? personalizationView(r, m) : c.tab === 'website' ? websiteSection(r, c) : pkg ? socialResult(pkg, c.tab, c.seg || 0, m) : null,
        c.tab !== 'personalisering' && arr(pkg?.brandbaerer).length ? el('section', { class: 'card', style: 'margin-top:16px' },
          el('h3', { class: 'card-title', style: 'margin:0 0 4px;font-size:17px' }, icon('pillars', 18, 'ic title-ic'), 'Skal gå igen i alle kanaler'),
          el('ul', { class: 'carriers', style: 'margin-top:10px' }, ...arr(pkg.brandbaerer).map((x) => el('li', {}, icon('check', 16), el('span', {}, txt(x)))))) : null)),
    el('div', { class: 'camp-next' },
      el('div', {},
        el('b', {}, 'Var kampagnen brugbar?'),
        voteButtons(`i:${m.id}|${r.channels.join(',')}`, (dir) => sendFeedback({ type: 'stem-input', vote: dir, kontekst: m.navn, kernebudskab: pkg?.kernebudskab, vinkler: arr(pkg?.vinkler).map((v) => txt(v.navn)) }), ['Brugbar', 'Ikke brugbar'])),
      el('button', { class: 'btn big', onclick: () => setView('measure') }, 'Næste: Mål og del ', icon('arrow', 18))),
    el('p', { class: 'muted', style: 'font-size:13px;margin-top:16px' }, 'Brug kampagnen som inspiration og afsæt. Tegngrænserne følger platformenes anbefalinger. Gennemgå copy og fakta, før noget går i produktion.')
  );
}

// ---------- Trin 4: Mål og del ----------

function renderMeasure() {
  const m = campaignMoment();
  const r = campaignResult();
  if (!m || !r) { state.view = 'calendar'; return renderCalendar(); }
  const social = r.channels.filter((id) => id !== 'website');
  state.packageKey = `${m.id}|${social.join(',')}`;
  if (state.effectForm === undefined || state.effectFormFor !== m.id) { state.effectForm = null; state.effectFormFor = m.id; }
  return el('div', { class: 'wrap', style: 'padding-bottom:64px' },
    el('button', { class: 'linkish', style: 'margin:0 0 10px', onclick: () => setView('campaign') }, '← Tilbage til kampagnen'),
    contextStrip(m),
    el('div', { class: 'measure-grid' },
      el('div', { class: 'stack' },
        el('div', { class: 'step-eyebrow', style: 'margin-top:8px' }, 'Før kampagnen'),
        el('h2', { style: 'margin:0' }, 'Sådan måler I, om det virker'),
        r.pkg ? measurePlan(r.pkg, m) : el('p', { class: 'muted' }, 'Måleplanen følger med, når kampagnen har annoncekanaler.'),
        el('div', { class: 'step-eyebrow', style: 'margin-top:20px' }, 'Efter kampagnen'),
        el('h2', { style: 'margin:0' }, 'Registrér resultatet'),
        effectSection()),
      el('aside', { class: 'stack measure-side' },
        el('section', { class: 'card' },
          el('h3', { class: 'card-title', style: 'margin:0 0 6px;font-size:18px' }, icon('doc', 18, 'ic title-ic'), 'Kampagnebrief'),
          el('p', { class: 'muted', style: 'margin:0 0 12px;font-size:14px' }, 'Klassisk brief til bureauet eller teamet, bygget på kampagnen.'),
          el('button', { class: 'btn', style: 'width:100%', onclick: () => makeBrief(m) }, state.briefs?.[m.id] ? 'Åbn briefen' : 'Lav kampagnebrief')),
        el('section', { class: 'card' },
          el('h3', { class: 'card-title', style: 'margin:0 0 6px;font-size:18px' }, icon('share', 18, 'ic title-ic'), 'Del med teamet'),
          el('p', { class: 'muted', style: 'margin:0 0 12px;font-size:14px' }, 'Send kalenderen til kollegaer, eller tag den med til workshoppen.'),
          el('div', { class: 'stack', style: 'gap:8px' },
            el('button', { class: 'btn ghost', style: 'width:100%', onclick: () => { shareCalendar(); } }, icon('share', 16), 'Del link til kalenderen'),
            el('button', { class: 'btn ghost', style: 'width:100%', onclick: () => { track('workshop'); setView('workshop'); } }, icon('print', 16), 'Workshopark'),
            el('button', { class: 'btn ghost', style: 'width:100%', onclick: downloadIcs }, icon('download', 16), 'Til Outlook eller Google Kalender')),
          state.share ? el('div', { class: 'share-box', style: 'margin:12px 0 0' },
            el('input', { class: 'input', readonly: true, value: state.share.url, onfocus: (e) => e.target.select(), 'aria-label': 'Delbart link', style: 'width:100%;height:42px' }),
            el('button', { class: 'btn small', style: 'margin-top:8px', onclick: async () => { try { await navigator.clipboard.writeText(state.share.url); state.share.copied = true; render(); } catch { alert('Markér linket, og kopiér det selv.'); } } }, state.share.copied ? 'Kopieret ✓' : 'Kopiér link')) : null),
        el('section', { class: 'card' },
          el('h3', { class: 'card-title', style: 'margin:0 0 6px;font-size:18px' }, icon('calendar', 18, 'ic title-ic'), 'Næste kontekst'),
          el('p', { class: 'muted', style: 'margin:0 0 12px;font-size:14px' }, 'Gå tilbage til kalenderen, og lav den næste kampagne.'),
          el('button', { class: 'btn ghost', style: 'width:100%', onclick: () => setView('calendar') }, 'Til kontekstkalenderen')))));
}

function render() {
  updateSteps();
  const views = { start: renderStart, profile: renderProfile, calendar: renderCalendar, package: renderCampaign, campaign: renderCampaign, measure: renderMeasure, page: renderPage, workshop: renderWorkshop, brief: renderBrief };
  if ((state.view !== 'start' && !state.profile) || (['calendar', 'package', 'campaign', 'measure'].includes(state.view) && !state.calendar) || (state.view === 'page' && !state.pageResult) || ((state.view === 'workshop' || state.view === 'brief') && !state.calendar) || (state.view === 'brief' && !state.briefs?.[state.briefId])) state.view = 'start';
  app.replaceChildren(views[state.view]());
}

document.querySelector('[data-nav="start"]').addEventListener('click', (e) => { e.preventDefault(); setView('start'); });
const sharedId = new URLSearchParams(location.search).get('del');
if (sharedId) openShared(sharedId.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24));
else render();
langSwitch();
trackVisit();
