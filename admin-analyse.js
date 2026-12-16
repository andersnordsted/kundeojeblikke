// Kontekst365 admin: analyse af brug, kvalitet, drift og omkostninger.
// Alle tal er anonyme tællere. Ingen cookies, IP-adresser eller id'er.

const SERIES = [
  { key: 'besoeg', navn: 'Besøg', farve: 'var(--series-1)' },
  { key: 'profil', navn: 'Profiler', farve: 'var(--series-2)' },
  { key: 'kalender', navn: 'Kalendere', farve: 'var(--series-3)' }
];

const STEPS = [
  ['profile', 'Profil (analyse af website)'],
  ['calendar', 'Kontekstkalender'],
  ['package', 'Kreativt input'],
  ['page', 'Sidetjek'],
  ['brief', 'Kampagnebrief']
];

const FEJL = { frabedt: 'Site har frabedt sig analyse', site: 'Sitet kunne ikke læses', ai: 'AI-tjenesten fejlede', andet: 'Andet' };

const e = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n = (v) => Number(v || 0);
const fmt = (v) => Math.round(v).toLocaleString('da-DK');
const kr = (v) => `${v.toLocaleString('da-DK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kr.`;
const pctTxt = (a, b) => (b ? `${Math.round((a / b) * 100)} %` : '–');
const dmy = (iso) => { const [, m, d] = iso.split('-'); return `${Number(d)}/${Number(m)}`; };

function sum(days, key) { return days.reduce((a, d) => a + n(d.tal[key]), 0); }
function drift(days, step, f) { return days.reduce((a, d) => a + n(d.drift[`${step}|${f}`]), 0); }

function delta(cur, prev) {
  if (!prev && !cur) return '<span class="an-delta">–</span>';
  if (!prev) return '<span class="an-delta up">Ny</span>';
  const p = Math.round(((cur - prev) / prev) * 100);
  return `<span class="an-delta ${p >= 0 ? 'up' : 'down'}">${p >= 0 ? '▲' : '▼'} ${Math.abs(p)} %</span>`;
}

function tile(label, value, cmp, hint) {
  return `<div class="an-tile"><span class="an-label">${e(label)}</span><b class="an-value">${value}</b>${cmp || ''}${hint ? `<span class="an-hint">${e(hint)}</span>` : ''}</div>`;
}

function cost(days, pris, step) {
  const steps = step ? [step] : STEPS.map(([s]) => s);
  let inp = 0, out = 0;
  for (const s of steps) { inp += drift(days, s, 'input'); out += drift(days, s, 'output'); }
  return ((inp / 1e6) * pris.inputPrMio + (out / 1e6) * pris.outputPrMio) * pris.kurs;
}

// Linjegraf med fælles y-akse, crosshair og tooltip.
function lineChart(days) {
  const W = 900, H = 260, L = 40, R = 90, T = 16, B = 30;
  const max = Math.max(4, ...days.flatMap((d) => SERIES.map((s) => n(d.tal[s.key]))));
  const top = Math.ceil(max / 4) * 4;
  const x = (i) => L + (days.length === 1 ? 0 : (i / (days.length - 1)) * (W - L - R));
  const y = (v) => T + (1 - v / top) * (H - T - B);
  const grid = [0, 0.25, 0.5, 0.75, 1].map((f) => {
    const v = Math.round(top * f);
    return `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="an-grid"/><text x="${L - 8}" y="${y(v) + 4}" class="an-axis" text-anchor="end">${v}</text>`;
  }).join('');
  const every = Math.max(1, Math.ceil(days.length / 8));
  const xl = days.map((d, i) => ((i % every === 0 && (days.length - 1 - i >= every / 2 || i === days.length - 1)) || i === days.length - 1 ? `<text x="${x(i)}" y="${H - 8}" class="an-axis" text-anchor="middle">${dmy(d.dato)}</text>` : '')).join('');
  const ends = [];
  const lines = SERIES.map((s) => {
    const pts = days.map((d, i) => `${x(i).toFixed(1)},${y(n(d.tal[s.key])).toFixed(1)}`).join(' ');
    const last = n(days[days.length - 1].tal[s.key]);
    ends.push({ s, y: y(last), v: last });
    return `<polyline points="${pts}" fill="none" stroke="${s.farve}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
  }).join('');
  // Direkte labels ved linjeenderne, skubbet fra hinanden så de ikke overlapper.
  ends.sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 14) ends[i].y = ends[i - 1].y + 14;
  const labels = ends.map((p) => `<text x="${W - R + 8}" y="${p.y + 4}" class="an-end">${e(p.s.navn)}</text>`).join('');
  return `<div class="an-chart" data-days='${e(JSON.stringify(days.map((d) => [d.dato, ...SERIES.map((s) => n(d.tal[s.key]))])))}' data-geo='${JSON.stringify({ W, L, R, T, B, H, top })}'>
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Besøg, profiler og kalendere pr. dag">${grid}${xl}${lines}${labels}
      <line class="an-cross" x1="0" x2="0" y1="${T}" y2="${H - B}" visibility="hidden"/>
      <rect class="an-hit" x="${L}" y="${T}" width="${W - L - R}" height="${H - T - B}" fill="transparent"/></svg>
    <div class="an-tip" hidden></div>
  </div>`;
}

function wireChart(root) {
  for (const box of root.querySelectorAll('.an-chart')) {
    const rows = JSON.parse(box.dataset.days);
    const g = JSON.parse(box.dataset.geo);
    const svg = box.querySelector('svg');
    const tip = box.querySelector('.an-tip');
    const cross = box.querySelector('.an-cross');
    const hit = box.querySelector('.an-hit');
    const move = (ev) => {
      const r = svg.getBoundingClientRect();
      const sx = ((ev.clientX - r.left) / r.width) * g.W;
      const i = Math.max(0, Math.min(rows.length - 1, Math.round(((sx - g.L) / (g.W - g.L - g.R)) * (rows.length - 1))));
      const cx = g.L + (rows.length === 1 ? 0 : (i / (rows.length - 1)) * (g.W - g.L - g.R));
      cross.setAttribute('x1', cx); cross.setAttribute('x2', cx); cross.setAttribute('visibility', 'visible');
      const [dato, ...vals] = rows[i];
      tip.innerHTML = `<b>${e(dato)}</b>${SERIES.map((s, k) => `<div><i style="background:${s.farve}"></i>${e(s.navn)}<span>${vals[k]}</span></div>`).join('')}`;
      tip.hidden = false;
      const px = (cx / g.W) * r.width;
      tip.style.left = `${Math.min(r.width - 170, Math.max(0, px + 12))}px`;
    };
    hit.addEventListener('mousemove', move);
    hit.addEventListener('mouseleave', () => { tip.hidden = true; cross.setAttribute('visibility', 'hidden'); });
  }
}

function barList(items, total) {
  const max = Math.max(1, ...items.map((x) => x.v));
  return `<div class="an-bars">${items.map((x) => `<div class="an-bar" title="${e(x.navn)}: ${fmt(x.v)}${x.note ? ' · ' + e(x.note) : ''}">
    <span class="an-bar-name">${e(x.navn)}</span>
    <span class="an-bar-track"><span style="width:${Math.max(1.5, (x.v / max) * 100)}%"></span></span>
    <span class="an-bar-val">${fmt(x.v)}${x.note ? `<small>${e(x.note)}</small>` : total ? `<small>${pctTxt(x.v, total)}</small>` : ''}</span></div>`).join('')}</div>`;
}

export function renderAnalyse(root, data, onPeriod) {
  const all = data.dage;
  const cur = all.slice(all.length - data.periode);
  const prev = all.slice(0, all.length - data.periode);
  const pris = data.pris;
  const S = (k, d = cur) => sum(d, k);
  const effekt = (d) => S('effekt', d) + S('effekt-delt', d);

  const besoeg = S('besoeg'), profiler = S('profil'), kal = S('kalender');
  const dyb = S('pakke') + S('brief') + S('sidetjek');
  const videre = S('delt') + S('ics') + S('workshop');
  const kald = STEPS.reduce((a, [s]) => a + drift(cur, s, 'kald'), 0);
  const fejl = STEPS.reduce((a, [s]) => a + drift(cur, s, 'fejl'), 0);
  const fejlPrev = STEPS.reduce((a, [s]) => a + drift(prev, s, 'fejl'), 0);
  const kaldPrev = STEPS.reduce((a, [s]) => a + drift(prev, s, 'kald'), 0);
  const udgift = cost(cur, pris);

  const funnel = [
    { navn: 'Besøg', v: besoeg },
    { navn: 'Profil lavet', v: profiler },
    { navn: 'Kalender lavet', v: kal },
    { navn: 'Gik i dybden', v: dyb, note: 'kreativt input, briefs og sidetjek' },
    { navn: 'Tog det videre', v: videre, note: 'delt, eksporteret eller workshopark' },
    { navn: 'Målte effekt', v: effekt(cur) }
  ];

  const brancher = {};
  for (const d of cur) for (const [b, v] of Object.entries(d.brancher || {})) brancher[b] = (brancher[b] || 0) + n(v);
  const bItems = Object.entries(brancher).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([navn, v]) => ({ navn, v }));
  const bTotal = Object.values(brancher).reduce((a, b) => a + b, 0);

  const fejltyper = Object.keys(FEJL).map((k) => ({ navn: FEJL[k], v: cur.reduce((a, d) => a + n(d.drift[`fejl|${k}`]), 0) })).filter((x) => x.v);

  const sk = data.stemmerKontekst || {};
  let kop = 0, kned = 0;
  for (const [k, v] of Object.entries(sk)) { if (k.endsWith('|op')) kop += n(v); else if (k.endsWith('|ned')) kned += n(v); }
  let iop = 0, ined = 0;
  for (const [k, v] of Object.entries(data.stemmerInput || {})) { if (k.endsWith('|op')) iop += n(v); else if (k.endsWith('|ned')) ined += n(v); }

  const driftRows = STEPS.map(([s, navn]) => {
    const c = drift(cur, s, 'kald');
    if (!c) return `<tr><td>${e(navn)}</td><td colspan="6" class="muted">Ingen kald i perioden</td></tr>`;
    const f = drift(cur, s, 'fejl');
    const ms = drift(cur, s, 'ms') / c;
    const price = cost(cur, pris, s);
    const fr = f / c;
    return `<tr><td>${e(navn)}</td><td class="an-num">${fmt(c)}</td><td class="an-num"><span class="an-status ${fr > 0.1 ? 'bad' : fr > 0.03 ? 'warn' : 'good'}">${fr > 0.1 ? '▲' : fr > 0.03 ? '●' : '✓'} ${pctTxt(f, c)}</span></td><td class="an-num">${(ms / 1000).toFixed(1).replace('.', ',')} sek.</td>
      <td class="an-num">${fmt(drift(cur, s, 'input') / 1000)}k / ${fmt(drift(cur, s, 'output') / 1000)}k</td><td class="an-num">${kr(price)}</td><td class="an-num">${kr(price / Math.max(1, drift(cur, s, 'ok')))}</td></tr>`;
  }).join('');

  const hasData = cur.some((d) => Object.keys(d.tal).length || Object.keys(d.drift).length);
  const periods = [[7, '7 dage'], [30, '30 dage'], [90, '90 dage'], [365, '12 måneder']];

  root.innerHTML = `
  <div class="an-head">
    <div><h1 class="page-title" style="margin:0">Analyse</h1><p class="muted" style="margin:4px 0 0">Brug, kvalitet og drift af Kontekst365. Sammenlignet med de foregående ${data.periode} dage.</p></div>
    <div class="an-periods" role="group" aria-label="Periode">${periods.map(([v, l]) => `<button type="button" data-p="${v}" aria-pressed="${v === data.periode}">${l}</button>`).join('')}</div>
  </div>
  ${!hasData ? '<div class="card"><p style="margin:0">Der er ingen data i perioden endnu. Dagstallene starter, når den nye version er online. Månedstal fra før ligger under fanen Kontekster.</p></div>' : ''}

  <div class="an-tiles">
    ${tile('Besøg', fmt(besoeg), delta(besoeg, S('besoeg', prev)), 'Unikke sessioner')}
    ${tile('Kalendere lavet', fmt(kal), delta(kal, S('kalender', prev)))}
    ${tile('Besøg → kalender', pctTxt(kal, besoeg), '', 'Konvertering')}
    ${tile('Kreativt input', fmt(S('pakke')), delta(S('pakke'), S('pakke', prev)))}
    ${tile('Briefs og sidetjek', fmt(S('brief') + S('sidetjek')), delta(S('brief') + S('sidetjek'), S('brief', prev) + S('sidetjek', prev)))}
    ${tile('Resultater målt', fmt(effekt(cur)), delta(effekt(cur), effekt(prev)), `${fmt(S('effekt-delt'))} delt i benchmark`)}
    ${tile('AI-udgift', kr(udgift), delta(udgift, cost(prev, pris)), kal ? `${kr(udgift / kal)} pr. kalender` : 'Estimat')}
    ${tile('Fejlrate', pctTxt(fejl, kald), kaldPrev ? `<span class="an-delta">Før: ${pctTxt(fejlPrev, kaldPrev)}</span>` : '', `${fmt(kald)} AI-kald`)}
  </div>

  <section class="card an-sec">
    <h2>Aktivitet pr. dag</h2>
    ${lineChart(cur)}
    <details class="an-table"><summary>Vis som tabel</summary>
      <table class="admin-table"><thead><tr><th>Dato</th>${SERIES.map((s) => `<th class="an-num">${e(s.navn)}</th>`).join('')}<th class="an-num">Kreativt input</th><th class="an-num">Briefs</th><th class="an-num">Sidetjek</th></tr></thead>
      <tbody>${cur.slice().reverse().map((d) => `<tr><td>${e(d.dato)}</td>${SERIES.map((s) => `<td class="an-num">${n(d.tal[s.key])}</td>`).join('')}<td class="an-num">${n(d.tal.pakke)}</td><td class="an-num">${n(d.tal.brief)}</td><td class="an-num">${n(d.tal.sidetjek)}</td></tr>`).join('')}</tbody></table>
    </details>
  </section>

  <div class="an-two">
    <section class="card an-sec">
      <h2>Tragt</h2>
      <p class="muted an-sub">Hvor langt kommer brugerne? Procent af besøg.</p>
      ${barList(funnel, besoeg)}
    </section>
    <section class="card an-sec">
      <h2>Brancher</h2>
      <p class="muted an-sub">Hvem bruger værktøjet? Profiler pr. branche.</p>
      ${bItems.length ? barList(bItems, bTotal) : '<p class="muted">Ingen data endnu.</p>'}
    </section>
  </div>

  <section class="card an-sec">
    <h2>Drift og omkostninger pr. trin</h2>
    <p class="muted an-sub">Pris er et estimat ud fra tokens: $${pris.inputPrMio} pr. mio. input og $${pris.outputPrMio} pr. mio. output, kurs ${String(pris.kurs).replace('.', ',')} kr. Kan ændres med miljøvariablerne PRIS_INPUT_USD, PRIS_OUTPUT_USD og USD_DKK.</p>
    <div style="overflow-x:auto"><table class="admin-table an-drift"><thead><tr><th>Trin</th><th class="an-num">Kald</th><th class="an-num">Fejlrate</th><th class="an-num">Gns. svartid</th><th class="an-num">Tokens ind / ud</th><th class="an-num">Pris i alt</th><th class="an-num">Pr. vellykket</th></tr></thead><tbody>${driftRows}</tbody></table></div>
    ${fejltyper.length ? `<h3 class="an-h3">Fejltyper</h3>${barList(fejltyper)}` : ''}
  </section>

  <section class="card an-sec">
    <h2>Kvalitet</h2>
    <div class="an-tiles three">
      ${tile('Kontekster vurderet relevante', pctTxt(kop, kop + kned), '', `${fmt(kop + kned)} vurderinger i alt`)}
      ${tile('Kreativt input vurderet brugbart', pctTxt(iop, iop + ined), '', `${fmt(iop + ined)} vurderinger i alt`)}
      ${tile('Delte links åbnet', fmt(S('delt-aabnet')), delta(S('delt-aabnet'), S('delt-aabnet', prev)), `${fmt(S('delt'))} kalendere delt`)}
    </div>
  </section>`;

  root.querySelectorAll('.an-periods button').forEach((b) => b.addEventListener('click', () => onPeriod(Number(b.dataset.p))));
  wireChart(root);
}
