// Kontekst-radaren: dagens kontekster matchet med danske brands.
// Genereres én gang om dagen (cron eller første besøg) og deles af alle besøgende.
import { ask as askOnce, db, getJSON, setJSON, hasDB, dateKey, today, S, okUrl, isCron, fail, body } from './_agent-lib.js';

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

// prøv igen én gang, hvis svaret er tomt eller ikke kan læses
async function ask(o) { try { return await askOnce(o); } catch (e) { if (/Claude API: (4\d\d)/.test(e.message) && !/429|408/.test(e.message)) throw e; return await askOnce(o); } }
const KEY = 'radar3:'; // ny version: genereres på ny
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
JSON på dansk: {"contexts":[{"ty":"Vejr|Sport|Kultur|Kalender|Handel|Trend","t":"kort overskrift","d":"én sætning om hvad der sker, maks 25 ord","angle":"den følelse eller vending, brands kan bruge, maks 18 ord","when":"fx i dag, i weekenden, hele ugen","heat":1,"src":"kilde og dato","url":"https://..."}]}
heat 1-5 er hvor meget det fylder. Kun hvad kilderne siger. Rigtige URL'er.`;
}

function matchPrompt(ctxs) {
  return `Du er strategisk planner i et dansk reklamebureau. Match dagens kontekster med de danske brands, der har mest naturlig ret til at tale om dem.
Kontekster:
${ctxs.map((c, i) => `${i + 1}. [${c.ty}] ${c.t}: ${c.d} Vinkel: ${c.angle}`).join('\n')}
Brands og deres kendetegn:
${BRANDS.map(b => `- ${b}: ${BRAND_NOTES[b]}`).join('\n')}
Regler:
- Et match skal bygge på noget konkret, brandet er kendt for: produktet, en fast platform eller et velkendt greb (fx Tuborgs grønne farve og grøn jul).
- Smid søgte og generiske match ud, og alt der kunne passe til hvilket som helst brand.
- Det samme brand må højst bruges to gange i alt.
JSON på dansk: {"matches":[{"ctx":1,"top":[{"brand":"","score":0,"hook":"hvilket kendetegn det bygger på, maks 8 ord","why":"hvorfor det passer, maks 15 ord"}],"wild":{"brand":"","hook":"","why":""}}]}
2-3 top-match pr. kontekst med score 0-100 (kun over 70) og ét skævt, men meningsfuldt match. Brug kun brandnavnene præcis som skrevet. Skriv ingen kampagnelinjer endnu.`;
}

// Brandets stemme: undersøges én gang og gemmes i 30 dage.
function voicePrompt(brands) {
  return `Du er brandstrateg. Undersøg, hvordan disse danske brands kommunikerer i deres reklamer i Danmark: ${brands.join(', ')}.
Søg efter deres slogans, faste afslutninger og nyere kampagner. Brug kun det, du faktisk finder eller er helt sikker på.
JSON på dansk: {"voices":[{"brand":"","tone":"tonen i 3-6 ord","style":"hvordan deres reklamesætninger typisk er bygget, maks 20 ord","payoff":"fast slogan eller afslutning de bruger, eller tom","examples":["1-3 rigtige linjer fra deres kommunikation"],"avoid":"hvad de aldrig ville sige, maks 12 ord"}]}`;
}
async function getVoices(brands) {
  const out = {}, missing = [];
  for (const b of brands) { const v = await getJSON('radar2:voice:' + b).catch(() => null); if (v) out[b] = v; else missing.push(b); }
  const chunks = []; for (let i = 0; i < missing.length; i += 6) chunks.push(missing.slice(i, i + 6));
  const res = await Promise.all(chunks.map(c => ask({ search: Math.min(6, c.length + 1), maxTokens: 6000, prompt: voicePrompt(c) }).catch(() => ({ voices: [] }))));
  for (const r of res) for (const v of (r.voices || [])) {
    const b = okBrand(v.brand); if (!b) continue;
    const clean = { tone: S(v.tone, 80), style: S(v.style, 200), payoff: S(v.payoff, 80), examples: (v.examples || []).slice(0, 3).map(x => S(x, 120)), avoid: S(v.avoid, 120) };
    out[b] = clean; await setJSON('radar2:voice:' + b, clean, 60 * 60 * 24 * 30).catch(() => {});
  }
  return out;
}

function writePrompt(contexts, voices) {
  const items = [];
  contexts.forEach((c, ci) => { c.matches.concat(c.wild ? [c.wild] : []).forEach((m, k) => items.push({ ci, k: k < c.matches.length ? String(k) : 'w', c, m })); });
  return `Du er senior tekstforfatter og har skrevet for alle disse brands. Skriv én kampagnelinje pr. match, så den lyder præcis som brandet selv.
${items.map((x, i) => { const v = voices[x.m.brand] || {}; return `${i + 1}. ${x.m.brand} × ${x.c.t} (vinkel: ${x.c.angle}). Greb: ${x.m.hook}.
   Stemme: ${v.tone || BRAND_NOTES[x.m.brand]}. Stil: ${v.style || ''}. Fast afslutning: ${v.payoff || 'ingen'}. Eksempler: ${(v.examples || []).join(' / ')}. Undgår: ${v.avoid || ''}`; }).join('\n')}
Regler:
- Linjen skal følge brandets egen stil og sætningsbygning. Bruger brandet en fast afslutning eller et velkendt sloganformat, så brug det.
- Den skal være kort, forståelig og gerne sjov på brandets måde. Brug kontekstens vending.
- Undgå klichéer som "Nu skal der bare …", "Klar til …?", "Gør dig klar" og generiske udråb.
- Vurdér hver linje: ville brandets egen marketingchef genkende den som deres? Giv 0-10.
JSON: {"lines":[{"n":1,"idea":"linjen, maks 12 ord","check":0}]}`;
}
async function writeLines(contexts, voices) {
  const map = [];
  contexts.forEach((c, ci) => { c.matches.forEach((m, k) => map.push(m)); if (c.wild) map.push(c.wild); });
  const v = await ask({ maxTokens: 4000, prompt: writePrompt(contexts, voices) });
  (v.lines || []).forEach(l => { const m = map[Math.round(+l.n) - 1]; if (m) { m.idea = S(l.idea, 140); m.check = Math.max(0, Math.min(10, +l.check || 0)); } });
  contexts.forEach(c => {
    c.matches.forEach(m => { const vo = voices[m.brand]; if (vo) m.tone = vo.tone; });
    if (c.wild && voices[c.wild.brand]) c.wild.tone = voices[c.wild.brand].tone;
    c.matches = c.matches.filter(m => m.idea && m.check >= 7);
    if (c.wild && !(c.wild.idea && c.wild.check >= 6)) c.wild = null;
  });
  return contexts.filter(c => c.matches.length);
}

function cleanCtx(v) {
  return ((v && v.contexts) || []).map(c => ({
    ty: S(c.ty, 20), t: S(c.t, 120), d: S(c.d, 320), angle: S(c.angle, 260), when: S(c.when, 40), heat: Math.max(1, Math.min(5, Math.round(+c.heat || 3))),
    src: S(c.src, 120), url: okUrl(c.url) ? c.url : '',
  })).filter(c => c.t && !BLOCK.test(c.t + ' ' + c.d)).slice(0, 7);
}
function merge(ctxs, v) {
  const m = x => { const b = okBrand(x && x.brand); return b ? { brand: b, score: Math.max(0, Math.min(100, +x.score || 0)), hook: S(x.hook, 80), why: S(x.why, 160), idea: '' } : null; };
  const by = {}; ((v && v.matches) || []).forEach(x => { by[Math.round(+x.ctx) - 1] = x; });
  return ctxs.map((c, i) => {
    const x = by[i] || {};
    return { ...c, matches: (x.top || []).map(m).filter(Boolean).filter(y => y.score >= 60).sort((a, b) => b.score - a.score).slice(0, 3), wild: m(x.wild) };
  }).filter(c => c.matches.length);
}

const SLOTS = { 1: 'Morgen', 2: 'Middag', 3: 'Aften' };
function nowSlot() {
  const h = +new Date().toLocaleString('en-GB', { hour: '2-digit', hour12: false, timeZone: 'Europe/Copenhagen' });
  return h < 12 ? 1 : h < 17 ? 2 : 3;
}
const curId = () => dateKey() + '-' + nowSlot();
const stageKey = id => 'radar3:stage:' + id;
async function stage(id, n) { await db('SET', stageKey(id), JSON.stringify({ n, at: Date.now() }), 'EX', 600).catch(() => {}); }

async function generate(id) {
  const started = Date.now();
  await stage(id, 1);
  const ctxs = cleanCtx(await ask({ search: 5, maxTokens: 8000, prompt: ctxPrompt() }));
  if (!ctxs.length) throw new Error('Ingen kontekster fundet');
  await stage(id, 2);
  let contexts = merge(ctxs, await ask({ maxTokens: 4000, prompt: matchPrompt(ctxs) }));
  const brands = [...new Set(contexts.flatMap(c => c.matches.concat(c.wild ? [c.wild] : []).map(m => m.brand)))];
  await stage(id, 3);
  const voices = await getVoices(brands);
  await stage(id, 4);
  contexts = await writeLines(contexts, voices);
  if (!contexts.length) throw new Error('Ingen gode match fundet');
  const [date, slot] = [id.slice(0, 10), +id.slice(11)];
  const data = { id, date, slot, slotName: SLOTS[slot], created: new Date().toISOString(), secs: Math.round((Date.now() - started) / 1000), contexts };
  await setJSON(KEY + id, data, 60 * 60 * 24 * 30);
  await db('LREM', 'radar3:ids', 0, id); await db('LPUSH', 'radar3:ids', id); await db('LTRIM', 'radar3:ids', 0, 89);
  await db('SET', 'radar3:lastsecs', String(data.secs)).catch(() => {});
  return data;
}

async function start(id) {
  const have = await getJSON(KEY + id); if (have) return { status: 'exists', data: have };
  if (await db('GET', 'radar3:err:' + id)) return { status: 'failed' };
  const lock = await db('SET', 'radar3:lock:' + id, '1', 'NX', 'EX', 300);
  if (lock !== 'OK') return { status: 'running' };
  try { return { status: 'done', data: await generate(id) }; }
  catch (e) { const st = await db('GET', stageKey(id)).catch(() => null); const n = st ? JSON.parse(st).n : 0; await db('SET', 'radar3:err:' + id, ('Trin ' + n + ': ' + String(e.message || e)).slice(0, 300), 'EX', 600); return { status: 'failed' }; }
  finally { await db('DEL', 'radar3:lock:' + id).catch(() => {}); await db('DEL', stageKey(id)).catch(() => {}); }
}

async function current() {
  const id = curId();
  const [exists, running, st, failed, secs] = await Promise.all([db('EXISTS', KEY + id), db('GET', 'radar3:lock:' + id), db('GET', stageKey(id)), db('GET', 'radar3:err:' + id), db('GET', 'radar3:lastsecs')]);
  return { id, slot: nowSlot(), slotName: SLOTS[nowSlot()], exists: !!+exists, running: !!running, stage: st ? JSON.parse(st) : null, failed: !!failed, reason: failed || '', estimate: +secs || 150 };
}

export default async function handler(req, res) {
  if (!hasDB()) return fail(res, 'Lager mangler', 500);
  try {
    if (isCron(req)) { const r = await start(curId()); return res.status(200).json({ status: r.status }); }
    if (req.method === 'POST') {
      const x = body(req);
      if (x.action === 'start') {
        const r = await start(curId());
        if (r.status === 'done' || r.status === 'exists') return res.status(200).json({ ...r.data, votes: {} });
        return res.status(202).json({ status: r.status, current: await current() });
      }
      const id = S(x.id, 12), ci = Math.round(+x.ci), bi = String(x.bi || '').slice(0, 2), v = x.v === 'down' ? 'down' : 'up';
      if (!/^\d{4}-\d{2}-\d{2}-[123]$/.test(id) || !(ci >= 0 && ci < 8) || !/^(0|1|2|w)$/.test(bi)) return fail(res, 'Ugyldig stemme', 400);
      const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'ukendt';
      const once = await db('SET', `radar3:v:${id}:${ci}:${bi}:${ip}`, v, 'NX', 'EX', 60 * 60 * 48);
      if (once !== 'OK') return fail(res, 'Du har allerede stemt på dette match', 429);
      await db('HINCRBY', 'radar3:votes:' + id, `${ci}:${bi}:${v}`, 1);
      await db('EXPIRE', 'radar3:votes:' + id, 60 * 60 * 24 * 30);
      return res.status(200).json({ ok: true, votes: toObj(await db('HGETALL', 'radar3:votes:' + id)) });
    }
    const q = req.query || {};
    if (q.status) return res.status(200).json(await current());
    const ids = (await db('LRANGE', 'radar3:ids', 0, 89)) || [];
    const want = /^\d{4}-\d{2}-\d{2}-[123]$/.test(String(q.id || '')) ? q.id : ids[0];
    const data = want ? await getJSON(KEY + want) : null;
    const votes = data ? toObj(await db('HGETALL', 'radar3:votes:' + data.id)) : {};
    res.status(200).json({ edition: data ? { ...data, votes } : null, ids, current: await current() });
  } catch (e) { fail(res, e); }
}
function toObj(a) { const o = {}; if (Array.isArray(a)) for (let i = 0; i < a.length; i += 2) o[a[i]] = +a[i + 1]; else if (a && typeof a === 'object') Object.assign(o, a); return o; }
export const config = { maxDuration: 300 };
