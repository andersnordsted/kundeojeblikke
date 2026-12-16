// Fælles lager for delte kalendere og effektlog (anonymt, med udløbstid).

import { randomBytes } from 'node:crypto';
import { redis } from './db.js';

export const SHARE_TTL = 60 * 60 * 24 * 90;
export const LOG_TTL = 60 * 60 * 24 * 400;
const MAX_BYTES = 400000;

const PROFILE_KEYS = ['navn', 'url', 'branche', 'beskrivelse', 'produkter', 'kundetyper', 'tone', 'toneEksempel', 'argumenter', 'indholdstemaer', 'brand', 'koebsrejse', 'marked', 'omraade', 'kunder', 'forretning', 'konvertering', 'sider', 'ekstra', 'nuTjek', 'signaler', 'analyseDato'];

function pick(obj, keys) {
  const out = {};
  for (const k of keys) if (obj && obj[k] !== undefined) out[k] = obj[k];
  return out;
}

export const cleanId = (v) => String(v || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24);

export async function saveShare(profile, calendar) {
  if (!profile || !calendar || !Array.isArray(calendar.oejeblikke)) throw new Error('Der er ingen kalender at gemme.');
  const data = {
    v: 1,
    oprettet: new Date().toISOString(),
    profile: pick(profile, PROFILE_KEYS),
    calendar: { roedTraad: calendar.roedTraad || '', oejeblikke: calendar.oejeblikke.slice(0, 40) }
  };
  const json = JSON.stringify(data);
  if (Buffer.byteLength(json) > MAX_BYTES) throw new Error('Kalenderen er for stor til at blive gemt.');
  const id = randomBytes(9).toString('base64url');
  const ok = await redis('SET', `deling:${id}`, json, 'EX', String(SHARE_TTL));
  if (ok !== 'OK') throw new Error('Kalenderen kunne ikke gemmes lige nu. Prøv igen.');
  return { id, udloeber: new Date(Date.now() + SHARE_TTL * 1000).toISOString() };
}
