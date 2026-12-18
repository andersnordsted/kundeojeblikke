// Admin: se forslag til nye kontekster, godkend eller afvis dem, og se stemmer.
// Kræver miljøvariablen ADMIN_KEY (en adgangskode, du selv vælger i Vercel).

import { redis, pipeline, hasDb, toObject, slug } from '../lib/db.js';
import { MOMENTS } from '../lib/moments.js';

// Finder kontekster, der ligner et forslag, så dubletter fanges før godkendelse
const norm = (s) => slug(s).replace(/-/g, '');
const words = (s) => new Set(slug(s).split('-').filter((w) => w.length > 2));
function similar(a, b) {
  const na = norm(a), nb = norm(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  const [short, long] = na.length < nb.length ? [na, nb] : [nb, na];
  if (short.length >= 5 && long.includes(short)) return true;
  const wa = words(a), wb = words(b);
  if (!wa.size || !wb.size) return false;
  const common = [...wa].filter((w) => wb.has(w) || [...wb].some((x) => x.length >= 5 && w.length >= 5 && (x.startsWith(w) || w.startsWith(x)))).length;
  return common / Math.min(wa.size, wb.size) >= 0.6;
}

const TYPES = ['fast', 'saeson', 'vejr', 'kontekst', 'b2b'];
const GEO = ['national', 'regional', 'lokal'];

function cleanMoment(f, id) {
  const navn = String(f.navn || '').trim();
  if (navn.length < 3) throw new Error('Konteksten skal have et navn.');
  return {
    id: id || `ny-${slug(navn)}`,
    navn: navn.slice(0, 80),
    type: TYPES.includes(f.type) ? f.type : 'saeson',
    tidspunkt: String(f.tidspunkt || '').trim().slice(0, 140),
    geografi: GEO.includes(f.geografi) ? f.geografi : 'national',
    relevans: String(f.relevans || '').trim().slice(0, 280)
  };
}

export default async function handler(req, res) {
  const b = req.method === 'POST' ? (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {})) : {};
  const key = req.headers['x-admin-key'] || b.key;
  if (!process.env.ADMIN_KEY) return res.status(500).json({ error: 'ADMIN_KEY er ikke sat i Vercel.' });
  if (key !== process.env.ADMIN_KEY) return res.status(401).json({ error: 'Forkert adgangskode.' });
  if (!hasDb()) return res.status(500).json({ error: 'Databasen er ikke forbundet.' });

  try {
    if (req.method === 'GET' && req.query?.demo !== undefined) {
      // Demo-sitet: dagstal for perioden og perioden før.
      const periode = [7, 30, 90, 365].includes(Number(req.query.periode)) ? Number(req.query.periode) : 30;
      const days = Array.from({ length: periode * 2 }, (_, i) => {
        const d = new Date(); d.setDate(d.getDate() - i);
        return d.toLocaleDateString('sv-SE', { timeZone: 'Europe/Copenhagen' });
      }).reverse();
      const cmds = [];
      for (const d of days) cmds.push(['HGETALL', `demo-dag:${d}`], ['HGETALL', `demo-kilde:${d}`], ['HGETALL', `demo-enhed:${d}`]);
      const out = await pipeline(cmds);
      return res.status(200).json({ periode, dage: days.map((dato, i) => ({ dato, tal: toObject(out[i * 3]), kilde: toObject(out[i * 3 + 1]), enhed: toObject(out[i * 3 + 2]) })) });
    }

    if (req.method === 'GET' && req.query?.dashboard !== undefined) {
      // Analyse: dagstal for den valgte periode og perioden før, til sammenligning.
      const periode = [7, 30, 90, 365].includes(Number(req.query.periode)) ? Number(req.query.periode) : 30;
      const days = Array.from({ length: periode * 2 }, (_, i) => {
        const d = new Date(); d.setDate(d.getDate() - i);
        return d.toLocaleDateString('sv-SE', { timeZone: 'Europe/Copenhagen' });
      }).reverse();
      const cmds = [];
      for (const d of days) cmds.push(['HGETALL', `statistik-dag:${d}`], ['HGETALL', `drift:${d}`], ['HGETALL', `statistik-branche:${d}`]);
      cmds.push(['HGETALL', 'stemmer:alle'], ['HGETALL', 'input:stemmer']);
      const out = await pipeline(cmds);
      const dage = days.map((dato, i) => ({ dato, tal: toObject(out[i * 3]), drift: toObject(out[i * 3 + 1]), brancher: toObject(out[i * 3 + 2]) }));
      return res.status(200).json({
        periode,
        dage,
        stemmerKontekst: toObject(out[days.length * 3]),
        stemmerInput: toObject(out[days.length * 3 + 1]),
        pris: { inputPrMio: Number(process.env.PRIS_INPUT_USD || 2), outputPrMio: Number(process.env.PRIS_OUTPUT_USD || 10), kurs: Number(process.env.USD_DKK || 6.9) }
      });
    }

    if (req.method === 'GET') {
      const months = Array.from({ length: 6 }, (_, i) => { const d = new Date(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - i); return d.toISOString().slice(0, 7); });
      const [forslag, godkendte, stemmer, ...stats] = await pipeline([
        ['HGETALL', 'kontekster:forslag'],
        ['HGETALL', 'kontekster:godkendte'],
        ['HGETALL', 'stemmer:alle'],
        ...months.map((m) => ['HGETALL', `statistik:${m}`])
      ]);
      const parse = (o) => Object.values(toObject(o)).map((x) => { try { return JSON.parse(x); } catch { return null; } }).filter(Boolean);
      const f = parse(forslag), g = parse(godkendte);
      const known = [...MOMENTS.map((m) => ({ ...m, kilde: 'biblioteket' })), ...g.map((m) => ({ ...m, kilde: 'godkendt' }))];
      for (const x of f) x.ligner = known.filter((m) => m.id !== x.id && similar(m.navn, x.navn)).map((m) => ({ navn: m.navn, tidspunkt: m.tidspunkt, kilde: m.kilde }));
      for (const x of g) x.ligner = MOMENTS.filter((m) => similar(m.navn, x.navn)).map((m) => ({ navn: m.navn, tidspunkt: m.tidspunkt, kilde: 'biblioteket' }));
      const statistik = months.map((m, i) => ({ maaned: m, tal: toObject(stats[i]) }));
      return res.status(200).json({ forslag: f, godkendte: g, stemmer: toObject(stemmer), statistik });
    }

    const { action, id } = b;
    if (action === 'approve') {
      const raw = await redis('HGET', 'kontekster:forslag', id);
      if (!raw) throw new Error('Forslaget findes ikke.');
      const moment = cleanMoment({ ...JSON.parse(raw), ...(b.rettelser || {}) });
      await pipeline([
        ['HSET', 'kontekster:godkendte', moment.id, JSON.stringify(moment)],
        ['HDEL', 'kontekster:forslag', id]
      ]);
      return res.status(200).json({ ok: true });
    }
    if (action === 'update') {
      // Ret en godkendt kontekst. Id'et bevares, så stemmer og læring stadig hænger sammen.
      const raw = await redis('HGET', 'kontekster:godkendte', id);
      if (!raw) throw new Error('Konteksten findes ikke.');
      const moment = cleanMoment({ ...JSON.parse(raw), ...(b.rettelser || {}) }, id);
      await redis('HSET', 'kontekster:godkendte', id, JSON.stringify(moment));
      return res.status(200).json({ ok: true });
    }
    if (action === 'reject') {
      await redis('HDEL', 'kontekster:forslag', id);
      return res.status(200).json({ ok: true });
    }
    if (action === 'remove') {
      await redis('HDEL', 'kontekster:godkendte', id);
      return res.status(200).json({ ok: true });
    }
    throw new Error('Ukendt handling.');
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Noget gik galt.' });
  }
}
