// Brandprofil ud fra domænet. Bruger den hurtige model og få søgninger.
import { ask, limit, cleanDomain, MODEL_FAST, fail } from './_agent-lib.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return fail(res, 'Kun POST', 405);
  const dom = cleanDomain(req.body && req.body.domain);
  if (!dom) return fail(res, 'Skriv et gyldigt domæne, fx ditbrand.dk', 400);
  const stop = limit(req); if (stop) return fail(res, stop, 429);
  try {
    const p = await ask({ model: MODEL_FAST, search: 3, maxTokens: 1200, prompt:
`Søg efter virksomheden bag domænet ${dom} og dens website.
JSON på dansk: {"brand":"virksomhedens navn","what":"én sætning om hvad de sælger og til hvem","products":["3-5 produktkategorier"],"segments":["3-4 sandsynlige kundesegmenter"],"tone":"brandets tone i få ord","url":"https://..."}
Opfind intet. Kan du ikke finde virksomheden, så skriv det i "what" og lad lister være tomme.` });
    res.status(200).json(p);
  } catch (e) { fail(res, e); }
}

export const config = { maxDuration: 60 };
