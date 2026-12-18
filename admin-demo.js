// Admin: hvordan demo-sitet bruges. Kun anonyme tællere pr. dag.
// Ingen cookies, IP-adresser eller id'er, så tallene er visninger, ikke unikke personer.

const e = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n = (v) => Number(v || 0);
const fmt = (v) => Math.round(v).toLocaleString('da-DK');
const pctTxt = (a, b) => (b ? `${Math.round((a / b) * 100)} %` : '–');
const dmy = (iso) => { const [, m, d] = iso.split('-'); return `${Number(d)}/${Number(m)}`; };
const sum = (days, f, key) => days.reduce((a, d) => a + n(d[f][key]), 0);

const KILDE = { linkedin: 'LinkedIn', google: 'Google', direkte: 'Direkte eller app', mail: 'Mail', andet: 'Andre sites' };
const ENHED = { mobil: 'Mobil', desktop: 'Computer' };

function delta(cur, prev) {
  if (!prev && !cur) return '<span class="an-delta">–</span>';
  if (!prev) return '<span class="an-delta up">Ny</span>';
  const p = Math.round(((cur - prev) / prev) * 100);
  return `<span class="an-delta ${p >= 0 ? 'up' : 'down'}">${p >= 0 ? '▲' : '▼'} ${Math.abs(p)} % mod perioden før</span>`;
}
const tile = (label, value, extra = '') => `<div class="an-tile"><span class="an-label">${e(label)}</span><b class="an-value">${value}</b>${extra}</div>`;

function barList(items, total) {
  const max = Math.max(1, ...items.map((x) => x.v));
  return `<div class="an-bars">${items.map((x) => `<div class="an-bar" title="${e(x.navn)}: ${fmt(x.v)}">
    <span class="an-bar-name">${e(x.navn)}</span>
    <span class="an-bar-track"><span style="width:${x.v ? Math.max(1.5, (x.v / max) * 100) : 0}%"></span></span>
    <span class="an-bar-val">${fmt(x.v)}${total ? `<small>${pctTxt(x.v, total)}</small>` : ''}</span></div>`).join('')}</div>`;
}

// Søjlediagram over visninger pr. dag, med tooltip pr. søjle.
function dayChart(days) {
  const W = 760, H = 220, L = 36, R = 8, T = 12, B = 26;
  const vals = days.map((d) => n(d.tal.besoeg));
  const max = Math.max(4, ...vals);
  const step = Math.pow(10, Math.floor(Math.log10(max)));
  const top = Math.ceil(max / step) * step;
  const bw = (W - L - R) / days.length;
  const y = (v) => T + (H - T - B) * (1 - v / top);
  const ticks = [0, top / 2, top].map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="an-grid"/><text x="${L - 8}" y="${y(v) + 4}" class="an-axis" text-anchor="end">${fmt(v)}</text>`).join('');
  const every = Math.ceil(days.length / 8);
  const bars = days.map((d, i) => {
    const v = vals[i], x = L + i * bw, w = Math.max(1, bw - 2);
    const label = (i % every === 0 && days.length - 1 - i >= every / 2) || i === days.length - 1 ? `<text x="${x + bw / 2}" y="${H - 8}" class="an-axis" text-anchor="middle">${dmy(d.dato)}</text>` : '';
    return `<g><title>${dmy(d.dato)}: ${fmt(v)} visninger, ${fmt(n(d.tal['demo-start']))} startede demoen</title>
      <rect x="${x}" y="${T}" width="${bw}" height="${H - T - B}" fill="transparent"/>
      ${v ? `<rect x="${x + 1}" y="${y(v)}" width="${w}" height="${H - B - y(v)}" rx="${Math.min(4, w / 2)}" fill="#257de0"/>` : ''}${label}</g>`;
  }).join('');
  return `<div class="an-chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Visninger af demo-sitet pr. dag">${ticks}${bars}</svg></div>`;
}

function table(days) {
  const rows = days.slice().reverse().filter((d) => n(d.tal.besoeg) || n(d.tal['demo-start'])).slice(0, 14);
  if (!rows.length) return '';
  return `<details style="margin-top:10px"><summary class="muted" style="cursor:pointer;font-size:14px">Vis som tabel (seneste dage med besøg)</summary>
    <table class="admin-table" style="margin-top:8px"><thead><tr><th>Dato</th><th style="text-align:right">Visninger</th><th style="text-align:right">Startede demoen</th><th style="text-align:right">Nåede Effekt</th><th style="text-align:right">Kontakt</th></tr></thead>
    <tbody>${rows.map((d) => `<tr><td>${dmy(d.dato)}</td><td style="text-align:right">${fmt(n(d.tal.besoeg))}</td><td style="text-align:right">${fmt(n(d.tal['demo-start']))}</td><td style="text-align:right">${fmt(n(d.tal['trin-4']))}</td><td style="text-align:right">${fmt(n(d.tal.mail) + n(d.tal.ring) + n(d.tal.linkedin))}</td></tr>`).join('')}</tbody></table></details>`;
}

export function renderDemo(root, data, onPeriod) {
  const all = data.dage;
  const cur = all.slice(all.length - data.periode);
  const prev = all.slice(0, all.length - data.periode);
  const T = (k, d = cur) => sum(d, 'tal', k);
  const besoeg = T('besoeg'), start = T('demo-start'), effekt = T('trin-4');
  const kontakt = T('mail') + T('ring') + T('linkedin');
  const kontaktPrev = T('mail', prev) + T('ring', prev) + T('linkedin', prev);
  const iDag = n(all[all.length - 1]?.tal.besoeg);

  const funnel = [
    { navn: 'Besøgte siden', v: besoeg },
    { navn: 'Startede demoen', v: start },
    { navn: 'Trin 2: Kendt kunde', v: T('trin-2') },
    { navn: 'Trin 3: Kanaler', v: T('trin-3') },
    { navn: 'Trin 4: Effekt', v: effekt },
    { navn: 'Så de udvalgte cases', v: T('cases') }
  ];
  const kontaktList = [
    { navn: 'Mail', v: T('mail') },
    { navn: 'Telefon', v: T('ring') },
    { navn: 'LinkedIn', v: T('linkedin') }
  ];
  const kilder = Object.keys(KILDE).map((k) => ({ navn: KILDE[k], v: sum(cur, 'kilde', k) })).sort((a, b) => b.v - a.v);
  const enheder = Object.keys(ENHED).map((k) => ({ navn: ENHED[k], v: sum(cur, 'enhed', k) }));
  const ekstra = [
    { navn: 'Så AI-varianter', v: T('ai') },
    { navn: 'Byggede demo på eget website', v: T('egen-site') },
    { navn: 'Skiftede til engelsk', v: T('engelsk') }
  ];

  root.innerHTML = `
  <div class="an-head">
    <div><h1 class="page-title" style="margin:0">Demo-sitet</h1><p class="muted an-sub" style="margin:4px 0 0">Visninger og klik på din interaktive profil. Anonyme tællere: en person, der kommer igen, tæller igen.</p></div>
    <div class="an-periods" role="group" aria-label="Periode">${[7, 30, 90, 365].map((p) => `<button type="button" data-p="${p}" aria-pressed="${p === data.periode}">${p === 365 ? '1 år' : `${p} dage`}</button>`).join('')}</div>
  </div>
  <div class="an-tiles">
    ${tile('Visninger', fmt(besoeg), delta(besoeg, T('besoeg', prev)) + `<span class="an-hint">${fmt(iDag)} i dag</span>`)}
    ${tile('Startede demoen', fmt(start), `<span class="an-hint">${pctTxt(start, besoeg)} af visningerne</span>`)}
    ${tile('Nåede til Effekt', fmt(effekt), `<span class="an-hint">${pctTxt(effekt, start)} af dem, der startede</span>`)}
    ${tile('Kontaktede dig', fmt(kontakt), delta(kontakt, kontaktPrev) + `<span class="an-hint">mail, telefon eller LinkedIn</span>`)}
  </div>
  <section class="card an-sec"><h2>Visninger pr. dag</h2><p class="muted an-sub">Hold musen over en søjle for at se dagens tal.</p>${besoeg ? dayChart(cur) + table(cur) : '<p class="muted" style="margin:0">Ingen visninger i perioden endnu.</p>'}</section>
  <div class="an-two">
    <section class="card an-sec"><h2>Hvor langt kommer de?</h2><p class="muted an-sub">Procent af alle visninger.</p>${barList(funnel, besoeg)}</section>
    <section class="card an-sec"><h2>Hvor kommer de fra?</h2><p class="muted an-sub">Ud fra linket, de kom fra. LinkedIn-appen tæller ofte som direkte.</p>${barList(kilder, besoeg)}
      <h3 class="an-h3">Enhed</h3>${barList(enheder, besoeg)}</section>
  </div>
  <div class="an-two">
    <section class="card an-sec"><h2>Kontakt</h2><p class="muted an-sub">Klik på knapperne til mail, telefon og LinkedIn.</p>${barList(kontaktList)}</section>
    <section class="card an-sec"><h2>Andre handlinger</h2><p class="muted an-sub">Tegn på, at nogen går i dybden.</p>${barList(ekstra)}</section>
  </div>`;
  root.querySelectorAll('[data-p]').forEach((b) => (b.onclick = () => onPeriod(Number(b.dataset.p))));
}
