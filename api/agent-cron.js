// Den daglige kørsel. Vercel kalder den hver morgen (se vercel.json).
// Henter først dagens signaler én gang og starter derefter agenten for hvert aktivt brand.
import { isCron, fail, getSignals, db, getJSON, S } from './_agent-lib.js';
export default async function handler(req, res) {
  if (!isCron(req)) return fail(res, 'Ingen adgang', 401);
  const step = S(req.query && req.query.step, 10);
  try {
    const s = await getSignals();
    if (step === 'signals') return res.status(200).json({ ok: true, signals: s.signals.length });
    const ids = (await db('SMEMBERS', 'agent:brands')) || [];
    const active = [];
    for (const id of ids) { const b = await getJSON('agent:brand:' + id); if (b && b.active !== false) active.push(id); }
    const origin = 'https://' + req.headers.host;
    // Hvert brand får sin egen kørsel, så ét langsomt brand ikke stopper de andre.
    const all = Promise.allSettled(active.map(id => fetch(origin + '/api/agent-run', {
      method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + process.env.CRON_SECRET },
      body: JSON.stringify({ id }),
    }).then(r => r.status)));
    // Kørslerne fortsætter hver for sig, også hvis denne funktion når sin tidsgrænse.
    const results = await Promise.race([all, new Promise(r => setTimeout(() => r(null), 25000))]);
    res.status(200).json({ ok: true, brands: active.length, results: results ? results.map(r => r.status === 'fulfilled' ? r.value : 'fejl') : 'startet' });
  } catch (e) { fail(res, e); }
}
export const config = { maxDuration: 60 };
