// Lille klient til Upstash Redis via REST. Ingen afhængigheder.
// Virker med de miljøvariabler, Vercel opretter, når databasen forbindes.
// Er databasen ikke sat op, gør funktionerne ingenting, så værktøjet stadig virker.

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '';
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';

export const hasDb = () => Boolean(URL_ && TOKEN);

export async function redis(...cmd) {
  if (!hasDb()) return null;
  try {
    const res = await fetch(URL_, {
      method: 'POST',
      headers: { authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json' },
      body: JSON.stringify(cmd.map(String))
    });
    const data = await res.json();
    if (data.error) throw new Error(data.error);
    return data.result;
  } catch (err) {
    console.error('Database-fejl', err.message);
    return null;
  }
}

export async function pipeline(cmds) {
  if (!hasDb() || !cmds.length) return [];
  try {
    const res = await fetch(`${URL_}/pipeline`, {
      method: 'POST',
      headers: { authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json' },
      body: JSON.stringify(cmds.map((c) => c.map(String)))
    });
    const data = await res.json();
    return Array.isArray(data) ? data.map((d) => d.result) : [];
  } catch (err) {
    console.error('Database-fejl', err.message);
    return [];
  }
}

// HGETALL svarer med en flad liste [felt, værdi, felt, værdi ...]
export function toObject(list) {
  const out = {};
  if (!Array.isArray(list)) return out;
  for (let i = 0; i < list.length; i += 2) out[list[i]] = list[i + 1];
  return out;
}

export function parseList(list) {
  return (Array.isArray(list) ? list : []).map((x) => { try { return JSON.parse(x); } catch { return null; } }).filter(Boolean);
}

export const BRANCHER = [
  'Mode og tilbehør', 'Sport og fritid', 'Bolig og have', 'Mad og drikke', 'Skønhed og sundhed',
  'Rejser og oplevelser', 'Restaurant og café', 'Service og håndværk', 'Børn og familie', 'Elektronik og teknik',
  'Bil og transport', 'Uddannelse og kurser', 'Kultur og events', 'Bolig og ejendomshandel', 'Energi og forsyning', 'Organisation og offentlig',
  'B2B software og IT', 'B2B rådgivning og services', 'Finans og forsikring', 'Andet'
];

export const slug = (s) => String(s || '').toLowerCase()
  .replace(/æ/g, 'ae').replace(/ø/g, 'oe').replace(/å/g, 'aa')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50);

// Godkendte kontekster fra brugerne, i samme format som biblioteket
export async function approvedMoments() {
  const all = toObject(await redis('HGETALL', 'kontekster:godkendte'));
  return Object.values(all).map((x) => { try { return JSON.parse(x); } catch { return null; } }).filter(Boolean);
}

// Hvad brugere i samme branche har syntes om
export async function learning(branche) {
  const b = BRANCHER.includes(branche) ? branche : 'Andet';
  const [votes, examples] = await pipeline([
    ['HGETALL', `stemmer:${b}`],
    ['LRANGE', `eksempler:${b}`, '0', '4']
  ]);
  const v = toObject(votes);
  const score = {};
  for (const [k, n] of Object.entries(v)) {
    const [id, dir] = k.split('|');
    score[id] = (score[id] || 0) + (dir === 'op' ? 1 : -1) * Number(n || 0);
  }
  const sorted = Object.entries(score).sort((a, b2) => b2[1] - a[1]);
  return {
    godt: sorted.filter(([, n]) => n > 0).slice(0, 10).map(([id]) => id),
    daarligt: sorted.filter(([, n]) => n < 0).slice(0, 10).map(([id]) => id),
    eksempler: parseList(examples)
  };
}
