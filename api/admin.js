// Admin: se forslag til nye kontekster, godkend eller afvis dem, og se stemmer.
// Kræver miljøvariablen ADMIN_KEY (en adgangskode, du selv vælger i Vercel).

import { redis, pipeline, hasDb, toObject } from '../lib/db.js';

const TYPES = ['fast', 'saeson', 'vejr', 'kontekst', 'b2b'];
const GEO = ['national', 'regional', 'lokal'];

export default async function handler(req, res) {
  const b = req.method === 'POST' ? (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {})) : {};
  const key = req.headers['x-admin-key'] || b.key;
  if (!process.env.ADMIN_KEY) return res.status(500).json({ error: 'ADMIN_KEY er ikke sat i Vercel.' });
  if (key !== process.env.ADMIN_KEY) return res.status(401).json({ error: 'Forkert adgangskode.' });
  if (!hasDb()) return res.status(500).json({ error: 'Databasen er ikke forbundet.' });

  try {
    if (req.method === 'GET') {
      const [forslag, godkendte, stemmer] = await pipeline([
        ['HGETALL', 'kontekster:forslag'],
        ['HGETALL', 'kontekster:godkendte'],
        ['HGETALL', 'stemmer:alle']
      ]);
      const parse = (o) => Object.values(toObject(o)).map((x) => { try { return JSON.parse(x); } catch { return null; } }).filter(Boolean);
      return res.status(200).json({ forslag: parse(forslag), godkendte: parse(godkendte), stemmer: toObject(stemmer) });
    }

    const { action, id } = b;
    if (action === 'approve') {
      const raw = await redis('HGET', 'kontekster:forslag', id);
      if (!raw) throw new Error('Forslaget findes ikke.');
      const f = { ...JSON.parse(raw), ...(b.rettelser || {}) };
      const moment = {
        id: f.id,
        navn: String(f.navn).slice(0, 80),
        type: TYPES.includes(f.type) ? f.type : 'saeson',
        tidspunkt: String(f.tidspunkt || '').slice(0, 140),
        geografi: GEO.includes(f.geografi) ? f.geografi : 'national',
        relevans: String(f.relevans || '').slice(0, 280)
      };
      await pipeline([
        ['HSET', 'kontekster:godkendte', moment.id, JSON.stringify(moment)],
        ['HDEL', 'kontekster:forslag', id]
      ]);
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
