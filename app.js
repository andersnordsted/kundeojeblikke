// Kundeøjeblikke: frontend. Ingen frameworks, ingen afhængigheder.

const state = { view: 'start', url: '', description: '', useDescription: false, profile: null, calendar: null, selectedId: null, packages: {}, typeIdx: 0, error: '' };
const app = document.getElementById('app');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Maj', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dec'];
const TYPE_NAMES = { fast: 'Fast dato', saeson: 'Sæson', vejr: 'Vejr', kontekst: 'Kontekst', b2b: 'B2B' };

// ---------- Små hjælpere ----------

function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) {
    if (kid === null || kid === undefined || kid === false) continue;
    n.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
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

async function api(step, payload, message) {
  const loading = document.getElementById('loading');
  document.getElementById('loading-text').textContent = message;
  loading.hidden = false;
  state.error = '';
  try {
    const res = await fetch('/api/generate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ step, ...payload }) });
    const data = await res.json().catch(() => ({ error: 'Serveren svarede ikke som ventet.' }));
    if (!res.ok || data.error) throw new Error(data.error || 'Noget gik galt.');
    return data;
  } finally {
    loading.hidden = true;
  }
}

function showError(err) {
  state.error = err.message || String(err);
  render();
}

function updateSteps() {
  const steps = document.getElementById('steps');
  steps.hidden = state.view === 'start';
  const order = ['profile', 'calendar', 'package'];
  const cur = order.indexOf(state.view);
  steps.querySelectorAll('li').forEach((li, i) => {
    li.className = i < cur ? 'done' : i === cur ? 'current' : '';
    if (i === cur) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
  });
}

function errorBox() {
  return state.error ? el('div', { class: 'error', role: 'alert' }, state.error) : null;
}

// ---------- 1. Start ----------

function renderStart() {
  const urlInput = el('input', { id: 'url', class: 'input', type: 'text', inputmode: 'url', placeholder: 'www.dinvirksomhed.dk', value: state.url, autocomplete: 'url' });
  const desc = el('textarea', { id: 'desc', placeholder: 'Fx: Vi er en webshop med løbesko, løbetøj og udstyr til motionister i hele Danmark.' }, state.description);

  const submit = async (e) => {
    e.preventDefault();
    state.url = urlInput.value.trim();
    state.description = desc.value.trim();
    if (!state.useDescription && !state.url) return showError(new Error('Skriv din hjemmesides adresse.'));
    if (state.useDescription && state.description.length < 20) return showError(new Error('Skriv lidt mere om virksomheden.'));
    try {
      state.profile = await api('profile', state.useDescription ? { description: state.description } : { url: state.url }, 'Læser din hjemmeside…');
      state.calendar = null; state.packages = {}; state.selectedId = null;
      setView('profile');
    } catch (err) { showError(err); }
  };

  const check = (t) => el('span', {}, '✓ ', t);

  return el('div', {},
    el('section', { class: 'hero wrap' },
      el('div', { style: 'flex:1 1 520px;min-width:0' },
        el('div', { class: 'badge' }, 'Gratis værktøj til små og mellemstore virksomheder'),
        el('h1', {}, 'Ram kunden, når det betyder noget.'),
        el('p', { class: 'lead' }, 'Indtast din hjemmeside, og få en personlig årskalender med danske kundeøjeblikke, fra lønningsdag til første frost, med budskaber til Meta, Google, Snapchat, bannere og nyhedsbrev.'),
        el('form', { onsubmit: submit },
          state.useDescription
            ? el('div', {}, el('label', { class: 'field-label', for: 'desc' }, 'Beskriv din virksomhed'), desc, el('div', { style: 'margin-top:12px' }, el('button', { class: 'btn big', type: 'submit' }, 'Lav min kalender →')))
            : el('div', {}, el('label', { class: 'field-label', for: 'url' }, 'Din hjemmeside'), el('div', { class: 'url-row' }, urlInput, el('button', { class: 'btn big', type: 'submit' }, 'Lav min kalender →'))),
          el('button', { type: 'button', class: 'linkish', onclick: () => { state.useDescription = !state.useDescription; render(); } },
            state.useDescription ? 'Brug min hjemmeside i stedet' : 'Kan vi ikke læse din side? Beskriv virksomheden i stedet')
        ),
        errorBox(),
        el('div', { class: 'checks' }, check('Gratis'), check('Intet login'), check('Ingen persondata'))
      ),
      el('div', { class: 'card', style: 'flex:1 1 380px;min-width:0' },
        el('div', { class: 'label' }, 'Sådan virker det'),
        el('div', { class: 'stack', style: 'margin-top:12px' },
          ...[['Indtast din hjemmeside', 'Vi læser dine produkter, dine kunder og din tone.'],
            ['Bekræft din profil', 'Ret kundetyper, købsrejse og hvor dine kunder er.'],
            ['Få kalender og kreativ pakke', '15-22 øjeblikke med starttid og tekster til seks platforme.']]
            .map(([h, p], i) => el('div', { style: 'display:flex;gap:14px' }, el('div', { class: 'num', style: 'flex-shrink:0;margin:0' }, i + 1), el('div', {}, el('b', {}, h), el('div', { class: 'muted', style: 'font-size:15px' }, p))))
        )
      )
    ),
    el('section', { class: 'dark', style: 'border-radius:0' },
      el('div', { class: 'wrap', style: 'padding-top:56px;padding-bottom:56px;display:flex;flex-wrap:wrap;gap:32px;align-items:center' },
        el('h2', { style: 'flex:1 1 420px;margin:0;font-size:36px;line-height:1.1' }, 'Kontekstrelevante budskaber året rundt'),
        el('p', { style: 'flex:1 1 420px;margin:0;font-size:18px;color:#C7CCD6' }, 'Tidspunkt, sted og vejr er data, alle virksomheder har adgang til. Brugt rigtigt giver de budskaber, der føles personlige, uden en eneste kundeliste.')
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

function renderProfile() {
  const p = state.profile;
  p.produkter = arr(p.produkter);
  p.kundetyper = arr(p.kundetyper);
  const addInput = el('input', { type: 'text', placeholder: 'Tilføj produkt eller ydelse', 'aria-label': 'Tilføj produkt eller ydelse' });
  const addProduct = () => { const v = addInput.value.trim(); if (v) { p.produkter.push(v); render(); } };

  const go = async () => {
    try {
      state.calendar = await api('calendar', { profile: p }, 'Finder dine kundeøjeblikke… Det kan tage op til et minut.');
      state.packages = {};
      const items = arr(state.calendar.oejeblikke);
      state.selectedId = (items.find((m) => m.dato && m.id !== 'loenningsdag') || items[0] || {}).id || null;
      setView('calendar');
    } catch (err) { showError(err); }
  };

  return el('div', { class: 'wrap', style: 'padding-bottom:64px' },
    el('h1', { class: 'page-title' }, 'Sådan forstår vi ', !state.useDescription && state.url ? state.url.replace(/^https?:\/\//, '').replace(/\/$/, '') : txt(p.navn)),
    el('p', { class: 'muted', style: 'margin:0 0 32px;font-size:18px;max-width:680px' }, txt(p.beskrivelse), ' Tjek, at vi har ramt rigtigt. Jo mere præcis profilen er, jo skarpere bliver dine øjeblikke.'),
    el('div', { class: 'row' },
      el('div', { class: 'grow stack' },
        el('section', { class: 'card' },
          el('h2', { style: 'margin:0 0 12px;font-size:20px;font-family:Inter' }, 'Hvad du sælger'),
          el('div', { class: 'chips' }, ...p.produkter.map((x, i) => el('span', { class: 'chip' }, x, el('button', { type: 'button', 'aria-label': `Fjern ${x}`, onclick: () => { p.produkter.splice(i, 1); render(); } }, '×')))),
          el('div', { class: 'add-chip' }, addInput, el('button', { type: 'button', class: 'btn small ghost', onclick: addProduct }, 'Tilføj'))
        ),
        el('section', { class: 'card' },
          el('h2', { style: 'margin:0 0 4px;font-size:20px;font-family:Inter' }, 'Dine kundetyper'),
          el('p', { class: 'muted', style: 'margin:0 0 12px;font-size:15px' }, 'Hvert øjeblik får et budskab til hver kundetype. Klik for at rette teksten.'),
          el('div', { class: 'types' }, ...p.kundetyper.map((k) => el('div', { class: 'type' },
            el('input', { value: txt(k.navn), 'aria-label': 'Kundetype', oninput: (e) => { k.navn = e.target.value; } }),
            el('textarea', { 'aria-label': 'Beskrivelse af kundetype', oninput: (e) => { k.beskrivelse = e.target.value; } }, txt(k.beskrivelse))
          )))
        ),
        el('section', { class: 'card' },
          el('h2', { style: 'margin:0 0 4px;font-size:20px;font-family:Inter' }, 'Hvor længe tænker dine kunder sig om?'),
          el('p', { class: 'muted', style: 'margin:0 0 12px;font-size:15px' }, 'Afgør, hvor tidligt hvert budskab skal ud.'),
          choiceGroup('Købsrejse', 'koebsrejse', [['spontan', 'Spontant', '0-7 dage før'], ['planlagt', 'Planlagt', '2-6 uger før'], ['arrangement', 'Arrangement', '2-6 måneder før'], ['b2b', 'B2B med budget', '3-12 måneder før']])
        ),
        el('section', { class: 'card' },
          el('h2', { style: 'margin:0 0 4px;font-size:20px;font-family:Inter' }, 'Hvor er dine kunder?'),
          el('p', { class: 'muted', style: 'margin:0 0 12px;font-size:15px' }, 'Vejr-triggere og ferier følger det område, du vælger.'),
          choiceGroup('Markedsområde', 'marked', [['lokalt', 'Lokalt'], ['regionalt', 'Regionalt'], ['hele landet', 'Hele landet']]),
          p.marked !== 'hele landet' ? el('div', { style: 'margin-top:12px;max-width:420px' },
            el('label', { class: 'field-label', for: 'omraade' }, 'By eller landsdel'),
            el('input', { id: 'omraade', class: 'input', style: 'height:48px;font-size:16px', value: txt(p.omraade), oninput: (e) => { p.omraade = e.target.value; } })) : null
        ),
        el('section', { class: 'card' },
          el('h2', { style: 'margin:0 0 12px;font-size:20px;font-family:Inter' }, 'Du sælger til'),
          choiceGroup('Kunder', 'kunder', [['private', 'Private'], ['virksomheder', 'Virksomheder'], ['begge', 'Begge']])
        )
      ),
      el('aside', { class: 'side stack' },
        el('div', { class: 'card' },
          el('h2', { style: 'margin:0 0 8px;font-size:18px;font-family:Inter' }, 'Din tone'),
          el('textarea', { 'aria-label': 'Tone', style: 'min-height:80px', oninput: (e) => { p.tone = e.target.value; } }, txt(p.tone)),
          p.toneEksempel ? el('p', { class: 'muted', style: 'font-size:14px;margin:10px 0 0' }, 'Fra din side: "', p.toneEksempel, '"') : null
        ),
        el('div', { class: 'dark' },
          el('div', { class: 'display', style: 'font-size:24px;font-weight:700;margin-bottom:6px' }, 'Klar til din kalender?'),
          el('p', { style: 'margin:0 0 16px;color:#C7CCD6;font-size:15px' }, 'Vi vælger de øjeblikke, der passer til netop din virksomhed.'),
          el('button', { class: 'btn', style: 'width:100%;background:#fff;color:#15181D', onclick: go }, 'Lav min kalender →'),
          errorBox()
        ),
        el('button', { class: 'linkish', onclick: () => setView('start') }, '← Start forfra')
      )
    )
  );
}

// ---------- 3. Kalender ----------

function selected() {
  return arr(state.calendar?.oejeblikke).find((m) => m.id === state.selectedId) || null;
}

function itemButton(m) {
  const sel = m.id === state.selectedId;
  return el('button', {
    type: 'button', class: `m-item t-${m.type}${sel ? ' sel' : ''}`, 'aria-pressed': String(sel),
    onclick: () => { state.selectedId = m.id; render(); }
  }, el('b', {}, txt(m.navn)), el('span', {}, txt(m.hvornaar)));
}

function downloadFile(name, content, type) {
  const blob = new Blob([content], { type });
  const a = el('a', { href: URL.createObjectURL(blob), download: name });
  document.body.append(a); a.click(); a.remove();
}

function icsEscape(s) { return txt(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n'); }

function downloadIcs() {
  const items = arr(state.calendar.oejeblikke).filter((m) => /^\d{4}-\d{2}-\d{2}$/.test(txt(m.dato)));
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kundeoejeblikke//DA', 'CALSCALE:GREGORIAN'];
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  for (const m of items) {
    const d = m.dato.replace(/-/g, '');
    const next = new Date(m.dato + 'T00:00:00Z'); next.setUTCDate(next.getUTCDate() + 1);
    const desc = [`Start: ${txt(m.start)}`, `Behov: ${txt(m.behov)}`, ...arr(m.budskaber).map((b) => `${txt(b.kundetype)}: ${txt(b.budskab)}`), `Tekstforslag: ${txt(m.tekstforslag)}`].join('\n');
    lines.push('BEGIN:VEVENT', `UID:${m.id}-${d}@kundeoejeblikke`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${next.toISOString().slice(0, 10).replace(/-/g, '')}`, `SUMMARY:${icsEscape(m.navn)}`, `DESCRIPTION:${icsEscape(desc)}`, 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  downloadFile('kundeoejeblikke.ics', lines.join('\r\n'), 'text/calendar');
}

function renderCalendar() {
  const items = arr(state.calendar.oejeblikke);
  const now = new Date();
  const base = now.getFullYear() * 12 + now.getMonth();
  const cols = Array.from({ length: 12 }, (_, i) => ({ idx: base + i, items: [] }));
  const weather = [];
  let monthly = null;
  for (const m of items) {
    if (m.id === 'loenningsdag') { monthly = m; continue; }
    if (!m.dato) { weather.push(m); continue; }
    const [y, mo] = m.dato.split('-').map(Number);
    const col = cols.find((c) => c.idx === y * 12 + mo - 1);
    if (col) col.items.push(m); else weather.push(m);
  }
  const s = selected();
  const p = state.profile;

  const makePackage = async () => {
    if (state.packages[s.id]) { state.typeIdx = 0; return setView('package'); }
    try {
      state.packages[s.id] = await api('package', { profile: p, moment: s }, 'Skriver tekster til seks platforme…');
      state.typeIdx = 0;
      setView('package');
    } catch (err) { showError(err); }
  };

  return el('div', { class: 'wrap', style: 'padding-bottom:64px' },
    el('div', { style: 'display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:16px;margin-bottom:20px' },
      el('div', {},
        el('h1', { class: 'page-title' }, `Kundeøjeblikke for ${txt(p.navn)}`),
        el('p', { class: 'muted', style: 'margin:0;font-size:17px' }, `${items.length} øjeblikke · ${txt(p.marked)}${p.omraade && p.marked !== 'hele landet' ? ' (' + p.omraade + ')' : ''} · de næste 12 måneder`)
      ),
      el('div', { style: 'display:flex;gap:10px;flex-wrap:wrap' },
        el('button', { class: 'btn ghost', onclick: () => setView('profile') }, '← Ret profil'),
        el('button', { class: 'btn', onclick: downloadIcs }, 'Hent til min kalender')
      )
    ),
    el('div', { class: 'legend' },
      el('span', {}, el('i', { style: 'background:#DDE1E7' }), 'Fast dato'),
      el('span', {}, el('i', { style: 'background:#CDEBDA' }), 'Sæson'),
      el('span', {}, el('i', { style: 'background:#D5DCF8' }), 'Kontekst'),
      el('span', {}, el('i', { style: 'background:#F7D9BD' }), 'Vejr')
    ),
    el('div', { class: 'row' },
      el('div', { class: 'grow' },
        monthly ? el('div', { class: 'card monthly', style: 'padding:12px 16px' }, el('span', { class: 'pill t-fast' }, 'Hver måned'), el('span', {}, el('b', {}, txt(monthly.navn)), ' · ', txt(monthly.budskaber?.[0]?.budskab || monthly.tekstforslag))) : null,
        el('div', { class: 'months-box' },
          el('div', { class: 'months' }, ...cols.map((c) => el('div', { class: 'month' },
            el('h3', {}, MONTHS[c.idx % 12], c.idx % 12 === 0 || c.idx === base ? ` ${Math.floor(c.idx / 12)}` : ''),
            ...c.items.map(itemButton)
          )))
        ),
        weather.length ? el('div', { class: 'card weather' },
          el('div', { style: 'display:flex;align-items:baseline;gap:10px;flex-wrap:wrap' }, el('h2', { style: 'margin:0;font-size:18px;font-family:Inter' }, 'Vejr-triggere'), el('span', { class: 'muted', style: 'font-size:14px' }, 'Ingen fast dato. Udløses af vejret, hvor dine kunder er.')),
          el('div', { class: 'weather-list' }, ...weather.map(itemButton))
        ) : null
      ),
      s ? el('aside', { class: 'side card detail', 'aria-label': 'Valgt øjeblik' },
        el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' }, el('span', { class: `pill t-${s.type}` }, TYPE_NAMES[s.type] || s.type), el('span', { class: 'pill t-fast' }, txt(s.geografi))),
        el('h2', {}, txt(s.navn)),
        el('p', { class: 'muted' }, txt(s.hvornaar)),
        el('div', { class: 'timebox' }, el('div', {}, el('b', {}, 'Start kommunikation: '), txt(s.start))),
        el('div', { class: 'label' }, 'Kundens behov'), el('p', {}, txt(s.behov)),
        arr(s.produkter).length ? [el('div', { class: 'label' }, 'Produkter'), el('p', {}, arr(s.produkter).join(', '))] : null,
        el('div', { class: 'label' }, 'Budskab pr. kundetype'),
        el('div', { style: 'margin:0 0 14px;display:flex;flex-direction:column;gap:6px' }, ...arr(s.budskaber).map((b) => el('div', {}, el('b', {}, txt(b.kundetype), ': '), txt(b.budskab)))),
        el('div', { class: 'label' }, 'Kanaler'), el('p', {}, arr(s.kanaler).join(', ')),
        el('div', { class: 'dark', style: 'padding:18px' }, el('div', { class: 'eyebrow' }, 'Tekstforslag'), el('div', { class: 'quote' }, txt(s.tekstforslag))),
        el('button', { class: 'btn big', style: 'width:100%;margin-top:16px', onclick: makePackage }, 'Lav kreativ pakke til 6 platforme →'),
        errorBox()
      ) : null
    )
  );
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
  return el('section', { class: 'card platform' }, el('header', {}, el('h2', {}, name), el('span', { class: 'muted', style: 'font-size:13px' }, format)), ...kids);
}

function packageRows(pkg) {
  const rows = [['Kernebudskab', '', pkg.kernebudskab]];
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
  return rows;
}

function renderPackage() {
  const s = selected();
  const pkg = state.packages[s?.id];
  if (!s || !pkg) return el('div', { class: 'wrap' }, el('p', {}, 'Ingen pakke endnu. '), el('button', { class: 'btn', onclick: () => setView('calendar') }, 'Tilbage til kalenderen'));
  const types = arr(pkg.kundetyper);
  const k = types[state.typeIdx] || types[0] || {};

  const copyAll = async () => {
    const text = packageRows(pkg).map(([a, b, c]) => `${a}${b ? ' · ' + b : ''}: ${c}`).join('\n');
    try { await navigator.clipboard.writeText(`${s.navn}\n\n${text}`); alert('Pakken er kopieret.'); } catch { alert('Kopiering blev blokeret af browseren.'); }
  };
  const csv = () => {
    const q = (v) => `"${txt(v).replace(/"/g, '""')}"`;
    const body = [['Platform', 'Felt', 'Tekst', 'Tegn'], ...packageRows(pkg).map((r) => [...r, txt(r[2]).length])].map((r) => r.map(q).join(';')).join('\r\n');
    downloadFile(`kreativ-pakke-${s.id}.csv`, '\ufeff' + body, 'text/csv');
  };

  return el('div', { class: 'wrap', style: 'padding-bottom:64px' },
    el('div', { style: 'display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:16px;margin-bottom:24px' },
      el('div', {},
        el('button', { class: 'linkish', style: 'margin:0 0 8px', onclick: () => setView('calendar') }, '← Tilbage til kalenderen'),
        el('h1', { class: 'page-title' }, `Kreativ pakke: ${txt(s.navn)}`),
        el('p', { class: 'muted', style: 'margin:0;font-size:17px' }, `${txt(s.hvornaar)} · Start: ${txt(s.start)} · ${txt(s.geografi)}`)
      ),
      el('div', { style: 'display:flex;gap:10px;flex-wrap:wrap' },
        el('button', { class: 'btn ghost', onclick: csv }, 'Hent som regneark'),
        el('button', { class: 'btn', onclick: copyAll }, 'Kopiér hele pakken')
      )
    ),
    el('section', { class: 'dark', style: 'padding:32px;display:flex;flex-wrap:wrap;gap:32px' },
      el('div', { style: 'flex:1 1 420px;min-width:0' }, el('div', { class: 'eyebrow' }, 'Kernebudskab'), el('div', { class: 'display', style: 'font-size:32px;font-weight:700;line-height:1.15' }, txt(pkg.kernebudskab))),
      el('div', { style: 'flex:1 1 320px;min-width:0' }, el('div', { class: 'eyebrow' }, 'Tre vinkler'),
        el('div', { class: 'angles' }, ...arr(pkg.vinkler).map((v) => el('div', {}, el('b', {}, txt(v.navn), ': '), txt(v.tekst)))))
    ),
    types.length > 1 ? el('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Kundetype' },
      el('b', { style: 'font-size:14px;margin-right:4px' }, 'Tekster til'),
      ...types.map((t, i) => el('button', { class: 'tab', role: 'tab', 'aria-selected': String(i === state.typeIdx), onclick: () => { state.typeIdx = i; render(); } }, txt(t.kundetype)))
    ) : el('div', { style: 'height:24px' }),
    el('div', { class: 'platforms' },
      platform('Meta', 'Facebook og Instagram · feed', field('Primær tekst', k.meta?.primaer, 125), field('Overskrift', k.meta?.overskrift, 40), field('Knap', k.meta?.knap), direction('Kreativ retning', k.meta?.retning)),
      platform('Stories og Reels', 'Instagram og Facebook · 9:16', field('Hook, første 2 sekunder', k.stories?.hook, 40), list('Tekst på skærmen', k.stories?.skaerm), direction('Kreativ retning', k.stories?.retning)),
      platform('Google søgning', 'Responsiv søgeannonce', list('Overskrifter', k.google?.overskrifter, 30), list('Beskrivelser', k.google?.beskrivelser, 90), direction('Søgeord at byde på', arr(k.google?.soegeord).join(', '))),
      platform('Displaybannere', 'Google Display · responsive', field('Kort overskrift', k.display?.kort, 30), field('Lang overskrift', k.display?.lang, 90), field('Beskrivelse', k.display?.beskrivelse, 90), direction('Kreativ retning', k.display?.retning)),
      platform('Snapchat', 'Snap Ads · 9:16', field('Overskrift', k.snapchat?.overskrift, 34), direction('Kreativ retning', k.snapchat?.retning)),
      platform('Nyhedsbrev', `Udsendes: ${txt(s.start)}`, field('Emnelinje', k.nyhedsbrev?.emne, 50), field('Preheader', k.nyhedsbrev?.preheader, 90), direction('Indholdsidé', k.nyhedsbrev?.ide))
    ),
    el('p', { class: 'muted', style: 'font-size:14px;margin-top:24px' }, 'Tegngrænserne følger platformenes anbefalinger. Læs teksterne igennem, før de bruges.')
  );
}

// ---------- Render ----------

function render() {
  updateSteps();
  const views = { start: renderStart, profile: renderProfile, calendar: renderCalendar, package: renderPackage };
  if ((state.view !== 'start' && !state.profile) || ((state.view === 'calendar' || state.view === 'package') && !state.calendar)) state.view = 'start';
  app.replaceChildren(views[state.view]());
}

document.querySelector('[data-nav="start"]').addEventListener('click', (e) => { e.preventDefault(); setView('start'); });
render();
