// Anonyme målinger til admin-dashboardet. Ingen cookies, IP-adresser eller id'er.
// Dagstællere gemmes i 400 dage, så året kan sammenlignes.

import { pipeline } from './db.js';

const DAY_TTL = String(60 * 60 * 24 * 400);
const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Copenhagen' });

export async function countEvent(name, extra = {}) {
  const day = today();
  const cmds = [
    ['HINCRBY', `statistik-dag:${day}`, name, '1'],
    ['EXPIRE', `statistik-dag:${day}`, DAY_TTL],
    ['HINCRBY', `statistik:${day.slice(0, 7)}`, name, '1'],
    ['EXPIRE', `statistik:${day.slice(0, 7)}`, DAY_TTL]
  ];
  if (extra.branche) cmds.push(['HINCRBY', `statistik-branche:${day}`, extra.branche, '1'], ['EXPIRE', `statistik-branche:${day}`, DAY_TTL]);
  await pipeline(cmds);
}

// Demo-sitet: anonyme tællere pr. dag, samt kilde og enhed for besøg.
export async function countDemo(name, { kilde, enhed } = {}) {
  const day = today();
  const cmds = [['HINCRBY', `demo-dag:${day}`, name, '1'], ['EXPIRE', `demo-dag:${day}`, DAY_TTL]];
  if (kilde) cmds.push(['HINCRBY', `demo-kilde:${day}`, kilde, '1'], ['EXPIRE', `demo-kilde:${day}`, DAY_TTL]);
  if (enhed) cmds.push(['HINCRBY', `demo-enhed:${day}`, enhed, '1'], ['EXPIRE', `demo-enhed:${day}`, DAY_TTL]);
  await pipeline(cmds);
}

// Drift pr. AI-trin: antal kald, fejl, samlet svartid og tokens.
export async function countApi(step, { ok, ms, input = 0, output = 0, fejltype = '' }) {
  const day = today();
  const k = `drift:${day}`;
  const cmds = [
    ['HINCRBY', k, `${step}|kald`, '1'],
    ['HINCRBY', k, `${step}|${ok ? 'ok' : 'fejl'}`, '1'],
    ['HINCRBY', k, `${step}|ms`, String(Math.round(ms))],
    ['HINCRBY', k, `${step}|input`, String(Math.round(input))],
    ['HINCRBY', k, `${step}|output`, String(Math.round(output))],
    ['EXPIRE', k, DAY_TTL]
  ];
  if (!ok && fejltype) cmds.push(['HINCRBY', k, `fejl|${fejltype}`, '1']);
  await pipeline(cmds);
}
