// Fælles kode for Kontekst-agenten. Nøgler ligger kun på serveren (miljøvariabler).
const API = 'https://api.anthropic.com/v1/messages';
export const MODEL_SMART = process.env.MODEL_SMART || 'claude-sonnet-5-5';
export const MODEL_FAST = process.env.MODEL_FAST || 'claude-haiku-5-5';
const KEY = () => process.env.ANTHROPIC_API_KEY || process.env.CLAUDE_API_KEY;

// ---------- grænser for den offentlige side ----------
const DAILY_PER_IP = +(process.env.AGENT_DAILY_PER_IP || 3);
const DAILY_TOTAL = +(process.env.AGENT_DAILY_TOTAL || 100);
const hits = new Map(); let day = '', total = 0;
export function limit(req, bucket = 'run') {
  const d = dateKey();
  if (d !== day) { day = d; total = 0; hits.clear(); }
  const ip = bucket + ':' + ((req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'ukendt');
  const n = (hits.get(ip) || 0) + 1;
  if (bucket !== 'run') { if (n > DAILY_PER_IP) return 'Dagens grænse er nået. Prøv igen i morgen.'; hits.set(ip, n); return null; }
  if (n > DAILY_PER_IP) return 'Du har brugt dagens ' + DAILY_PER_IP + ' kørsler. Prøv igen i morgen, eller se eksemplet.';
  if (total + 1 > DAILY_TOTAL) return 'Agenten har kørt det maksimale antal gange i dag. Prøv igen i morgen.';
  hits.set(ip, n); total++;
  return null;
}

// ---------- små hjælpere ----------
export const S = (x, n = 300) => String(x == null ? '' : x).slice(0, n);
export const okUrl = u => /^https:\/\/[^\s"'<>]+$/.test(String(u || ''));
export function cleanDomain(x) {
  const d = String(x || '').trim().replace(/^https?:\/\//i, '').replace(/^www\./i, '').split(/[\/?#\s]/)[0].toLowerCase();
  return /^[a-z0-9æøå.-]{1,80}\.[a-z]{2,}$/i.test(d) ? d : null;
}
export function dateKey(d = new Date()) { return d.toLocaleDateString('sv-SE', { timeZone: 'Europe/Copenhagen' }); }
export function today() {
  return new Date().toLocaleDateString('da-DK', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Copenhagen' });
}
export function fail(res, e, status = 500) {
  res.status(status).json({ error: S((e && e.message) || e, 240), code: status });
}
export function body(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  try { return JSON.parse(req.body || '{}'); } catch (e) { return {}; }
}

// ---------- Claude ----------
export async function ask({ prompt, search = 0, model = MODEL_SMART, maxTokens = 2500 }) {
  if (!KEY()) throw new Error('API-nøglen mangler i Vercel (ANTHROPIC_API_KEY)');
  const messages = [{ role: 'user', content: prompt + '\nSvar udelukkende med ét gyldigt JSON-objekt. Ingen tekst før eller efter, ingen markdown. Brug aldrig dobbelte anførselstegn inde i tekstværdier.' }];
  const tools = search ? [{ type: 'web_search_20250305', name: 'web_search', max_uses: search, user_location: { type: 'approximate', country: 'DK', timezone: 'Europe/Copenhagen' } }] : undefined;
  let text = '', stop = '';
  // Med websøgning kan svaret blive sat på pause (pause_turn). Så sender vi det tilbage og lader Claude fortsætte.
  for (let round = 0; round < 4; round++) {
    const r = await fetch(API, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': KEY(), 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model, max_tokens: maxTokens, messages, ...(tools ? { tools } : {}) }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error('Claude API: ' + r.status + ' ' + ((j.error && j.error.message) || ''));
    text += (j.content || []).filter(x => x.type === 'text').map(x => x.text).join('');
    stop = j.stop_reason;
    if (stop !== 'pause_turn') break;
    messages.push({ role: 'assistant', content: j.content });
  }
  try { return parseLoose(text); }
  catch (e) { throw new Error(e.message + ' (stop: ' + stop + ', tekst: ' + text.length + ' tegn)'); }
}

// Læser JSON, også hvis svaret er afkortet eller har tekst omkring.
export function parseLoose(text) {
  const a = text.indexOf('{');
  if (a < 0) throw new Error('svaret indeholdt ikke data');
  const t = text.slice(a);
  try { return JSON.parse(t.slice(0, t.lastIndexOf('}') + 1)); } catch (e) {}
  for (let cut = t.lastIndexOf('}'); cut > 0; cut = t.lastIndexOf('}', cut - 1)) {
    const head = t.slice(0, cut + 1); const stack = []; let inStr = false, esc = false;
    for (const ch of head) {
      if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue; }
      if (ch === '"') inStr = true;
      else if (ch === '{' || ch === '[') stack.push(ch === '{' ? '}' : ']');
      else if (ch === '}' || ch === ']') stack.pop();
    }
    if (inStr) continue;
    try { return JSON.parse(head + stack.reverse().join('')); } catch (e) {}
  }
  throw new Error('svaret kunne ikke læses');
}

// ---------- lager (Upstash Redis via REST, ingen pakker) ----------
const RURL = () => process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const RTOK = () => process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
export const hasDB = () => !!(RURL() && RTOK());
export async function db(...cmd) {
  if (!hasDB()) throw new Error('Lager mangler: forbind Upstash Redis under Storage i Vercel');
  const r = await fetch(RURL(), { method: 'POST', headers: { authorization: 'Bearer ' + RTOK(), 'content-type': 'application/json' }, body: JSON.stringify(cmd) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error('Lager: ' + (j.error || r.status));
  return j.result;
}
export const getJSON = async k => { const v = await db('GET', k); return v ? JSON.parse(v) : null; };
export const setJSON = (k, v, ttl) => ttl ? db('SET', k, JSON.stringify(v), 'EX', ttl) : db('SET', k, JSON.stringify(v));

// ---------- adgang ----------
export function isAdmin(req) {
  const k = process.env.AGENT_ADMIN_KEY;
  const got = req.headers['x-admin-key'] || '';
  return !!k && got.length === k.length && got === k;
}
export function isCron(req) {
  const s = process.env.CRON_SECRET;
  return !!s && (req.headers.authorization || '') === 'Bearer ' + s;
}
export function newToken() {
  const a = new Uint8Array(24); crypto.getRandomValues(a);
  return Buffer.from(a).toString('base64url');
}

// ---------- læs brandets forside ----------
const UA = 'Kontekst365-agent (+https://kontekst365.vercel.app/bot.html)';
const strip = s => String(s || '').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
function meta(html, re) { const m = html.match(re); return m ? strip(m[1]) : ''; }
function absUrl(u, base) { try { const x = new URL(u, base); return x.protocol === 'https:' ? x.href : ''; } catch (e) { return ''; } }
function lum(hex) { const n = parseInt(hex.slice(1), 16); const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; }
function sat(hex) { const n = parseInt(hex.slice(1), 16); const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); return mx ? (mx - mn) / mx : 0; }

function robotsBlocksAll(txt) {
  let agents = [], inRules = false, block = false;
  for (const raw of String(txt || '').split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim(); if (!line) continue;
    const [k, ...r] = line.split(':'); const key = k.trim().toLowerCase(), val = r.join(':').trim();
    if (key === 'user-agent') { if (inRules) { agents = []; inRules = false; } agents.push(val.toLowerCase()); continue; }
    inRules = true;
    if (!agents.includes('*') && !agents.some(a => a.includes('kontekst365'))) continue;
    if (key === 'disallow' && val === '/') block = true;
    if (key === 'allow' && val === '/') block = false;
  }
  return block;
}
export async function readSite(dom) {
  const out = { ok: false, title: '', description: '', headings: [], image: '', logo: '', colors: [], blocked: false };
  try {
    const rb = await fetch('https://' + dom + '/robots.txt', { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(4000) }).then(r => r.ok ? r.text() : '').catch(() => '');
    if (robotsBlocksAll(rb)) { out.blocked = true; return out; }
    const r = await fetch('https://' + dom, { headers: { 'user-agent': UA, accept: 'text/html' }, redirect: 'follow', signal: AbortSignal.timeout(8000) });
    if (!r.ok) return out;
    const html = (await r.text()).slice(0, 400000);
    const base = r.url || 'https://' + dom;
    out.ok = true;
    out.title = S(meta(html, /<title[^>]*>([\s\S]*?)<\/title>/i), 140);
    out.description = S(meta(html, /<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)/i) || meta(html, /<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']*)/i), 300);
    out.image = absUrl(meta(html, /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']*)/i), base);
    const hs = []; const re = /<h([12])[^>]*>([\s\S]*?)<\/h\1>/gi; let m;
    while ((m = re.exec(html)) && hs.length < 8) { const t = strip(m[2]); if (t.length > 3 && t.length < 160 && !hs.includes(t)) hs.push(t); }
    out.headings = hs;
    const lg = html.match(/<img[^>]+(?:class|alt|src|id)=["'][^"']*logo[^"']*["'][^>]*>/i);
    if (lg) { const src = lg[0].match(/src=["']([^"']+)/i); if (src) out.logo = absUrl(src[1], base); }
    if (!out.logo) { const ic = html.match(/<link[^>]+rel=["'][^"']*(?:apple-touch-icon|icon)[^"']*["'][^>]+href=["']([^"']+)/i); if (ic) out.logo = absUrl(ic[1], base); }
    // farver: theme-color + hyppigste farvestærke hex-koder i siden
    const cnt = {};
    const add = (h, w) => { h = h.toLowerCase(); if (h.length === 4) h = '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3]; if (!/^#[0-9a-f]{6}$/.test(h)) return; cnt[h] = (cnt[h] || 0) + w; };
    const tc = html.match(/<meta[^>]+name=["']theme-color["'][^>]+content=["'](#[0-9a-fA-F]{3,6})/i); if (tc) add(tc[1], 50);
    (html.match(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g) || []).slice(0, 4000).forEach(h => add(h, 1));
    out.colors = Object.entries(cnt).filter(([h]) => sat(h) > .25 && lum(h) > .02 && lum(h) < .8).sort((a, b) => b[1] - a[1]).map(x => x[0]).slice(0, 4);
  } catch (e) {}
  return out;
}

// ---------- prompts ----------
export function brandPrompt(dom, site) {
  const s = site && site.ok ? `Fra forsiden: titel: ${site.title}. Beskrivelse: ${site.description}. Overskrifter: ${site.headings.join(' | ')}.` : '';
  return `Du er brandstrateg. Søg efter virksomheden bag domænet ${dom}. ${s}
JSON på dansk: {"brand":"navn","what":"én sætning om hvad de sælger og til hvem","products":["3-5 produktkategorier"],"segments":["3-4 kundesegmenter"],"tone":"tone i få ord","promise":"brandløftet i én sætning, som det fremgår af deres egen kommunikation","pillars":["3 brandsøjler, 1-3 ord hver"],"dos":["3 ting brandet gør i sin kommunikation"],"donts":["3 ting brandet undgår"],"url":"https://..."}
Byg på deres egen kommunikation. Skriv tydeligt i "promise", hvis det er din fortolkning. Opfind intet om økonomi.`;
}

export function signalsPrompt() {
  return `Du er en marketingagent i Danmark. I dag er ${today()}.
Søg efter aktuelle danske signaler, der kan påvirke forbrugeres adfærd i dag og de næste 14 dage: vejrudsigt (DMI), handel og forbrug, kalender og helligdage, større sports- og kulturbegivenheder, relevante nyheder.
JSON: {"signals":[{"ty":"Vejr|Handel|Sport|Kultur|Kalender|Nyhed","t":"kort overskrift","d":"én sætning","src":"kilde og dato","url":"https://..."}]}
Krav: 6-8 signaler. Kun det, kilderne faktisk siger. Rigtige URL'er. Ingen politiske vurderinger.`;
}

function brandBlock(b) {
  const p = b.profile || {};
  return `Brand: ${S(b.name || p.brand, 80)} (${b.domain}).
Profil: ${S(p.what)} Produkter: ${(p.products || []).map(x => S(x, 60)).join(', ')}. Segmenter: ${(p.segments || []).map(x => S(x, 60)).join(', ')}.
Brandløfte: ${S(p.promise)}. Brandsøjler: ${(p.pillars || []).map(x => S(x, 40)).join(', ')}. Tone: ${S(p.tone, 80)}.
Gør: ${(p.dos || []).map(x => S(x, 80)).join('; ')}. Undgår: ${(p.donts || []).map(x => S(x, 80)).join('; ')}.`;
}
function sigBlock(signals) {
  return (signals || []).slice(0, 8).map((s, i) => `${i + 1}. [${S(s.ty, 20)}] ${S(s.t, 120)}: ${S(s.d)} (${S(s.src, 80)})`).join('\n');
}

function sourceBlock(existing, site) {
  const ex = (existing || []).filter(a => a && (a.hl || a.bd)).slice(0, 3);
  if (ex.length) return 'Brandets nuværende annoncer (brug som "before"):\n' + ex.map((a, i) => `${i + 1}. [${S(a.ch, 30) || 'ukendt kanal'}] ${S(a.hl, 120)} – ${S(a.bd, 300)} (${S(a.cta, 40)})`).join('\n');
  const msgs = [site && site.title, site && site.description, ...((site && site.headings) || [])].filter(Boolean).slice(0, 5);
  return 'Brandet har ikke indsat annoncer. Brug budskaberne fra deres forside som "before":\n' + (msgs.length ? msgs.map((t, i) => `${i + 1}. ${S(t, 160)}`).join('\n') : '(ingen fundet – skriv et typisk generisk budskab for brandet og sæt source til "typisk")');
}
export function planPrompt(b, signals, learn, existing) {
  const p = b.profile || {};
  return `Du er en marketingagent. I dag er ${today()}.
${brandBlock(b)}
Dagens signaler (brug kun disse):
${sigBlock(signals)}
${sourceBlock(existing || b.existing, p.site)}
${learn ? 'Brandets tidligere beslutninger (respektér dem): ' + S(learn, 900) : ''}
JSON på dansk:
{"today":"én sætning til en travl marketingchef: hvad sker der i dag, og hvad foreslår du",
"brandnote":"to sætninger om hvordan planen styrker brandløftet",
"decisions":[{"m":"kundeøjeblik","s":"signal","seg":"segment og kundedata","sc":0,"lv":"B|C|D","ev":"evidens i ord","go":true,"why":"kun ved afvist"}],
"moments":[{"t":"titel","sig":1,"why":"én sætning: hvorfor dette virker bedre i dag","pillar":"brandsøjle","fit":"hvordan det taler ind i brandløftet","fitScore":0,"seg":"hvem det rammer",
"before":{"source":"annonce|website|typisk","ch":"kanal","hl":"","bd":"","cta":""},"gain":["2-3 korte forbedringer, fx bruger dagens vejr"],
"scores":{"before":{"kontekst":0,"brand":0,"klarhed":0},"after":{"kontekst":0,"brand":0,"klarhed":0}},
"ads":[{"ch":"kanal","fmt":"feed|search|display|email|story","hl":"overskrift","bd":"brødtekst","cta":"call to action"}],"guard":["regel der er overholdt"]}]}
Krav: 4-5 decisions med score 0-100, heraf mindst 1 afvist. Præcis 3 moments sorteret efter værdi. sig er nummeret på signalet. before er det nuværende budskab, der passer bedst til øjeblikket, gengivet præcist. ads: 4 ads i forskellige formater; den første er dit bedste bud og skal kunne stå direkte over for before. Scorer 0-10 er din vurdering. Opfind ingen tal om brandets økonomi, lager, priser eller kunder. Ingen falsk knaphed. Ingen påstande, der ikke står i signalerne.
Skriv kort: today maks 25 ord, m maks 8 ord, s og seg maks 15 ord, ev maks 20 ord, why og fit maks 22 ord, hl maks 8 ord, bd maks 20 ord. Skriv today, brandnote og decisions først.`;
}

export function comparePrompt(b, signals, existing, site) {
  const ex = (existing || []).filter(a => a && (a.hl || a.bd)).slice(0, 3);
  const src = ex.length
    ? 'Brandets nuværende annoncer:\n' + ex.map((a, i) => `${i + 1}. [${S(a.ch, 30) || 'ukendt kanal'}] ${S(a.hl, 120)} – ${S(a.bd, 300)} (${S(a.cta, 40)})`).join('\n')
    : 'Brandet har ikke indsat annoncer. Brug budskaberne fra forsiden som udgangspunkt:\n' + [site && site.title, ...((site && site.headings) || [])].filter(Boolean).slice(0, 4).map((t, i) => `${i + 1}. ${S(t, 160)}`).join('\n');
  return `Du er en marketingagent. I dag er ${today()}.
${brandBlock(b)}
Dagens signaler:
${sigBlock(signals)}
${src}
Sammenlign hvert budskab (højst 3) med en optimeret udgave til i dag.
JSON på dansk: {"items":[{"source":"${ex.length ? 'annonce' : 'website'}","ch":"kanal","fmt":"feed|search|display|email|story","orig":{"hl":"","bd":"","cta":""},"gaps":["2-3 korte mangler, fx mangler tidspunkt"],"before":{"kontekst":0,"brand":0,"klarhed":0},"better":{"hl":"","bd":"","cta":""},"after":{"kontekst":0,"brand":0,"klarhed":0},"why":"hvad er ændret og hvilket signal bruges"}]}
Scorer 0-10 er din vurdering, ikke en måling. Gengiv orig præcis som givet. Behold brandets tone. Ingen opfundne tal eller tilbud. Skriv kort: hl maks 8 ord, bd maks 20 ord, why maks 25 ord.`;
}

// ---------- rens svar ----------
const FMT = ['feed', 'search', 'display', 'email', 'story'];
export function cleanAd(a) { a = a || {}; return { ch: S(a.ch, 40), fmt: FMT.includes(a.fmt) ? a.fmt : '', hl: S(a.hl, 120), bd: S(a.bd, 300), cta: S(a.cta, 40) }; }
const n10 = x => Math.max(0, Math.min(10, Math.round(+x || 0)));
export function cleanPlan(v, signals) {
  v = v || {};
  const sc = o => ({ kontekst: n10(o && o.kontekst), brand: n10(o && o.brand), klarhed: n10(o && o.klarhed) });
  return {
    today: S(v.today, 260), brandnote: S(v.brandnote, 400),
    decisions: (v.decisions || []).slice(0, 6).map(d => ({ m: S(d.m, 120), s: S(d.s, 200), seg: S(d.seg, 200), sc: Math.max(0, Math.min(100, +d.sc || 0)), lv: ['B', 'C', 'D'].includes(d.lv) ? d.lv : 'D', ev: S(d.ev, 240), go: !!d.go, why: S(d.why, 300) })),
    moments: (v.moments || []).slice(0, 3).map(m => {
      const bf = m.before || {};
      const si = Math.round(+m.sig || 0) - 1;
      return {
        t: S(m.t, 120), why: S(m.why, 300), pillar: S(m.pillar, 60), fit: S(m.fit, 300), fitScore: n10(m.fitScore), seg: S(m.seg, 160),
        signal: signals && signals[si] ? signals[si] : null,
        before: { source: ['annonce', 'website', 'typisk'].includes(bf.source) ? bf.source : 'website', ...cleanAd(bf) },
        gain: (m.gain || []).slice(0, 3).map(x => S(x, 80)),
        scores: { before: sc(m.scores && m.scores.before), after: sc(m.scores && m.scores.after) },
        ads: (m.ads || []).slice(0, 4).map(cleanAd), guard: (m.guard || []).slice(0, 4).map(x => S(x, 140)),
      };
    }),
  };
}
export function cleanCompare(v) {
  const sc = o => ({ kontekst: n10(o && o.kontekst), brand: n10(o && o.brand), klarhed: n10(o && o.klarhed) });
  return { items: ((v && v.items) || []).slice(0, 3).map(i => ({ source: i.source === 'annonce' ? 'annonce' : 'website', ch: S(i.ch, 40), fmt: FMT.includes(i.fmt) ? i.fmt : '', orig: cleanAd(i.orig), gaps: (i.gaps || []).slice(0, 3).map(x => S(x, 80)), before: sc(i.before), better: cleanAd(i.better), after: sc(i.after), why: S(i.why, 300) })) };
}
export function cleanProfile(p, dom, site) {
  p = p || {};
  return {
    brand: S(p.brand, 80) || dom, what: S(p.what, 300), products: (p.products || []).slice(0, 5).map(x => S(x, 60)), segments: (p.segments || []).slice(0, 4).map(x => S(x, 80)),
    tone: S(p.tone, 80), promise: S(p.promise, 240), pillars: (p.pillars || []).slice(0, 3).map(x => S(x, 40)), dos: (p.dos || []).slice(0, 3).map(x => S(x, 120)), donts: (p.donts || []).slice(0, 3).map(x => S(x, 120)),
    url: okUrl(p.url) ? p.url : 'https://' + dom,
    colors: (site && site.colors) || [], logo: (site && okUrl(site.logo)) ? site.logo : '', image: (site && okUrl(site.image)) ? site.image : '',
    site: site && site.ok ? { title: site.title, description: site.description, headings: site.headings.slice(0, 4) } : null,
  };
}

// ---------- dagens signaler (fælles, gemt) ----------
let memSig = { key: '', data: null };
export async function getSignals() {
  const key = dateKey();
  if (memSig.key === key) return memSig.data;
  if (hasDB()) { const v = await getJSON('agent:signals:' + key).catch(() => null); if (v) { memSig = { key, data: v }; return v; } }
  const v = await ask({ search: 5, maxTokens: 3000, prompt: signalsPrompt() });
  const data = { date: key, signals: (v.signals || []).slice(0, 8).map(s => ({ ty: S(s.ty, 20), t: S(s.t, 140), d: S(s.d, 300), src: S(s.src, 120), url: okUrl(s.url) ? s.url : '' })) };
  memSig = { key, data };
  if (hasDB()) await setJSON('agent:signals:' + key, data, 60 * 60 * 48).catch(() => {});
  return data;
}

// ---------- én kørsel for ét gemt brand ----------
export async function runBrand(id) {
  const b = await getJSON('agent:brand:' + id);
  if (!b) throw new Error('Brandet findes ikke');
  const sg = await getSignals();
  const learn = (b.learn || []).slice(-8).map(x => `${x.action === 'rejected' ? 'Afvist' : 'Godkendt'}: ${x.t}${x.note ? ' (' + x.note + ')' : ''}`).join('; ');
  const pv = await ask({ maxTokens: 7000, prompt: planPrompt(b, sg.signals, learn) });
  const plan = cleanPlan(pv, sg.signals);
  plan.moments.forEach(m => { m.status = 'pending'; m.ads.forEach(a => { a.status = 'pending'; a.variant = 'farve'; }); });
  const run = { date: sg.date, created: new Date().toISOString(), signals: sg.signals, ...plan };
  await setJSON('agent:run:' + id + ':' + run.date, run, 60 * 60 * 24 * 60);
  await db('LREM', 'agent:runs:' + id, 0, run.date);
  await db('LPUSH', 'agent:runs:' + id, run.date);
  await db('LTRIM', 'agent:runs:' + id, 0, 29);
  return run;
}
