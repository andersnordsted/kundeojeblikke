// Studiet for ét brand. Adgang med brandets hemmelige link (?t=...).
import { fail, body, db, getJSON, setJSON, runBrand, hasDB, S, cleanAd, okUrl, dateKey } from './_agent-lib.js';
const hex = c => /^#[0-9a-fA-F]{6}$/.test(c || '') ? c : null;
export default async function handler(req, res) {
  if (!hasDB()) return fail(res, 'Lager mangler', 500);
  const t = S(req.query && req.query.t, 64);
  const id = t ? await db('GET', 'agent:token:' + t) : null;
  if (!id) return fail(res, 'Linket er ugyldigt eller udløbet', 404);
  const key = 'agent:brand:' + id;
  try {
    const b = await getJSON(key); if (!b) return fail(res, 'Brandet findes ikke', 404);
    if (req.method === 'GET') {
      const runs = (await db('LRANGE', 'agent:runs:' + id, 0, 29)) || [];
      const d = S(req.query.d, 10) || runs[0];
      const run = d ? await getJSON('agent:run:' + id + ':' + d) : null;
      const { token, ...pub } = b;
      return res.status(200).json({ brand: pub, runs, run });
    }
    const x = body(req);
    if (x.action === 'existing') {
      b.existing = (x.ads || []).slice(0, 3).map(cleanAd).filter(a => a.hl || a.bd);
      await setJSON(key, b); return res.status(200).json({ ok: true, existing: b.existing });
    }
    if (x.action === 'profile') {
      const p = x.profile || {}, cur = b.profile || {};
      cur.promise = S(p.promise, 240); cur.tone = S(p.tone, 80);
      cur.pillars = (p.pillars || []).slice(0, 3).map(v => S(v, 40)).filter(Boolean);
      cur.dos = (p.dos || []).slice(0, 3).map(v => S(v, 120)).filter(Boolean);
      cur.donts = (p.donts || []).slice(0, 3).map(v => S(v, 120)).filter(Boolean);
      cur.colors = (p.colors || []).map(hex).filter(Boolean).slice(0, 4);
      if (p.logo === '' || okUrl(p.logo)) cur.logo = p.logo;
      b.profile = cur; await setJSON(key, b); return res.status(200).json({ ok: true, profile: cur });
    }
    if (x.action === 'run') {
      const k = 'agent:manual:' + id + ':' + dateKey();
      const n = await db('INCR', k); await db('EXPIRE', k, 60 * 60 * 26);
      if (n > 3) return fail(res, 'Højst 3 ekstra kørsler om dagen', 429);
      const run = await runBrand(id); return res.status(200).json({ ok: true, date: run.date });
    }
    // redigering af forslag i en kørsel
    const d = S(x.date, 10); const rk = 'agent:run:' + id + ':' + d;
    const run = await getJSON(rk); if (!run) return fail(res, 'Kørslen findes ikke', 404);
    if (x.action === 'ad') {
      const m = run.moments[+x.mi]; const a = m && m.ads[+x.ai]; if (!a) return fail(res, 'Forslaget findes ikke', 404);
      ['hl', 'bd', 'cta'].forEach(f => { if (typeof x[f] === 'string') { a[f] = S(x[f], f === 'bd' ? 300 : 120); a.edited = true; } });
      if (['farve', 'lys', 'billede'].includes(x.variant)) a.variant = x.variant;
      if (['pending', 'approved', 'rejected'].includes(x.status)) {
        a.status = x.status;
        if (x.status !== 'pending') { b.learn = (b.learn || []).concat({ action: x.status, t: S(m.t, 80) + ' / ' + S(a.ch, 30), note: S(x.note, 140), at: new Date().toISOString() }).slice(-40); await setJSON(key, b); }
      }
      await setJSON(rk, run, 60 * 60 * 24 * 60); return res.status(200).json({ ok: true, ad: a });
    }
    if (x.action === 'cmp') {
      const it = run.compare && run.compare[+x.i]; if (!it) return fail(res, 'Findes ikke', 404);
      if (x.better) { const nb = cleanAd({ ...it.better, ...x.better }); nb.fmt = it.better.fmt; it.better = nb; it.edited = true; }
      if (['pending', 'approved', 'rejected'].includes(x.status)) it.status = x.status;
      await setJSON(rk, run, 60 * 60 * 24 * 60); return res.status(200).json({ ok: true, item: it });
    }
    fail(res, 'Ukendt handling', 400);
  } catch (e) { fail(res, e); }
}
export const config = { maxDuration: 60 };
