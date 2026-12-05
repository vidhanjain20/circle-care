# Technical guide

The shared types and function signatures live in [PRD.md section 6](../PRD.md#6-tech). `lib/types.ts` must match them exactly.

## How it fits together

```
/elder ──POST text──> /api/requests
                        1. isEmergency(text)  → yes: { emergency: true }, stop
                        2. parseRequest(text) → Claude, Zod-checked, keyword fallback
                        3. rank(people, kind, now)
                        4. cascade: ask top 3, draftInvite() for each
                                   │
                             store on globalThis
                                   │  GET /api/state every 1 s
        /elder      /v/[id]      /network      /family
```

- One Next.js (App Router) app, TypeScript, Tailwind. One repo, one server.
- No database, no login. Restarting the server wipes the data.
- Do **not** deploy to serverless: instances do not share memory.

## Scaffold

`create-next-app` refuses a folder that already holds `README.md` and `PRD.md`, so generate elsewhere and copy in. From the repo root:

```bash
repo="$PWD"; tmp="$(mktemp -d)"
npx create-next-app@latest "$tmp/app" --ts --tailwind --app --eslint --no-src-dir --import-alias "@/*" --use-npm
rsync -a --ignore-existing --exclude node_modules --exclude .git "$tmp/app/" "$repo/"
npm install
npm install zod @anthropic-ai/sdk
npm install -D vitest
npm pkg set scripts.test="vitest run"
```

`--ignore-existing` keeps our docs and `.gitignore`. Answer "no" to any extra prompts you do not need.

Vitest does not read the `@/` alias by default, so use relative imports in `lib/`.

## Environment

`.env.local` (never committed):

```
ANTHROPIC_API_KEY=your-key-here
```

Model: `claude-haiku-5-5`, called server side only. With no key, or on any failure, the keyword parser answers.

## API

| Call | Body | Returns |
|---|---|---|
| `GET /api/state` | | `State`; also expires old waves |
| `POST /api/requests` | `{ text }` | request, or `{ emergency: true }` |
| `POST /api/requests/:id/respond` | `{ personId, answer: "yes" \| "no" }` | |
| `POST /api/requests/:id/complete` | `{ personId }` | |
| `POST /api/requests/:id/thanks` | `{ text }` | |
| `POST /api/checkins` | `{ answer: "good" \| "company" }` | `company` creates a chat request |
| `POST /api/contact` | `{ personId }` | volunteer "say hello" |
| `POST /api/reset` | | restores seed data |

Proposed additions (clarification, 429, address) are in [OPEN-ISSUES](OPEN-ISSUES.md#c-gaps-in-the-contract-teammate-5--owner-agree-early).

## Matching (deterministic, no LLM)

| Kind | Who is eligible | Max km T1 / T2 / T3 |
|---|---|---|
| `call` | everyone | none |
| `errand` | everyone | 25 / 5 / 2 |
| `visit` | T1, T2, or T3 with `dbsChecked` | 25 / 5 / 2 |
| `health_support` | T1, or `verifiedProfessional` | 25 / 5 / 5 |

Score for eligible, available people:

| Part | Points |
|---|---|
| Trust | T1 40, T2 30, T3 15 |
| Proximity | `25 * (1 - km / maxKm)`; 25 for calls |
| Available now | 20 (unavailable people are excluded) |
| Fairness | `15 * min(hoursSinceLastAsked, 72) / 72`; never asked = 15 |

Ask the top 3. First yes wins; the others see "Covered". All decline, or timeout: ask the next 3. Nobody left: alert the family coordinator.

## Traps that cost an hour if missed

| Trap | What to do |
|---|---|
| Next.js can cache a `GET` route in a production build, so state never changes | Add `export const dynamic = "force-dynamic"` to `app/api/state/route.ts` |
| The microphone needs HTTPS or `localhost`. A plain `http://192.168.x.x` hotspot address will not get it | Run `/elder` on the laptop at `localhost`, or use an HTTPS tunnel |
| Browser speech recognition support varies, and in Chrome needs internet | Demo in Chrome; keep typing working |
| Browsers may block speech before the user has touched the page | Tap the mic or a button once before relying on spoken replies |
| Polling every second repeats "Nikki is coming" | Remember which request has already been spoken |
| The 5-a-day limit runs out during rehearsals | `POST /api/reset` before each run |
| Two people accept at once | `respond` accepts only while status is `matching` |
| Key committed by accident | `.env.local` is in `.gitignore`; never put the key anywhere else |

## Phones reaching the laptop

```bash
npm run build && npm start
npx cloudflared tunnel --url http://localhost:3000    # second terminal; prints an https URL
```

Test this on a real phone before 14:30. Anyone with the URL can use the app, so use fictional data only and stop the tunnel after judging. Reset the demo with:

```bash
curl -X POST http://localhost:3000/api/reset
```

## Git

```bash
git add <your files>
git commit -m "match: add errand distance rules"
git pull --rebase
git push
```

Before 14:30 and again before 15:00: `npm test && npm run build`.
