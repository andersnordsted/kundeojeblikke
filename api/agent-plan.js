// Beslutninger og annoncer. Ingen websøgning her: signalerne er allerede hentet.
import { ask, cleanDomain, today, fail } from './_agent-lib.js';
const S = (x, n = 300) => String(x || '').slice(0, n);

export default async function handler(req, res) {
  if (req.method !== 'POST') return fail(res, 'Kun POST', 405);
  const b = req.body || {};
  const dom = cleanDomain(b.domain);
  if (!dom) return fail(res, 'Ugyldigt domæne', 400);
  const p = b.profile || {};
  const sig = (Array.isArray(b.signals) ? b.signals : []).slice(0, 8)
    .map((s, i) => `${i + 1}. [${S(s.ty, 20)}] ${S(s.t, 120)}: ${S(s.d)} (${S(s.src, 80)})`).join('\n');
  try {
    const v = await ask({ maxTokens: 6000, prompt:
`Du er en marketingagent. I dag er ${today()}. Brand: ${S(b.brand, 80)} (${dom}).
Profil: ${S(p.what)} Produkter: ${(p.products || []).map(x => S(x, 60)).join(', ')}. Segmenter: ${(p.segments || []).map(x => S(x, 60)).join(', ')}. Tone: ${S(p.tone, 80)}.
Dagens signaler (brug kun disse):
${sig}
JSON på dansk:
{"decisions":[{"m":"kundeøjeblik","s":"hvilket signal","seg":"segment og hvilke kundedata","sc":0,"lv":"B|C|D","ev":"evidens i ord","go":true,"why":"kun ved afvist: begrundelse"}],
"moments":[{"t":"titel","why":"to sætninger","ads":[{"ch":"kanal","hl":"overskrift","bd":"brødtekst","cta":"call to action"}],"guard":["regel der er overholdt"]}]}
Krav: 4-5 decisions med score 0-100, heraf mindst 1 afvist med begrundelse. Præcis 3 moments med 4 ads hver i forskellige betalte kanaler, skrevet i brandets tone. Opfind ingen tal om brandets økonomi, lager, priser eller kunder. Ingen falsk knaphed. Ingen påstande, der ikke står i signalerne. Skriv kort: m maks 8 ord, s maks 15 ord, seg maks 15 ord, ev maks 20 ord, why maks 25 ord, overskrifter maks 8 ord, brødtekst maks 20 ord. Skriv decisions først, derefter moments.` });
    res.status(200).json(v);
  } catch (e) { fail(res, e); }
}

export const config = { maxDuration: 60 };
