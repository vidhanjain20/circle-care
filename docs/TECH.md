# Technical guide

Types, function signatures, API and matching rules are defined in [PRD.md](../PRD.md). This page is how to work with them.

## How it fits together

```
/elder ──POST text──> /api/requests
                        1. isEmergency(text)  → yes: { emergency: true }, stop
                        2. parseRequest(text) → structured request
                        3. rank(people, kind, now)
                        4. nextWave: top 3, draftInvite() for each
                                   │
                             store on globalThis
                                   │  GET /api/state every 1 s (also widens after 60 s)
        /elder      /v/[id]      /network      /family
```

- One Next.js 16 (App Router) app, TypeScript, Tailwind. See `AGENTS.md`: this Next.js version differs from older ones.
- No database, no login. Restarting the server wipes the data.
- Do **not** deploy to serverless: instances do not share memory.
- The API glue is in `app/api/_lib/requests.ts`.

## Commands

| Command | Does |
|---|---|
| `npm run dev` | Development server |
| `npm test` | Tests (Vitest) |
| `npm run build && npm start` | What we demo |
| `curl -X POST http://localhost:3000/api/reset` | Restore seed data |

`.env.local` holds `ANTHROPIC_API_KEY`. Model: `claude-haiku-5-5`, server side only. With no key, or on any failure, the keyword parser must answer.

## Try the API without a screen

```bash
curl -s -X POST localhost:3000/api/requests -H 'content-type: application/json' -d '{"text":"I am out of milk"}'
curl -s localhost:3000/api/state
curl -s -X POST localhost:3000/api/requests/<id>/respond -H 'content-type: application/json' -d '{"personId":"nikki","answer":"yes"}'
```

## Traps

| Trap | What to do |
|---|---|
| The microphone needs HTTPS or `localhost` | Run `/elder` on the laptop at `localhost`, or use the HTTPS tunnel |
| Speech recognition support varies, and in Chrome needs internet | Demo in Chrome; keep typing working |
| Browsers may block speech before the page has been touched | Tap a button once before relying on spoken replies |
| Polling every second repeats "Nikki is coming" | Remember which request has already been spoken |
| The 5-a-day limit runs out during testing | Reset |
| The address disappears when a volunteer reloads | It only comes with the "yes" response; keep it in the page's state |
| A tunnel does not work well with `npm run dev` | Tunnel the built app (`npm start`) |
| Key committed by accident | `.env.local` is in `.gitignore`; never put the key anywhere else |

## Phones reaching the laptop

```bash
npm run build && npm start
npx cloudflared tunnel --url http://localhost:3000    # second terminal; prints an https URL
```

**This tunnel command has not been tested yet. Try it on a real phone by 14:00.** Anyone with the URL can use the app, so use fictional data only and stop the tunnel after judging.

## Git

```bash
git add <your files>
git commit -m "match: add errand distance rules"
git pull --rebase
git push
```
