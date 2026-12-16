// Gemmer anonym feedback og forslag til nye kontekster.
// Der gemmes ingen persondata: kun branche, kontekst og vurdering.

import { redis, pipeline, hasDb, BRANCHER, slug } from '../lib/db.js';

const clean = (v, max) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, max);
const branchOf = (b) => (BRANCHER.includes(b) ? b : 'Andet');
const TYPES = ['fast', 'saeson', 'vejr', 'kontekst', 'b2b'];
const GEO = ['national', 'regional', 'lokal'];
const EVENTS = ['profil', 'kalender', 'pakke', 'sidetjek', 'brief', 'delt', 'delt-aabnet', 'ics', 'workshop', 'vejr-udloest', 'effekt'];

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Kun POST.' });
  if (!hasDb()) return res.status(200).json({ ok: true, stored: false });
  try {
    const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const branche = branchOf(b.branche);

    // Tommel op eller ned på en kontekst
    if (b.type === 'stem-kontekst') {
      const id = clean(b.id, 60);
      const dir = b.vote === 'op' ? 'op' : 'ned';
      if (!id) throw new Error('Mangler kontekst.');
      await pipeline([
        ['HINCRBY', `stemmer:${branche}`, `${id}|${dir}`, '1'],
        ['HINCRBY', 'stemmer:alle', `${id}|${dir}`, '1']
      ]);
      // Et nyt AI-forslag med tommel op sendes til godkendelse
      if (dir === 'op' && id.startsWith('ny-') && b.kontekst) await addSuggestion(b.kontekst, branche, 'ai');
      return res.status(200).json({ ok: true, stored: true });
    }

    // Tommel op eller ned på kreativt input
    if (b.type === 'stem-input') {
      const dir = b.vote === 'op' ? 'op' : 'ned';
      await redis('HINCRBY', 'input:stemmer', `${branche}|${dir}`, '1');
      if (dir === 'op') {
        const ex = { kontekst: clean(b.kontekst, 80), kernebudskab: clean(b.kernebudskab, 120), vinkler: (Array.isArray(b.vinkler) ? b.vinkler : []).slice(0, 3).map((v) => clean(v, 60)) };
        await pipeline([
          ['LPUSH', `eksempler:${branche}`, JSON.stringify(ex)],
          ['LTRIM', `eksempler:${branche}`, '0', '19']
        ]);
      }
      return res.status(200).json({ ok: true, stored: true });
    }

    // Anonym brugsmåling: kun en tæller pr. måned. Ingen cookies, IP eller id.
    if (b.type === 'event') {
      const name = EVENTS.includes(b.name) ? b.name : null;
      if (!name) throw new Error('Ukendt hændelse.');
      const month = new Date().toISOString().slice(0, 7);
      await pipeline([
        ['HINCRBY', `statistik:${month}`, name, '1'],
        ['EXPIRE', `statistik:${month}`, String(60 * 60 * 24 * 400)]
      ]);
      return res.status(200).json({ ok: true, stored: true });
    }

    // Brugerens eget forslag til en ny kontekst
    if (b.type === 'forslag') {
      await addSuggestion(b.kontekst, branche, 'bruger');
      return res.status(200).json({ ok: true, stored: true });
    }

    throw new Error('Ukendt type.');
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Noget gik galt.' });
  }
}

async function addSuggestion(k, branche, kilde) {
  const navn = clean(k?.navn, 80);
  if (navn.length < 3) throw new Error('Skriv et navn på konteksten.');
  const forslag = {
    id: `ny-${slug(navn)}`,
    navn,
    type: TYPES.includes(k?.type) ? k.type : 'saeson',
    tidspunkt: clean(k?.tidspunkt || k?.hvornaar, 140),
    geografi: GEO.includes(k?.geografi) ? k.geografi : 'national',
    relevans: clean(k?.relevans || k?.behov, 280),
    branche,
    kilde,
    tid: new Date().toISOString()
  };
  await pipeline([
    ['HSET', 'kontekster:forslag', forslag.id, JSON.stringify(forslag)]
  ]);
}
