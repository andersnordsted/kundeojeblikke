// Kører agenten for ét brand. Kaldes af den daglige kørsel (CRON_SECRET).
import { isCron, isAdmin, fail, body, runBrand, S } from './_agent-lib.js';
export default async function handler(req, res) {
  if (!isCron(req) && !isAdmin(req)) return fail(res, 'Ingen adgang', 401);
  try { const run = await runBrand(S(body(req).id || (req.query && req.query.id), 80)); res.status(200).json({ ok: true, date: run.date }); }
  catch (e) { fail(res, e); }
}
export const config = { maxDuration: 60 };
