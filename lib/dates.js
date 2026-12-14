// Beregner de konkrete datoer for øjeblikke med fast dato de næste 12 måneder,
// så AI'en aldrig selv skal gætte en dato.

const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const D = (y, m, d) => new Date(Date.UTC(y, m - 1, d));
const addDays = (d, n) => new Date(d.getTime() + n * 864e5);

// Påskedag (gregoriansk, anonym algoritme)
function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return D(y, month, day);
}

function lastWeekdayOfMonth(y, m, weekday) {
  let d = D(y, m + 1, 0);
  while (d.getUTCDay() !== weekday) d = addDays(d, -1);
  return d;
}

function nthWeekdayOfMonth(y, m, weekday, n) {
  let d = D(y, m, 1);
  while (d.getUTCDay() !== weekday) d = addDays(d, 1);
  return addDays(d, 7 * (n - 1));
}

// Mandag i ISO-uge w
function isoWeekMonday(y, w) {
  const jan4 = D(y, 1, 4);
  const dow = jan4.getUTCDay() || 7;
  return addDays(jan4, (w - 1) * 7 - (dow - 1));
}

function bankHolidays(y) {
  const e = easter(y);
  return new Set([
    D(y, 1, 1), addDays(e, -3), addDays(e, -2), addDays(e, 1), addDays(e, 39), addDays(e, 50),
    D(y, 6, 5), D(y, 12, 24), D(y, 12, 25), D(y, 12, 26), D(y, 12, 31)
  ].map(iso));
}

function lastBankDay(y, m) {
  const hol = bankHolidays(y);
  let d = D(y, m + 1, 0);
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6 || hol.has(iso(d))) d = addDays(d, -1);
  return d;
}

function forYear(y) {
  const e = easter(y);
  const list = [
    ['nytaar', D(y, 1, 1)],
    ['vinterferie', isoWeekMonday(y, 7), 'Uge 7 og 8 (afhænger af kommune)'],
    ['valentinsdag', D(y, 2, 14)],
    ['fastelavn', addDays(e, -49)],
    ['sommertid', lastWeekdayOfMonth(y, 3, 0)],
    ['paaske', e],
    ['mors-dag', nthWeekdayOfMonth(y, 5, 0, 2)],
    ['kristi-himmelfart', addDays(e, 39)],
    ['pinse', addDays(e, 49)],
    ['fars-dag', D(y, 6, 5)],
    ['sankthans', D(y, 6, 23)],
    ['skolestart', isoWeekMonday(y, 32), 'Uge 32-33 (afhænger af kommune)'],
    ['efteraarsferie', isoWeekMonday(y, 42), 'Uge 42'],
    ['vintertid', lastWeekdayOfMonth(y, 10, 0)],
    ['halloween', D(y, 10, 31)],
    ['j-dag', nthWeekdayOfMonth(y, 11, 5, 1)],
    ['singles-day', D(y, 11, 11)],
    ['black-friday', addDays(nthWeekdayOfMonth(y, 11, 4, 4), 1)],
    ['mellem-jul-nytaar', D(y, 12, 27)]
  ];
  const out = list.map(([id, d, note]) => ({ id, dato: iso(d), note: note || '' }));
  for (let m = 1; m <= 12; m++) out.push({ id: 'loenningsdag', dato: iso(lastBankDay(y, m)), note: '' });
  return out;
}

// Alle datoer fra "today" og 12 måneder frem
export function upcomingDates(today = new Date()) {
  const start = D(today.getUTCFullYear(), today.getUTCMonth() + 1, today.getUTCDate());
  const end = addDays(start, 365);
  const y = start.getUTCFullYear();
  return [...forYear(y), ...forYear(y + 1)]
    .filter((x) => { const d = new Date(x.dato + 'T00:00:00Z'); return d >= start && d < end; })
    .sort((a, b) => a.dato.localeCompare(b.dato));
}
