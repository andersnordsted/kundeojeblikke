# Kundeøjeblikke

Et gratis værktøj, der ud fra en virksomheds hjemmeside laver en personlig årskalender med danske kundeøjeblikke og en kreativ pakke med budskaber til Meta, Stories og Reels, Google søgning, displaybannere, Snapchat og nyhedsbrev.

## Filerne

| Fil | Hvad den gør |
| --- | --- |
| `index.html`, `style.css`, `app.js` | Selve websiden: forside, profil, kalender og kreativ pakke |
| `api/generate.js` | Serverfunktionen, der læser hjemmesiden og spørger AI'en |
| `lib/moments.js` | Biblioteket med de 46 kundeøjeblikke. Ret her for at tilføje eller fjerne øjeblikke |
| `lib/dates.js` | Beregner de konkrete datoer (påske, vintertid, Black Friday, lønningsdag osv.) |
| `vercel.json` | Giver serverfunktionen op til 60 sekunder |

## Indstillinger (miljøvariabler i Vercel)

| Navn | Krævet | Beskrivelse |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | Ja | Din API-nøgle fra Anthropic Console |
| `MODEL` | Nej | Hvilken Claude-model der bruges. Standard er `claude-sonnet-5-5` |

## Sådan retter du noget

- **Tekster på siden:** i `app.js` (søg efter teksten).
- **Øjeblikke:** i `lib/moments.js`.
- **Hvordan AI'en skriver:** i `api/generate.js`, i funktionerne `makeProfile`, `makeCalendar` og `makePackage`.

Når du gemmer en ændring på GitHub, lægger Vercel automatisk den nye version online efter et minut eller to.

## Godt at vide

- Ingen persondata gemmes. Hjemmesidens tekst og svarene bruges kun til at lave kalenderen.
- Sæt en månedlig udgiftsgrænse i Anthropic Console, så et uventet stort forbrug ikke kan løbe løbsk.
- Tjek platformenes aktuelle tegngrænser, før du lancerer.
