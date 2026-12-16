// Effektlog og benchmark. Resultater gemmes på den anonyme kalender (samme id som delte links).
// Benchmark er frivilligt og gemmer kun branche, kontekst, kanal og løft. Aldrig navn eller website.

import { createHash, randomBytes } from 'node:crypto';
import { redis, pipeline, hasDb, parseList, BRANCHER, slug } from '../lib/db.js';
import { saveShare, cleanId, LOG_TTL } from '../lib/store.js';
import { evaluate, benchmarks } from '../lib/effect.js';
import { countEvent } from '../lib/metrics.js';

const KANALER = ['Meta', 'Stories og Reels', 'Google Søgning', 'Display', 'Snapchat', 'Nyhedsbrev', 'Website', 'SMS', 'Butik', 'Andet'];
const MAAL = ['klikrate', 'konvertering', 'aabningsrate', 'andet'];
const KONTROL = ['generisk', 'sidste-aar', 'foer', 'andet'];
const clean = (v, max) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, max);
const num = (v) => Math.max(0, Math.min(1e9, Math.round(Number(v) || 0)));
const branchOf = (b) => (BRANCHER.includes(b) ? b : 'Andet');
const ctxKey = (id, navn) => (id && !String(id).startsWith('ny-') ? clean(id, 60) : `ny-${slug(navn)}`);

export default async function handler(req, res) {
  if (!hasDb()) return res.status(503).json({ error: 'Effektmåling er ikke sat op endnu.' });
  try {
    if (req.method === 'GET') {
      if (req.query?.benchmark !== undefined) return res.status(200).json(await benchmarks(branchOf(req.query.benchmark)));
      const id = cleanId(req.query?.id);
      if (!id) throw new Error('Mangler id.');
      return res.status(200).json({ effekt: parseList(await redis('LRANGE', `effekt:${id}`, '0', '199')) });
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Metoden understøttes ikke.' });
    const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});

    if (b.action === 'remove') {
      const id = cleanId(b.id);
      const entryId = clean(b.entryId, 30);
      const list = parseList(await redis('LRANGE', `effekt:${id}`, '0', '199'));
      const keep = list.filter((e) => e.id !== entryId);
      await pipeline([['DEL', `effekt:${id}`], ...(keep.length ? [['RPUSH', `effekt:${id}`, ...keep.map((e) => JSON.stringify(e))], ['EXPIRE', `effekt:${id}`, String(LOG_TTL)]] : [])]);
      return res.status(200).json({ effekt: keep });
    }

    // Tilføj et resultat. Findes kalenderen ikke på et link endnu, oprettes det her.
    let id = cleanId(b.id);
    let created = null;
    if (!id || !(await redis('EXISTS', `deling:${id}`))) {
      created = await saveShare(b.profile, b.calendar);
      id = created.id;
    }
    const e = b.entry || {};
    const a = { n: num(e.a?.n), x: num(e.a?.x) };
    const k = { n: num(e.b?.n), x: num(e.b?.x) };
    const result = evaluate(a, k);
    if (!result) throw new Error('Tjek tallene: Antal klik eller køb kan ikke være større end antal visninger eller besøg, og begge varianter skal have tal.');
    const entry = {
      id: randomBytes(6).toString('base64url'),
      oprettet: new Date().toISOString(),
      kontekstId: clean(e.kontekstId, 60),
      kontekst: clean(e.kontekst, 80),
      kanal: KANALER.includes(e.kanal) ? e.kanal : 'Andet',
      maal: MAAL.includes(e.maal) ? e.maal : 'andet',
      kontrol: KONTROL.includes(e.kontrol) ? e.kontrol : 'andet',
      periode: clean(e.periode, 40),
      note: clean(e.note, 200),
      a, b: k,
      loeft: result.lift, pVaerdi: result.pValue, dom: result.dom, nok: result.nok,
      delt: false
    };
    if (!entry.kontekst) throw new Error('Vælg en kontekst.');

    // Frivilligt benchmark: kun når tallene er store nok, og hvert link tæller én gang pr. kontekst og kanal.
    const branche = branchOf(b.branche);
    if (b.del === true && result.nok && result.lift !== null && Number.isFinite(result.lift)) {
      const key = ctxKey(entry.kontekstId, entry.kontekst);
      const lift = Math.max(-0.9, Math.min(5, result.lift));
      const anon = createHash('sha256').update(`${id}|${key}|${entry.kanal}`).digest('hex').slice(0, 16);
      const isNew = await redis('SADD', `benchmark-ids:${branche}`, anon);
      if (Number(isNew) === 1) {
        await pipeline([
          ['HINCRBY', `benchmark:${branche}`, `${key}|n`, '1'],
          ['HINCRBY', `benchmark:${branche}`, `${key}|sum`, String(Math.round(lift * 1000))],
          ['HINCRBY', `benchmark:${branche}`, `${key}|sikre`, result.dom === 'sikker-bedre' ? '1' : '0'],
          ['HSET', `benchmark-navne:${branche}`, key, entry.kontekst]
        ]);
        entry.delt = true;
      }
    }
    await pipeline([
      ['LPUSH', `effekt:${id}`, JSON.stringify(entry)],
      ['LTRIM', `effekt:${id}`, '0', '199'],
      ['EXPIRE', `effekt:${id}`, String(LOG_TTL)],
      ['EXPIRE', `deling:${id}`, String(LOG_TTL)]
    ]);
    await countEvent(entry.delt ? 'effekt-delt' : 'effekt').catch(() => {});
    const list = parseList(await redis('LRANGE', `effekt:${id}`, '0', '199'));
    return res.status(200).json({ id, created: !!created, udloeber: new Date(Date.now() + LOG_TTL * 1000).toISOString(), effekt: list });
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Noget gik galt.' });
  }
}
