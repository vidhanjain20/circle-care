# Circle (working name)

**An older person asks once, and the right trusted person says yes.**

Encode Club hackathon · Care track · 5 December 2026 · **Submit by 16:10** (hard deadline 16:30)

Circle is a trusted network around one older person. A request ("I'm out of milk", "I'd like a chat") goes to the few people who are suited, nearby and free. One accepts, and the family can see it got done.

## Start here

1. **Clone and run** (below).
2. **Find your section in [docs/TEAM.md](docs/TEAM.md)** and paste your prompt into Claude Code.
3. **Name Teammate 5** (repo, API, network screen): ______
4. **Ask the organisers:** is a team of five allowed (rules say up to four)? What are the judging criteria? Must the repo be public?

```bash
git clone https://github.com/vidhanjain20/circle-care.git && cd circle-care
npm install
cp .env.example .env.local      # add the Anthropic key; never commit this file
npm run dev                     # http://localhost:3000
```

## Status on `main` (14:55)

Everything pushed so far is merged. **`/v` and `/family` are backup screens: owners, replace them with your own work whenever it is ready.**

| Piece | State | Owner |
|---|---|---|
| API, request parsing, helper messages, health notes | Done, tested | Teammate 5, Veer |
| `/elder` and voice | Built; recoloured to Shirley's palette, no behaviour change; microphone and speech untested | Mo |
| Matching, cascade, check-ins | Maron's work, tested. Screens put its reasons into plain words (`lib/explain.ts`) | Maron |
| `lib/recommendations/` (V2) | Separate prototype with tests. **Not connected to the app** | Maron |
| `/v/[id]`, `/family` | **Backup** screens | Shelly |
| `/network` | Web that opens in trust layers, replays the working-out and pinpoints who is asked | Veer |
| Offered visits ("quiet week") | New and tested. A demo button stands in for monitoring. See [docs/GOALS.md](docs/GOALS.md) | Veer |
| Look and feel | Shirley's colours, fonts and photo, applied across the app | Shirley |
| `prototypes/carecircle/` | Shirley's full UI prototype, runs on its own (see its README) | Shirley |
| Phones and tunnel | Not tested | Team |

**To test:** `npm install && npm run build && npm start`, open http://localhost:3000, put `/network` on the big screen, ask from `/elder`, answer on `/v/nikki` and `/v/sam`. Reset with `curl -X POST http://localhost:3000/api/reset`.

## Who is doing what

| Person | Job | Only edits | Done when |
|---|---|---|---|
| **Teammate 5** | `/network`, help clock, API, integration | `lib/types.ts`, `lib/seed.ts`, `lib/store.ts`, `lib/address.ts`, `app/api/**`, `app/network/**` | Graph follows state changes |
| **Maron** | Matching rules, scoring, cascade, circle gaps, contact rotation, tests | `lib/match.ts`, `lib/cascade.ts`, `lib/checkin.ts`, tests | Required matching tests pass |
| **Veer** | AI parsing, personalised asks, pitch and demo script | `lib/parse.ts`, `lib/health.ts`, `docs/pitch.md` | Free text becomes a safe, structured request |
| **Mo** | Older person's screen, voice, check-in, thank-you | `app/elder/**`, `lib/voice.ts` | Gerald can ask, confirm, hear the answer and say thanks |
| **Shelly** | Volunteer and family screens, "say hello", signup if time | `app/v/**`, `app/family/**` | Accept, decline, done work on a phone |

Veer checks the parsing against Mo's screen.

## Timeline

| Time | Checkpoint |
|---|---|
| Done | Docs, scaffold and API pushed |
| **12:35** | Everyone running the app |
| **13:00** | First pieces pushed |
| **13:30** | Request → ask → accept works end to end on screen |
| **14:00** | Musts built; tunnel tested on a real phone |
| **14:30** | All Musts merged; works on a second person's phone |
| **15:00** | Feature freeze |
| **15:30** | Three timed rehearsals done; backup video recorded |
| 15:30–16:10 | Demo-breaking fixes only; write the submission; final push |
| **16:10** | Submit |

**If late, cut in this order:** signup form → circle gaps → `/family` page (show "Done" on `/network`) → thank-you → live AI parsing → voice.

## Scope

**Must, by 14:30**
1. Request screen: large buttons plus free text.
2. Text becomes a structured request (AI, with a keyword fallback).
3. Matching with visible reasons for who is and is not asked.
4. Volunteer screen on a phone: accept, decline, mark done.
5. Network screen: dashed = asked, solid green = accepted, orange = declined; ruled-out people show why; help clock runs until the first yes.
6. Older person sees "Nikki is coming"; family sees "Done".

**Then, in this order:** voice → thank-you → circle gaps → daily check-in and quiet-days prompt → volunteer signup.
**Won't:** wearables, camera, fall detection, payments, real SMS, real identity or DBS checks, login, clinical tasks.

## Documents

| Document | What it answers |
|---|---|
| [PRD.md](PRD.md) | What we are building, the rules and the contract |
| [docs/TEAM.md](docs/TEAM.md) | Each person's tasks, in time order |
| [docs/MATCHING.md](docs/MATCHING.md) | Matching engine brief and how it differs from the PRD |
| [docs/TECH.md](docs/TECH.md) | How it fits together, API, technical traps, tunnel |
| [docs/DEMO.md](docs/DEMO.md) | The ideal live demo, setup and fallbacks |
| [docs/pitch.md](docs/pitch.md) | Script, lines and judge questions |

## Team rules

- Only code written today goes in this repo.
- Edit only your own files. Need a change elsewhere? Ask that owner.
- Do not change `lib/types.ts` or a function signature without telling the team.
- Small commits. `git pull --rebase` before pushing to `main`.
- Fictional data only. No real names or addresses of older people, and no API keys, in the repo.

## Safety

Circle is about wellbeing, not diagnosis. Skills and checks are fictional demo data. Real vetting is not built.

## UI prototype: CareCircle (for comparison)

`prototypes/carecircle/` holds Shirley's UI design as a standalone Vite and Express app with its own tests, so the team can compare styles. It is **not connected** to the main app. Needs Node 24.

```sh
cd prototypes/carecircle
npm ci
cp .env.example .env     # then set PORT=3001 if the main app is on 3000
npm run build && npm start
```

Design notes: [design system](prototypes/carecircle/docs/DESIGN_SYSTEM.md) · [accessibility](prototypes/carecircle/docs/ACCESSIBILITY.md) · [joining it to the main app](prototypes/carecircle/docs/ADAPTIVE_ACCESSIBILITY.md#team-repository-reference)

Do not demo it without settling: its emergency "999" wording (the team removed the 999 rule from Circle), the product name (CareCircle or Circle), and which style the main screens adopt.
