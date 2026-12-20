// Fælles hjælpefunktioner. API-nøglen ligger kun her på serveren (miljøvariabel), aldrig i browseren.
const API = 'https://api.anthropic.com/v1/messages';
export const MODEL_SMART = process.env.MODEL_SMART || 'claude-sonnet-5-5';
export const MODEL_FAST = process.env.MODEL_FAST || 'claude-haiku-5-5';
const DAILY_PER_IP = +(process.env.AGENT_DAILY_PER_IP || 3);
const DAILY_TOTAL = +(process.env.AGENT_DAILY_TOTAL || 100);

// Enkel grænse pr. besøgende og pr. dag. Den gælder pr. serverinstans, så den er et ekstra værn.
// Det egentlige loft er udgiftsgrænsen i Anthropic Console.
const hits = new Map(); let day = '', total = 0;
export function limit(req) {
  const d = new Date().toISOString().slice(0, 10);
  if (d !== day) { day = d; total = 0; hits.clear(); }
  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'ukendt';
  const n = (hits.get(ip) || 0) + 1;
  if (n > DAILY_PER_IP) return 'Du har brugt dagens ' + DAILY_PER_IP + ' kørsler. Prøv igen i morgen, eller afspil eksemplet.';
  if (total + 1 > DAILY_TOTAL) return 'Agenten har kørt det maksimale antal gange i dag. Prøv igen i morgen.';
  hits.set(ip, n); total++;
  return null;
}

export function cleanDomain(x) {
  const d = String(x || '').trim().replace(/^https?:\/\//i, '').replace(/^www\./i, '').split(/[\/?#\s]/)[0].toLowerCase();
  return /^[a-z0-9æøå.-]{1,80}\.[a-z]{2,}$/i.test(d) ? d : null;
}

export async function ask({ prompt, search = 0, model = MODEL_SMART, maxTokens = 2500 }) {
  if (!(process.env.ANTHROPIC_API_KEY || process.env.CLAUDE_API_KEY)) throw new Error('API-nøglen mangler i Vercel (ANTHROPIC_API_KEY)');
  const body = {
    model, max_tokens: maxTokens,
    messages: [{ role: 'user', content: prompt + '\nSvar udelukkende med ét JSON-objekt. Ingen tekst før eller efter, ingen markdown.' }],
  };
  if (search) body.tools = [{ type: 'web_search_20250305', name: 'web_search', max_uses: search, user_location: { type: 'approximate', country: 'DK', timezone: 'Europe/Copenhagen' } }];
  const r = await fetch(API, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': (process.env.ANTHROPIC_API_KEY || process.env.CLAUDE_API_KEY), 'anthropic-version': '2023-06-01' },
    body: JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('Claude API: ' + ((j.error && j.error.message) || r.status));
  const text = (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
  const a = text.indexOf('{'), b = text.lastIndexOf('}');
  if (a < 0 || b <= a) throw new Error('svaret indeholdt ikke data');
  return JSON.parse(text.slice(a, b + 1));
}

export function today() {
  return new Date().toLocaleDateString('da-DK', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Copenhagen' });
}

export function fail(res, e, status = 500) {
  res.status(status).json({ error: String((e && e.message) || e).slice(0, 200), code: status });
}
