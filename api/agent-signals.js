// Dagens danske signaler, fælles for alle (gemt i lager og i Vercels cache).
import { getSignals, fail } from './_agent-lib.js';
export default async function handler(req, res) {
  try {
    const data = await getSignals();
    res.setHeader('Cache-Control', 'public, s-maxage=21600, stale-while-revalidate=86400');
    res.status(200).json(data);
  } catch (e) { fail(res, e); }
}
export const config = { maxDuration: 60 };
