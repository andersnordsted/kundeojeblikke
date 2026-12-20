# Kontekst-agenten i Kontekst365

Læg filerne ind i roden af Kontekst365-projektet:

- `agent.html` → bliver til kontekst365.vercel.app/agent
- `api/agent-signals.mjs`, `api/agent-profile.mjs`, `api/agent-plan.mjs`, `api/_agent-lib.mjs` → i projektets eksisterende `api`-mappe

Ingen eksisterende filer bliver overskrevet. Deploy som du plejer.

API-nøglen: Agenten bruger miljøvariablen `ANTHROPIC_API_KEY` (eller `CLAUDE_API_KEY`). Hedder din nøgle noget andet i Vercel, så tilføj den også under et af de to navne.

Valgfrit i Vercel: `AGENT_DAILY_PER_IP` (standard 3), `AGENT_DAILY_TOTAL` (standard 100), `MODEL_SMART`, `MODEL_FAST`.

Bruger dit projekt et framework som Next.js med en `pages/api`- eller `app/api`-mappe i stedet for en `api`-mappe i roden, så sig til – så tilpasser jeg filerne.
