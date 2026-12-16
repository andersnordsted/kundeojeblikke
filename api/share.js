// Delbare kontekstkalendere. Gemmes anonymt i 90 dage (400 dage, hvis der føres effektlog) og slettes derefter automatisk.
// Der gemmes kun profil, kalender og evt. effektlog (ingen navne, e-mails eller IP-adresser).

import { redis, hasDb, parseList } from '../lib/db.js';
import { saveShare, cleanId } from '../lib/store.js';

export default async function handler(req, res) {
  if (!hasDb()) return res.status(503).json({ error: 'Deling er ikke sat op endnu.' });
  try {
    if (req.method === 'POST') {
      const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      if (!b.profile || !b.calendar || !Array.isArray(b.calendar.oejeblikke)) throw new Error('Der er ingen kalender at dele.');
      return res.status(200).json(await saveShare(b.profile, b.calendar));
    }
    if (req.method === 'GET') {
      const id = cleanId(req.query?.id);
      if (!id) throw new Error('Mangler id.');
      const raw = await redis('GET', `deling:${id}`);
      if (!raw) return res.status(404).json({ error: 'Kalenderen findes ikke længere. Delte kalendere slettes efter 90 dage.' });
      const ttl = Number(await redis('TTL', `deling:${id}`)) || 0;
      const data = JSON.parse(raw);
      data.udloeber = new Date(Date.now() + Math.max(0, ttl) * 1000).toISOString();
      data.effekt = parseList(await redis('LRANGE', `effekt:${id}`, '0', '199'));
      return res.status(200).json(data);
    }
    return res.status(405).json({ error: 'Metoden understøttes ikke.' });
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Noget gik galt.' });
  }
}
