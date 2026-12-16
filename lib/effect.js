import { pipeline } from './db.js';

// Fælles beregninger for effektmåling: løft og statistisk sikkerhed (to-andels z-test).

function normCdf(z) {
  // Abramowitz-Stegun-tilnærmelse til standardnormalfordelingen
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp((-z * z) / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}

// a = kontekstvarianten, b = kontrol. n = visninger/besøg, x = klik/køb.
export function evaluate(a, b) {
  const n1 = Number(a?.n), x1 = Number(a?.x), n2 = Number(b?.n), x2 = Number(b?.x);
  if (![n1, x1, n2, x2].every((v) => Number.isFinite(v) && v >= 0) || n1 <= 0 || n2 <= 0 || x1 > n1 || x2 > n2) return null;
  const p1 = x1 / n1;
  const p2 = x2 / n2;
  const lift = p2 > 0 ? (p1 - p2) / p2 : null;
  const pool = (x1 + x2) / (n1 + n2);
  const se = Math.sqrt(pool * (1 - pool) * (1 / n1 + 1 / n2));
  const z = se > 0 ? (p1 - p2) / se : 0;
  const pValue = se > 0 ? 2 * (1 - normCdf(Math.abs(z))) : 1;
  let dom;
  if (pValue < 0.05 && p1 > p2) dom = 'sikker-bedre';
  else if (pValue < 0.05 && p1 < p2) dom = 'sikker-daarligere';
  else if (pValue < 0.2) dom = 'tendens';
  else dom = 'usikker';
  return { p1, p2, lift, pValue, dom, nok: n1 >= 100 && n2 >= 100 && x1 + x2 >= 10 };
}

export const VERDICT = {
  'sikker-bedre': 'Sikker forbedring',
  'sikker-daarligere': 'Kontrollen klarede sig bedre',
  tendens: 'Tendens, men ikke sikker endnu',
  usikker: 'Ingen sikker forskel'
};

// Kun kontekster med mindst 3 bidrag vises, så ingen enkelt virksomhed kan genkendes.
export async function benchmarks(branche) {
  const [raw, names] = await pipeline([['HGETALL', `benchmark:${branche}`], ['HGETALL', `benchmark-navne:${branche}`]]);
  const h = {};
  for (let i = 0; i < (raw || []).length; i += 2) h[raw[i]] = Number(raw[i + 1]);
  const nm = {};
  for (let i = 0; i < (names || []).length; i += 2) nm[names[i]] = names[i + 1];
  const out = {};
  for (const field of Object.keys(h)) {
    if (!field.endsWith('|n')) continue;
    const key = field.slice(0, -2);
    const n = h[field];
    if (n < 3) continue;
    out[key] = { navn: nm[key] || key, n, snitLoeft: Math.round((h[`${key}|sum`] / n) / 10) / 100, sikre: h[`${key}|sikre`] || 0 };
  }
  return { branche, kontekster: out };
}
