// Kontekst-agenten samlet i én serverfunktion (Vercels gratis plan tillader højst 12).
// Kaldes som /api/agent?a=signals|profile|plan|compare|admin|brand|run|cron
import signals from './_h-signals.js';
import profile from './_h-profile.js';
import plan from './_h-plan.js';
import compare from './_h-compare.js';
import admin from './_h-admin.js';
import brand from './_h-brand.js';
import run from './_h-run.js';
import cron from './_h-cron.js';
import { isCron } from './_agent-lib.js';
const R = { signals, profile, plan, compare, admin, brand, run, cron };
export default function handler(req, res) {
  let a = String((req.query && req.query.a) || '');
  if (!a && isCron(req)) a = 'cron'; // den daglige kørsel kalder /api/agent uden parametre
  if (!R[a]) return res.status(404).json({ error: 'Ukendt handling', code: 404 });
  return R[a](req, res);
}
export const config = { maxDuration: 60 };
