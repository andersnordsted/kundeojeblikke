// Kontekstkalenderen: frontend. Ingen frameworks, ingen afhængigheder.

const PLATFORMS = [
  { id: 'meta', navn: 'Meta feed', note: 'Facebook og Instagram' },
  { id: 'stories', navn: 'Stories og Reels', note: 'Lodret video, 9:16' },
  { id: 'google', navn: 'Google Søgning', note: 'Responsive søgeannoncer' },
  { id: 'display', navn: 'Display', note: 'Responsive bannere' },
  { id: 'snapchat', navn: 'Snapchat', note: 'Snap Ads' },
  { id: 'nyhedsbrev', navn: 'Nyhedsbrev', note: 'E-mail' }
];
const state = { view: 'start', url: '', description: '', useDescription: false, profile: null, calendar: null, selectedId: null, packages: {}, packageKey: '', platforms: PLATFORMS.map((x) => x.id), typeIdx: 0, votes: {}, suggestOpen: false, suggestDone: false, error: '' };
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

// ---------- Feedback og forslag ----------

const BRANCHER = ['Mode og tilbehør', 'Sport og fritid', 'Bolig og have', 'Mad og drikke', 'Skønhed og sundhed', 'Rejser og oplevelser', 'Restaurant og café', 'Service og håndværk', 'Børn og familie', 'Elektronik og teknik', 'B2B software og IT', 'B2B rådgivning og services', 'Finans og forsikring', 'Andet'];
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
        el('div', {}, el('b', {}, 'Mangler der en kontekst?'), el('p', { class: 'muted', style: 'margin:2px 0 0;font-size:15px' }, 'Foreslå den, så kan den komme med i biblioteket og gavne andre i din branche.')),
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
  const desc = el('textarea', { id: 'desc', placeholder: 'Fx: Vi er en webshop med løbesko, løbetøj og udstyr til motionister i hele Danmark.' }, state.description);

  const submit = async (e) => {
    e.preventDefault();
    state.url = urlInput.value.trim();
    state.description = desc.value.trim();
    if (!state.useDescription && !state.url) return showError(new Error('Skriv adressen på dit website.'));
    if (state.useDescription && state.description.length < 20) return showError(new Error('Skriv lidt mere om forretningen.'));
    try {
      state.profile = await api('profile', state.useDescription ? { description: state.description } : { url: state.url }, 'Analyserer website, produkter og tone of voice…');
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
        el('p', { class: 'lead' }, 'Indtast dit website, og få en kontekstkalender for de næste 12 måneder. Den kobler danske kontekster, fra lønningsdag til første frost, til dine produkter og segmenter og giver dig kreative vinkler og copy til de kanaler, du bruger.'),
        el('form', { onsubmit: submit },
          state.useDescription
            ? el('div', {}, el('label', { class: 'field-label', for: 'desc' }, 'Beskriv forretningen, produkterne og målgruppen'), desc, el('div', { style: 'margin-top:12px' }, el('button', { class: 'btn big', type: 'submit' }, 'Analysér forretningen →')))
            : el('div', {}, el('label', { class: 'field-label', for: 'url' }, 'Dit website'), el('div', { class: 'url-row' }, urlInput, el('button', { class: 'btn big', type: 'submit' }, 'Analysér website →'))),
          el('button', { type: 'button', class: 'linkish', onclick: () => { state.useDescription = !state.useDescription; render(); } },
            state.useDescription ? 'Brug mit website i stedet' : 'Kan vi ikke læse dit website? Beskriv forretningen i stedet')
        ),
        errorBox(),
        el('div', { class: 'checks' }, check('Gratis'), check('Intet login'), check('Ingen persondata'))
      ),
      el('div', { class: 'card', style: 'flex:1 1 380px;min-width:0' },
        el('div', { class: 'label' }, 'Sådan virker det'),
        el('div', { class: 'stack', style: 'margin-top:12px' },
          ...[['Indtast dit website', 'Vi analyserer produkter, målgrupper og tone of voice.'],
            ['Tilpas profil, målretning og segmentering', 'Justér segmenter, købsrejse og geografisk målretning, så budskaberne rammer de rigtige.'],
            ['Få din kontekstkalender', '14-18 relevante kontekster med kampagnestart, budskab pr. segment og kreativt input til de kanaler, du vælger.']]
            .map(([h, p], i) => el('div', { style: 'display:flex;gap:14px' }, el('div', { class: 'num', style: 'flex-shrink:0;margin:0' }, i + 1), el('div', {}, el('b', {}, h), el('div', { class: 'muted', style: 'font-size:15px' }, p))))
        )
      )
    ),
    el('section', { class: 'dark', style: 'border-radius:0' },
      el('div', { class: 'wrap', style: 'padding-top:56px;padding-bottom:56px;display:flex;flex-wrap:wrap;gap:32px;align-items:center' },
        el('h2', { style: 'flex:1 1 420px;margin:0;font-size:36px;line-height:1.1' }, 'Kontekstrelevante budskaber året rundt'),
        el('p', { style: 'flex:1 1 420px;margin:0;font-size:18px;color:#C7CCD6' }, 'Tidspunkt, sted, sæson og vejr er kontekstdata, som alle virksomheder har adgang til. Brugt rigtigt giver de budskaber, der føles relevante for kunden lige nu, uden en eneste kundeliste.')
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
      state.calendar = await api('calendar', { profile: p }, 'Udvælger relevante kontekster… Det kan tage op til et par minutter.');
      state.packages = {}; state.votes = {}; state.suggestDone = false; state.suggestOpen = false;
      const items = arr(state.calendar.oejeblikke);
      state.selectedId = (items.find((m) => m.dato && m.id !== 'loenningsdag') || items[0] || {}).id || null;
      setView('calendar');
    } catch (err) { showError(err); }
  };

  return el('div', { class: 'wrap', style: 'padding-bottom:64px' },
    el('h1', { class: 'page-title' }, 'Sådan forstår vi ', !state.useDescription && state.url ? state.url.replace(/^https?:\/\//, '').replace(/\/$/, '') : txt(p.navn)),
    el('p', { class: 'muted', style: 'margin:0 0 32px;font-size:18px;max-width:680px' }, txt(p.beskrivelse), ' Tjek analysen, og justér målretningen. Jo skarpere profilen er, jo mere relevante bliver konteksterne og budskaberne.'),
    el('div', { class: 'row' },
      el('div', { class: 'grow stack' },
        el('section', { class: 'card' },
          el('h2', { style: 'margin:0 0 12px;font-size:20px;font-family:Inter' }, 'Branche'),
          el('select', { class: 'input sm', style: 'max-width:420px', 'aria-label': 'Branche', onchange: (e) => { p.branche = e.target.value; } },
            ...BRANCHER.map((b) => el('option', { value: b, selected: p.branche === b }, b)))
        ),
        el('section', { class: 'card' },
          el('h2', { style: 'margin:0 0 12px;font-size:20px;font-family:Inter' }, 'Produkter og ydelser'),
          el('div', { class: 'chips' }, ...p.produkter.map((x, i) => el('span', { class: 'chip' }, x, el('button', { type: 'button', 'aria-label': `Fjern ${x}`, onclick: () => { p.produkter.splice(i, 1); render(); } }, '×')))),
          el('div', { class: 'add-chip' }, addInput, el('button', { type: 'button', class: 'btn small ghost', onclick: addProduct }, 'Tilføj'))
        ),
        el('section', { class: 'card' },
          el('h2', { style: 'margin:0 0 4px;font-size:20px;font-family:Inter' }, 'Målgrupper og segmenter'),
          el('p', { class: 'muted', style: 'margin:0 0 12px;font-size:15px' }, 'Hver kontekst får et budskab pr. segment. Klik på teksten for at redigere.'),
          el('div', { class: 'types' }, ...p.kundetyper.map((k) => el('div', { class: 'type' },
            el('input', { value: txt(k.navn), 'aria-label': 'Segment', oninput: (e) => { k.navn = e.target.value; } }),
            el('textarea', { 'aria-label': 'Beskrivelse af segment', oninput: (e) => { k.beskrivelse = e.target.value; } }, txt(k.beskrivelse))
          )))
        ),
        el('section', { class: 'card' },
          el('h2', { style: 'margin:0 0 4px;font-size:20px;font-family:Inter' }, 'Købsrejse og lead time'),
          el('p', { class: 'muted', style: 'margin:0 0 12px;font-size:15px' }, 'Bestemmer, hvor tidligt kommunikationen skal starte før hver kontekst.'),
          choiceGroup('Købsrejse', 'koebsrejse', [['spontan', 'Spontant', '0-7 dage før'], ['planlagt', 'Planlagt', '2-6 uger før'], ['arrangement', 'Arrangement', '2-6 måneder før'], ['b2b', 'B2B med budget', '3-12 måneder før']])
        ),
        el('section', { class: 'card' },
          el('h2', { style: 'margin:0 0 4px;font-size:20px;font-family:Inter' }, 'Geografisk målretning'),
          el('p', { class: 'muted', style: 'margin:0 0 12px;font-size:15px' }, 'Vejr-triggere, ferieperioder og målretning tilpasses det marked, du vælger.'),
          choiceGroup('Markedsområde', 'marked', [['lokalt', 'Lokalt'], ['regionalt', 'Regionalt'], ['hele landet', 'Hele landet']]),
          p.marked !== 'hele landet' ? el('div', { style: 'margin-top:12px;max-width:420px' },
            el('label', { class: 'field-label', for: 'omraade' }, 'By eller landsdel'),
            el('input', { id: 'omraade', class: 'input', style: 'height:48px;font-size:16px', value: txt(p.omraade), oninput: (e) => { p.omraade = e.target.value; } })) : null
        ),
        el('section', { class: 'card' },
          el('h2', { style: 'margin:0 0 12px;font-size:20px;font-family:Inter' }, 'Forretningsmodel'),
          choiceGroup('Kunder', 'kunder', [['private', 'B2C'], ['virksomheder', 'B2B'], ['begge', 'B2C og B2B']])
        )
      ),
      el('aside', { class: 'side stack' },
        el('div', { class: 'card' },
          el('h2', { style: 'margin:0 0 8px;font-size:18px;font-family:Inter' }, 'Tone of voice'),
          el('textarea', { 'aria-label': 'Tone of voice', style: 'min-height:80px', oninput: (e) => { p.tone = e.target.value; } }, txt(p.tone)),
          p.toneEksempel ? el('p', { class: 'muted', style: 'font-size:14px;margin:10px 0 0' }, 'Eksempel fra websitet: "', p.toneEksempel, '"') : null
        ),
        el('div', { class: 'dark' },
          el('div', { class: 'display', style: 'font-size:24px;font-weight:700;margin-bottom:6px' }, 'Klar til din kontekstkalender?'),
          el('p', { style: 'margin:0 0 16px;color:#C7CCD6;font-size:15px' }, 'Vi udvælger de kontekster, der er mest relevante for din forretning og dine segmenter.'),
          el('button', { class: 'btn', style: 'width:100%;background:#fff;color:#15181D', onclick: go }, 'Generér kontekstkalender →'),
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
  }, isNew(m) ? el('span', { class: 'new-badge' }, 'Nyt forslag') : null, el('b', {}, txt(m.navn)), el('span', {}, txt(m.hvornaar)));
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

function downloadIcs() {
  const items = arr(state.calendar.oejeblikke).filter((m) => /^\d{4}-\d{2}-\d{2}$/.test(txt(m.dato)));
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kontekstkalenderen//DA', 'CALSCALE:GREGORIAN'];
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  for (const m of items) {
    const d = m.dato.replace(/-/g, '');
    const next = new Date(m.dato + 'T00:00:00Z'); next.setUTCDate(next.getUTCDate() + 1);
    const desc = [`Start: ${txt(m.start)}`, `Behov: ${txt(m.behov)}`, ...arr(m.budskaber).map((b) => `${txt(b.kundetype)}: ${txt(b.budskab)}`), `Tekstforslag: ${txt(m.tekstforslag)}`].join('\n');
    lines.push('BEGIN:VEVENT', `UID:${m.id}-${d}@kontekstkalenderen`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${next.toISOString().slice(0, 10).replace(/-/g, '')}`, `SUMMARY:${icsEscape(m.navn)}`, `DESCRIPTION:${icsEscape(desc)}`, 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  downloadFile('kontekstkalender.ics', lines.join('\r\n'), 'text/calendar');
}

function weatherGuide() {
  return el('details', { class: 'guide', open: true },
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
  return el('div', { class: 'picker' },
    el('div', { class: 'label', style: 'margin-top:16px' }, 'Kreativt input til kanaler'),
    el('p', { class: 'muted', style: 'font-size:14px;margin:0 0 10px' }, 'Få kerneidé, kreative vinkler og copy pr. segment, tilpasset hver kanals formater og tegngrænser. Vælg de kanaler, du bruger.'),
    el('div', { class: 'checks-grid' }, ...PLATFORMS.map((pl) => el('label', { class: 'check' },
      el('input', { type: 'checkbox', checked: state.platforms.includes(pl.id), onchange: (e) => {
        state.platforms = e.target.checked ? PLATFORMS.map((x) => x.id).filter((id) => id === pl.id || state.platforms.includes(id)) : state.platforms.filter((id) => id !== pl.id);
        render();
      } }),
      el('span', {}, el('b', {}, pl.navn), el('small', {}, pl.note))
    ))),
    el('button', { class: 'btn big', style: 'width:100%;margin-top:12px', disabled: n === 0, onclick: makePackage }, n ? `Generér input til ${n} kanal${n > 1 ? 'er' : ''} →` : 'Vælg mindst én kanal')
  );
}

function renderCalendar() {
  const items = arr(state.calendar.oejeblikke);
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
    if (state.packages[key]) { state.typeIdx = 0; return setView('package'); }
    try {
      state.packages[key] = await api('package', { profile: p, moment: s, platforms: state.platforms }, `Skriver kreative vinkler og copy til ${state.platforms.length} kanal${state.platforms.length > 1 ? 'er' : ''}…`);
      state.typeIdx = 0;
      setView('package');
    } catch (err) { showError(err); }
  };

  return el('div', { class: 'wrap', style: 'padding-bottom:64px' },
    el('div', { style: 'display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:16px;margin-bottom:20px' },
      el('div', {},
        el('h1', { class: 'page-title' }, `Kontekstkalender for ${txt(p.navn)}`),
        el('p', { class: 'muted', style: 'margin:0;font-size:17px' }, `${items.length} kontekster · ${txt(p.marked)}${p.omraade && p.marked !== 'hele landet' ? ' (' + p.omraade + ')' : ''} · de næste 12 måneder`)
      ),
      el('div', { style: 'display:flex;gap:10px;flex-wrap:wrap' },
        el('button', { class: 'btn ghost', onclick: () => setView('profile') }, '← Justér profil'),
        el('button', { class: 'btn', onclick: downloadIcs }, 'Eksportér til kalender (.ics)')
      )
    ),
    el('div', { class: 'legend' },
      el('span', {}, el('i', { style: 'background:#DDE1E7' }), 'Fast dato'),
      el('span', {}, el('i', { style: 'background:#CDEBDA' }), 'Sæson'),
      el('span', {}, el('i', { style: 'background:#D5DCF8' }), 'Tidsskifte'),
      el('span', {}, el('i', { style: 'background:#F7D9BD' }), 'Vejr-trigger')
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
          el('div', { style: 'display:flex;align-items:baseline;gap:10px;flex-wrap:wrap' }, el('h2', { style: 'margin:0;font-size:18px;font-family:Inter' }, 'Vejr-triggere'), el('span', { class: 'muted', style: 'font-size:14px' }, 'Ingen fast dato. Aktiveres, når vejret ændrer sig i dit marked.')),
          el('div', { class: 'weather-list' }, ...weather.map(itemButton)),
          weatherGuide()
        ) : null,
        undated.length ? el('div', { class: 'card', style: 'margin-top:16px' },
          el('div', { style: 'display:flex;align-items:baseline;gap:10px;flex-wrap:wrap' }, el('h2', { style: 'margin:0;font-size:18px;font-family:Inter' }, 'Perioder og nye forslag'), el('span', { class: 'muted', style: 'font-size:14px' }, 'Kontekster uden fast dato og nye kontekster foreslået af AI.')),
          el('div', { class: 'weather-list undated' }, ...undated.map(itemButton))
        ) : null,
        el('div', { style: 'margin-top:16px' }, suggestForm())
      ),
      s ? el('aside', { class: 'side card detail', 'aria-label': 'Valgt kontekst' },
        el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' }, el('span', { class: `pill t-${s.type}` }, TYPE_NAMES[s.type] || s.type), el('span', { class: 'pill t-fast' }, txt(s.geografi))),
        el('h2', {}, txt(s.navn)),
        el('p', { class: 'muted' }, txt(s.hvornaar)),
        isNew(s) ? el('div', { class: 'tip blue' }, el('b', {}, 'Ny kontekst foreslået af AI'), el('p', {}, 'Den står ikke i biblioteket endnu. Synes du, den er relevant, så giv den tommel op. Så kommer den i betragtning til biblioteket.')) : null,
        el('div', { class: 'label' }, 'Er konteksten relevant for din forretning?'),
        voteButtons(`k:${s.id}`, (dir) => sendFeedback({ type: 'stem-kontekst', id: s.id, vote: dir, kontekst: isNew(s) ? { navn: s.navn, type: s.type, tidspunkt: s.hvornaar, geografi: /hele landet/i.test(txt(s.geografi)) ? 'national' : 'regional', relevans: s.behov } : null })),
        el('p', { class: 'muted', style: 'font-size:12px;margin:6px 0 14px' }, PRIVACY_NOTE),
        el('div', { class: 'timebox' }, el('div', {}, el('b', {}, 'Kampagnestart: '), txt(s.start))),
        el('div', { class: 'label' }, 'Kundeindsigt'), el('p', {}, txt(s.behov)),
        arr(s.produkter).length ? [el('div', { class: 'label' }, 'Relevante produkter'), el('p', {}, arr(s.produkter).join(', '))] : null,
        el('div', { class: 'label' }, 'Budskab pr. segment'),
        el('div', { style: 'margin:0 0 14px;display:flex;flex-direction:column;gap:6px' }, ...arr(s.budskaber).map((b) => el('div', {}, el('b', {}, txt(b.kundetype), ': '), txt(b.budskab)))),
        el('div', { class: 'label' }, 'Anbefalede kanaler'), el('p', {}, arr(s.kanaler).join(', ')),
        s.type === 'vejr' ? weatherActivation(s) : null,
        el('div', { class: 'dark', style: 'padding:18px' }, el('div', { class: 'eyebrow' }, 'Headline-forslag'), el('div', { class: 'quote' }, txt(s.tekstforslag))),
        creativePicker(makePackage),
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
  const rows = [['Kerneidé', '', pkg.kernebudskab]];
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
        el('h1', { class: 'page-title' }, `Kreativt input: ${txt(s.navn)}`),
        el('p', { class: 'muted', style: 'margin:0;font-size:17px' }, `${txt(s.hvornaar)} · Kampagnestart: ${txt(s.start)} · ${txt(s.geografi)}`)
      ),
      el('div', { style: 'display:flex;gap:10px;flex-wrap:wrap' },
        el('button', { class: 'btn ghost', onclick: csv }, 'Download som CSV'),
        el('button', { class: 'btn', onclick: copyAll }, 'Kopiér alt')
      )
    ),
    el('section', { class: 'dark', style: 'padding:32px;display:flex;flex-wrap:wrap;gap:32px' },
      el('div', { style: 'flex:1 1 420px;min-width:0' }, el('div', { class: 'eyebrow' }, 'Kerneidé'), el('div', { class: 'display', style: 'font-size:32px;font-weight:700;line-height:1.15' }, txt(pkg.kernebudskab))),
      el('div', { style: 'flex:1 1 320px;min-width:0' }, el('div', { class: 'eyebrow' }, 'Kreative vinkler'),
        el('div', { class: 'angles' }, ...arr(pkg.vinkler).map((v) => el('div', {}, el('b', {}, txt(v.navn), ': '), txt(v.tekst)))))
    ),
    types.length > 1 ? el('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Segment' },
      el('b', { style: 'font-size:14px;margin-right:4px' }, 'Copy til segment'),
      ...types.map((t, i) => el('button', { class: 'tab', role: 'tab', 'aria-selected': String(i === state.typeIdx), onclick: () => { state.typeIdx = i; render(); } }, txt(t.kundetype)))
    ) : el('div', { style: 'height:24px' }),
    el('div', { class: 'platforms' },
      k.meta && platform('Meta feed', 'Facebook og Instagram', field('Primær tekst', k.meta?.primaer, 125), field('Overskrift', k.meta?.overskrift, 40), field('Knap', k.meta?.knap), direction('Kreativ retning', k.meta?.retning)),
      k.stories && platform('Stories og Reels', 'Instagram og Facebook · 9:16', field('Hook, første 2 sekunder', k.stories?.hook, 40), list('Tekst på skærmen', k.stories?.skaerm), direction('Kreativ retning', k.stories?.retning)),
      k.google && platform('Google Søgning', 'Responsiv søgeannonce', list('Overskrifter', k.google?.overskrifter, 30), list('Beskrivelser', k.google?.beskrivelser, 90), direction('Søgeord at byde på', arr(k.google?.soegeord).join(', '))),
      k.display && platform('Display', 'Responsive bannere', field('Kort overskrift', k.display?.kort, 30), field('Lang overskrift', k.display?.lang, 90), field('Beskrivelse', k.display?.beskrivelse, 90), direction('Kreativ retning', k.display?.retning)),
      k.snapchat && platform('Snapchat', 'Snap Ads · 9:16', field('Overskrift', k.snapchat?.overskrift, 34), direction('Kreativ retning', k.snapchat?.retning)),
      k.nyhedsbrev && platform('Nyhedsbrev', `Udsendes: ${txt(s.start)}`, field('Emnelinje', k.nyhedsbrev?.emne, 50), field('Preheader', k.nyhedsbrev?.preheader, 90), direction('Indholdsidé', k.nyhedsbrev?.ide))
    ),
    el('div', { class: 'card', style: 'margin-top:24px;display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap' },
      el('div', {}, el('b', {}, 'Var det kreative input brugbart?'), el('p', { class: 'muted', style: 'margin:2px 0 0;font-size:13px' }, PRIVACY_NOTE)),
      voteButtons(`i:${state.packageKey}`, (dir) => sendFeedback({ type: 'stem-input', vote: dir, kontekst: s.navn, kernebudskab: pkg.kernebudskab, vinkler: arr(pkg.vinkler).map((v) => txt(v.navn)) }), ['Brugbart', 'Ikke brugbart'])
    ),
    el('p', { class: 'muted', style: 'font-size:14px;margin-top:24px' }, 'Tegngrænserne følger platformenes anbefalinger. Gennemgå copy og fakta, før det går i produktion.')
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
