// Admin: opret, list, kør og slet brands. Kræver AGENT_ADMIN_KEY (sendes som x-admin-key).
import { ask, isAdmin, cleanDomain, readSite, brandPrompt, cleanProfile, MODEL_FAST, fail, body, db, getJSON, setJSON, newToken, runBrand, hasDB, S } from './_agent-lib.js';
export default async function handler(req, res) {
  if (!process.env.AGENT_ADMIN_KEY) return fail(res, 'AGENT_ADMIN_KEY mangler i Vercel', 500);
  if (!isAdmin(req)) return fail(res, 'Forkert adgangskode', 401);
  if (!hasDB()) return fail(res, 'Lager mangler: forbind Upstash Redis under Storage i Vercel', 500);
  try {
    if (req.method === 'GET') {
      const ids = (await db('SMEMBERS', 'agent:brands')) || [];
      const list = [];
      for (const id of ids) {
        const b = await getJSON('agent:brand:' + id); if (!b) continue;
        const last = await db('LINDEX', 'agent:runs:' + id, 0);
        list.push({ id, token: b.token, domain: b.domain, name: b.name, active: b.active !== false, created: b.created, last });
      }
      list.sort((a, b) => (a.created < b.created ? 1 : -1));
      return res.status(200).json({ brands: list, cron: !!process.env.CRON_SECRET });
    }
    const x = body(req);
    if (x.action === 'create') {
      const dom = cleanDomain(x.domain); if (!dom) return fail(res, 'Ugyldigt domæne', 400);
      const site = await readSite(dom);
      if (site.blocked) return fail(res, 'Websitet har frabedt sig automatisk analyse (robots.txt).', 403);
      const p = cleanProfile(await ask({ model: MODEL_FAST, search: 3, maxTokens: 1500, prompt: brandPrompt(dom, site) }), dom, site);
      const id = dom.replace(/[^a-z0-9]+/g, '-') + '-' + Math.random().toString(36).slice(2, 6);
      const token = newToken();
      const b = { id, token, domain: dom, name: p.brand, profile: p, existing: [], learn: [], active: true, created: new Date().toISOString() };
      await setJSON('agent:brand:' + id, b);
      await db('SET', 'agent:token:' + token, id);
      await db('SADD', 'agent:brands', id);
      return res.status(200).json({ id, token, name: b.name });
    }
    const id = S(x.id, 80);
    const b = await getJSON('agent:brand:' + id); if (!b) return fail(res, 'Brandet findes ikke', 404);
    if (x.action === 'run') { const run = await runBrand(id); return res.status(200).json({ ok: true, date: run.date }); }
    if (x.action === 'toggle') { b.active = !(b.active !== false); await setJSON('agent:brand:' + id, b); return res.status(200).json({ ok: true, active: b.active }); }
    if (x.action === 'delete') {
      await db('SREM', 'agent:brands', id); await db('DEL', 'agent:brand:' + id); await db('DEL', 'agent:token:' + b.token);
      return res.status(200).json({ ok: true });
    }
    fail(res, 'Ukendt handling', 400);
  } catch (e) { fail(res, e); }
}
export const config = { maxDuration: 60 };
