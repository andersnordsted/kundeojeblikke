// Dagens danske signaler. Hentes én gang og gemmes i Vercels cache i 12 timer,
// så alle besøgende deler samme søgning. Det er den største besparelse.
import { ask, today, fail } from './_agent-lib.mjs';
let mem = { key: '', data: null };

export default async function handler(req, res) {
  const key = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Copenhagen' });
  try {
    if (mem.key !== key) {
      const v = await ask({ search: 6, maxTokens: 2000, prompt:
`Du er en marketingagent i Danmark. I dag er ${today()}.
Søg efter aktuelle danske signaler, der kan påvirke forbrugeres adfærd i dag og de næste 14 dage: vejrudsigt (DMI), handel og forbrug, kalender og helligdage, større sports- og kulturbegivenheder, relevante nyheder.
JSON: {"signals":[{"ty":"Vejr|Handel|Sport|Kultur|Kalender|Nyhed","t":"kort overskrift","d":"én sætning","src":"kilde og dato","url":"https://..."}]}
Krav: 6-8 signaler. Kun det, kilderne faktisk siger. Rigtige URL'er. Ingen politiske vurderinger.` });
      mem = { key, data: { date: key, signals: (v.signals || []).slice(0, 8) } };
    }
    res.setHeader('Cache-Control', 'public, s-maxage=43200, stale-while-revalidate=86400');
    res.status(200).json(mem.data);
  } catch (e) { fail(res, e); }
}

export const config = { maxDuration: 60 };
