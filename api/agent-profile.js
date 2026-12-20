// Brandprofil og brandkit ud fra domænet: læser forsiden og søger efter brandet.
import { ask, limit, cleanDomain, readSite, brandPrompt, cleanProfile, MODEL_FAST, fail, body } from './_agent-lib.js';
export default async function handler(req, res) {
  if (req.method !== 'POST') return fail(res, 'Kun POST', 405);
  const dom = cleanDomain(body(req).domain);
  if (!dom) return fail(res, 'Skriv et gyldigt domæne, fx ditbrand.dk', 400);
  const stop = limit(req); if (stop) return fail(res, stop, 429);
  try {
    const site = await readSite(dom);
    if (site.blocked) return fail(res, 'Dette website har frabedt sig automatisk analyse (robots.txt).', 403);
    const p = await ask({ model: MODEL_FAST, search: 3, maxTokens: 1500, prompt: brandPrompt(dom, site) });
    res.status(200).json(cleanProfile(p, dom, site));
  } catch (e) { fail(res, e); }
}
export const config = { maxDuration: 60 };
