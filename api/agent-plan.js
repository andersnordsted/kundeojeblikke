// Beslutninger, brandfit og annoncer for den offentlige side.
import { ask, limit, cleanDomain, planPrompt, cleanPlan, fail, body } from './_agent-lib.js';
export default async function handler(req, res) {
  if (req.method !== 'POST') return fail(res, 'Kun POST', 405);
  const b = body(req); const dom = cleanDomain(b.domain);
  if (!dom) return fail(res, 'Ugyldigt domæne', 400);
  const stop = limit(req, 'plan'); if (stop) return fail(res, stop, 429);
  try {
    const v = await ask({ maxTokens: 6000, prompt: planPrompt({ domain: dom, name: b.brand, profile: b.profile || {} }, b.signals) });
    res.status(200).json(cleanPlan(v));
  } catch (e) { fail(res, e); }
}
export const config = { maxDuration: 60 };
