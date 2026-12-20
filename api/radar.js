// Kontekst-radaren: dagens kontekster matchet med danske brands.
// Genereres én gang om dagen (cron eller første besøg) og deles af alle besøgende.
import { ask, db, getJSON, setJSON, hasDB, dateKey, today, S, okUrl, isCron, fail, body } from './_agent-lib.js';

// Fast liste med korte kendetegn: kun disse brands kan matches.
// Ret frit – kendetegnene styrer, hvor godt matchene rammer brandets måde at kommunikere på.
export const BRAND_NOTES = {
  'Tuborg': 'Øl. Grøn flaske og grønt logo, Julebryg og J-dag, fest, fællesskab og festivaler, legende tone',
  'Carlsberg': 'Øl. "Probably the best beer in the world", dansk stolthed, fodbold og landshold, selvironi',
  'Faxe Kondi': 'Sodavand. Sport, energi og aktive mennesker, grøn-hvid dåse, ungdommelig',
  'Cocio': 'Kakaomælk. Ikonisk flaske, nostalgi og hygge, københavnsk',
  'Arla': 'Mejeri. Natur, danske landmænd, morgenmad og familie',
  'Lurpak': 'Smør. "Good food deserves Lurpak", madlavning og bagning, filmisk og stolt tone',
  'Anthon Berg': 'Chokolade. Gaver, marcipan og jul, omtanke',
  'Toms': 'Slik og chokolade. Guld Barre, Skildpadde, nostalgi og glæde',
  'Kims': 'Snacks. Hygge, fredagsslik, fodbold og sofa, venner',
  'Lakrids by Bülow': 'Lakrids. Premium gave, design, Bornholm',
  'Mikkeller': 'Øl. Kreativ og nørdet, kunstnerisk design, juleøl',
  'LEGO': 'Legetøj. Kreativitet, leg for alle aldre, at bygge noget sammen, jul og gaver',
  'Pandora': 'Smykker. Gaver, minder, kærlighed og charms',
  'Bang & Olufsen': 'Lyd og tv. Dansk design, premium, musik og kvalitet',
  'Royal Copenhagen': 'Porcelæn. Musselmalet, tradition, julestel og juleplatte',
  'Georg Jensen': 'Design og smykker. Juleuro og julepynt, dansk designarv',
  'Ecco': 'Sko. Komfort, gåture, dansk kvalitet',
  'Hummel': 'Sportstøj. Chevrons, håndbold og landshold, "Change the world through sport"',
  'Rains': 'Regntøj. Minimalistisk, regn og by, design',
  'Netto': 'Discount. Lave priser, hverdagen, humor, den sorte skotte',
  'Rema 1000': 'Discount. Enkelhed og lave priser, "Det enkle er ofte det bedste"',
  'Føtex': 'Supermarked. Mad og varer, julemad, familie',
  'Bilka': 'Hypermarked. Stort udvalg, lave priser, jul og legetøj',
  'Lidl': 'Discount. Kvalitet til lav pris, overraskende humor',
  'Nemlig.com': 'Online dagligvarer. Bekvemmelighed, levering til døren, travle familier',
  'Matas': 'Skønhed og sundhed. Club Matas, rådgivning, gaver og personlig pleje',
  'Normal': 'Discount. Lave priser på mærkevarer, enkel',
  'Søstrene Grene': 'Interiør og hobby. Anna og Clara, hyggelig, kreativ, sæsonpynt',
  'Flying Tiger Copenhagen': 'Gadgets og pynt. Legende, farverig, sjove små ting',
  'JYSK': 'Møbler og sengetøj. Søvn og hjem, gode tilbud',
  'IKEA': 'Møbler. Hjemmet, hverdagsliv, varm humor',
  'Bauhaus': 'Byggemarked. Gør det selv, værktøj, haven',
  'Elgiganten': 'Elektronik. Tilbud, gaming, tv til store sportsbegivenheder',
  'Power': 'Elektronik. Lave priser, tv og gaming',
  'Telenor': 'Mobil. Forbindelse til de nære, familie og tryghed',
  'YouSee': 'Tv og internet. Underholdning, sport og serier',
  'Telia': 'Mobil og internet. Forbindelse, tryghed',
  'Norlys': 'Energi og fibernet. Grøn omstilling, lokalt forankret',
  'Ørsted': 'Grøn energi. Vindmøller og klima',
  'Danske Bank': 'Bank. Økonomi og tryghed i store livsbegivenheder',
  'Lunar': 'Digital bank. Ung, app, smart økonomi',
  'MobilePay': 'Betaling. Hverdagens små betalinger, dele regningen, fællesskab',
  'Tryg': 'Forsikring. Tryghed, forebyggelse, råd i hverdagen',
  'Alka': 'Forsikring. Fællesskab, trygt og jordnært',
  'DSB': 'Tog. Rejser hjem til jul, klimavenlig transport, hverdagspendling',
  'SAS': 'Fly. Skandinavisk, rejser ud',
  'Spies': 'Charterrejser. Sol, ferie, familie, flugten fra det grå',
  'Apollo': 'Charterrejser. Sol og aktiv ferie',
  'Tivoli': 'Forlystelseshave. Jul i Tivoli, magi, oplevelser og nostalgi',
  'Joe & The Juice': 'Juice og kaffe. Energi, ung, by',
  'Sunset Boulevard': 'Fastfood. Burgere, hurtig mad, ung',
  'Lagkagehuset': 'Bageri. Hygge, kage, morgenbrød',
  'Ole & Steen': 'Bageri. Dansk bagetradition, kaffe og kage',
  '7-Eleven': 'Kiosk. På farten, kaffe og snacks døgnet rundt',
  'Circle K': 'Tank og kiosk. Bilisten på farten, kaffe og pølser',
  'Intersport': 'Sport. Udstyr og rådgivning',
  'Fitness World': 'Træning. Billig og tilgængelig træning, nytårsforsætter',
  'SATS': 'Træning. Holdtræning og fællesskab',
  'Synoptik': 'Briller. Syn og stil',
  'Specsavers': 'Briller. "Burde have gået til Specsavers", humor',
  'Wolt': 'Madlevering. Bekvemmelighed, aftener i sofaen',
  'Too Good To Go': 'Madspild. Redde mad, klima, gode tilbud',
};
export const BRANDS = Object.keys(BRAND_NOTES);

const KEY = 'radar2:'; // ny version: genereres på ny
const BLOCK = /(død|dræbt|drab|ulykke|terror|krig|angreb|katastrofe|sygdom|kræft|selvmord|skyderi|voldtægt|begravelse|valg|parti|minister|regering|folketing)/i;

const okBrand = b => BRANDS.find(x => x.toLowerCase() === String(b || '').trim().toLowerCase());
function ctxPrompt() {
  return `Du er researcher for et dansk reklamebureau. I dag er ${today()}.
Søg efter det, der optager danskerne lige nu og de næste 7 dage.
Vælg 6 kontekster med god spredning: højst én om vejret, og helst én fra hver af: vejr, sport, kultur og underholdning, kalender og traditioner, handel og forbrug, trends.
Krav til hver kontekst:
- Den skal have en dansk vinkel, der faktisk holder. Tjek fakta: er Danmark ikke med i en finale, så skriv ikke det, og vælg hellere noget andet.
- Den skal give danskerne en fælles oplevelse eller følelse, som brands kan tale ind i.
- Find gerne vendingen: det overraskende ved situationen, fx grøn jul i stedet for hvid jul.
- Spring ulykker, død, sygdom, krig, kriminalitet og politik over.
JSON på dansk: {"contexts":[{"ty":"Vejr|Sport|Kultur|Kalender|Handel|Trend","t":"kort overskrift","d":"én sætning om hvad der sker","angle":"den følelse eller vending, brands kan bruge","when":"fx i dag, i weekenden, hele ugen","heat":1,"src":"kilde og dato","url":"https://..."}]}
heat 1-5 er hvor meget det fylder. Kun hvad kilderne siger. Rigtige URL'er.`;
}

function matchPrompt(ctxs) {
  return `Du er kreativ direktør i et dansk reklamebureau. Du skal matche dagens kontekster med danske brands, så det føles naturligt og ægte for brandet.
Kontekster:
${ctxs.map((c, i) => `${i + 1}. [${c.ty}] ${c.t}: ${c.d} Vinkel: ${c.angle}`).join('\n')}
Brands og hvordan de plejer at kommunikere:
${BRANDS.map(b => `- ${b}: ${BRAND_NOTES[b]}`).join('\n')}
Fremgangsmåde for hver kontekst:
1. Find de brands, der har mest naturlig ret til at tale om netop denne kontekst, fordi den rammer deres produkt, deres faste platforme eller deres velkendte greb (fx Tuborgs grønne farve og grøn jul).
2. Skriv en kampagnelinje i brandets egen tone, der bruger kontekstens vinkel.
3. Kritisér dig selv: smid match ud, der er søgte, generiske, kunne passe til hvilket som helst brand, eller som siger noget, der ikke er sandt om konteksten.
4. Det samme brand må højst bruges to gange i alt.
JSON på dansk: {"matches":[{"ctx":1,"top":[{"brand":"","score":0,"hook":"hvilket af brandets kendetegn det bygger på, maks 8 ord","why":"hvorfor det passer, maks 15 ord","idea":"kampagnelinje i brandets tone, maks 10 ord"}],"wild":{"brand":"","hook":"","why":"","idea":""}}]}
Giv 2-3 top-match pr. kontekst med score 0-100 (kun over 70) og ét skævt, men stadig meningsfuldt match. Brug kun brandnavnene præcis som skrevet.`;
}

function cleanCtx(v) {
  return ((v && v.contexts) || []).map(c => ({
    ty: S(c.ty, 20), t: S(c.t, 120), d: S(c.d, 260), angle: S(c.angle, 160), when: S(c.when, 40), heat: Math.max(1, Math.min(5, Math.round(+c.heat || 3))),
    src: S(c.src, 120), url: okUrl(c.url) ? c.url : '',
  })).filter(c => c.t && !BLOCK.test(c.t + ' ' + c.d)).slice(0, 7);
}
function merge(ctxs, v) {
  const m = x => { const b = okBrand(x && x.brand); return b ? { brand: b, score: Math.max(0, Math.min(100, +x.score || 0)), hook: S(x.hook, 80), why: S(x.why, 160), idea: S(x.idea, 120) } : null; };
  const by = {}; ((v && v.matches) || []).forEach(x => { by[Math.round(+x.ctx) - 1] = x; });
  return ctxs.map((c, i) => {
    const x = by[i] || {};
    return { ...c, matches: (x.top || []).map(m).filter(Boolean).filter(y => y.score >= 60).sort((a, b) => b.score - a.score).slice(0, 3), wild: m(x.wild) };
  }).filter(c => c.matches.length);
}

async function generate(key) {
  const ctxs = cleanCtx(await ask({ search: 5, maxTokens: 3000, prompt: ctxPrompt() }));
  if (!ctxs.length) throw new Error('Ingen kontekster fundet');
  const contexts = merge(ctxs, await ask({ maxTokens: 6000, prompt: matchPrompt(ctxs) }));
  if (!contexts.length) throw new Error('Ingen gode match fundet');
  const data = { date: key, created: new Date().toISOString(), contexts };
  await setJSON(KEY + key, data, 60 * 60 * 24 * 30);
  return data;
}

async function getDay(key, allowGenerate) {
  let data = await getJSON(KEY + key);
  if (data || !allowGenerate) return data;
  // kun én generering ad gangen
  const lock = await db('SET', 'radar2:lock:' + key, '1', 'NX', 'EX', 300);
  if (lock !== 'OK') return null;
  try { data = await generate(key); } finally { await db('DEL', 'radar2:lock:' + key).catch(() => {}); }
  return data;
}

export default async function handler(req, res) {
  if (!hasDB()) return fail(res, 'Lager mangler', 500);
  const key = dateKey();
  try {
    if (req.method === 'POST') {
      const x = body(req); const d = S(x.date, 10), ci = Math.round(+x.ci), bi = String(x.bi || '').slice(0, 2), v = x.v === 'down' ? 'down' : 'up';
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !(ci >= 0 && ci < 8) || !/^(0|1|2|w)$/.test(bi)) return fail(res, 'Ugyldig stemme', 400);
      const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'ukendt';
      const once = await db('SET', `radar2:v:${d}:${ci}:${bi}:${ip}`, v, 'NX', 'EX', 60 * 60 * 48);
      if (once !== 'OK') return fail(res, 'Du har allerede stemt på dette match', 429);
      await db('HINCRBY', 'radar2:votes:' + d, `${ci}:${bi}:${v}`, 1);
      await db('EXPIRE', 'radar2:votes:' + d, 60 * 60 * 24 * 30);
      const all = await db('HGETALL', 'radar2:votes:' + d);
      return res.status(200).json({ ok: true, votes: toObj(all) });
    }
    if (isCron(req)) { const data = await getDay(key, true); return res.status(200).json({ ok: !!data, contexts: data ? data.contexts.length : 0 }); }
    const want = /^\d{4}-\d{2}-\d{2}$/.test(String(req.query && req.query.d || '')) ? req.query.d : key;
    let data = await getDay(want, want === key);
    if (!data && want === key) {
      // en anden besøgende genererer lige nu, eller generering fejlede: vis gårsdagens imens
      const y = new Date(Date.now() - 864e5); const yk = dateKey(y);
      const prev = await getJSON(KEY + yk);
      return res.status(202).json({ pending: true, fallback: prev });
    }
    if (!data) return fail(res, 'Ingen radar for den dag', 404);
    const votes = toObj(await db('HGETALL', 'radar2:votes:' + data.date));
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=600');
    res.status(200).json({ ...data, votes });
  } catch (e) { fail(res, e); }
}
function toObj(a) { const o = {}; if (Array.isArray(a)) for (let i = 0; i < a.length; i += 2) o[a[i]] = +a[i + 1]; else if (a && typeof a === 'object') Object.assign(o, a); return o; }
export const config = { maxDuration: 300 };
