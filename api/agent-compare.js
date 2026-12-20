// Sammenligner nuværende annoncer (eller forsidens budskaber) med optimerede udgaver.
import { ask, limit, cleanDomain, comparePrompt, cleanCompare, fail, body } from './_agent-lib.js';
export default async function handler(req, res) {
  if (req.method !== 'POST') return fail(res, 'Kun POST', 405);
  const b = body(req); const dom = cleanDomain(b.domain);
  if (!dom) return fail(res, 'Ugyldigt domæne', 400);
  const stop = limit(req, 'compare'); if (stop) return fail(res, stop, 429);
  try {
    const p = b.profile || {};
    const v = await ask({ maxTokens: 2500, prompt: comparePrompt({ domain: dom, name: b.brand, profile: p }, b.signals, b.existing, p.site) });
    res.status(200).json(cleanCompare(v));
  } catch (e) { fail(res, e); }
}
export const config = { maxDuration: 60 };
