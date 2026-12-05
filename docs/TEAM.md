# Who does what, in order

Read [PRD.md](../PRD.md) first. Paste your prompt into Claude Code from the repo folder. Do your rows top to bottom; push after each one.

## Handoffs

| By | From → to | What is handed over |
|---|---|---|
| Done | Teammate 5 → all | Scaffold, types, seed, API, stubs |
| 13:00 | Maron → all | Real `rank` and cascade |
| 13:00 | Veer → all | `isEmergency` and keyword parser |
| 13:00 | Mo, Shelly → Teammate 5 | Screens that send and answer requests |
| 13:30 | Shelly → Mo | "Done" button (the thank-you needs it) |
| 14:00 | Maron → Shelly, Teammate 5 | `daysSinceContact` and `circleGaps` |

---

## Teammate 5: network and integration

> Read PRD.md and docs/TEAM.md. The scaffold and API are already pushed. I am Teammate 5. Plan, then build app/network with the help clock, and handle integration.

| By | Task |
|---|---|
| Done | Scaffold, types, seed, store, all API routes |
| 13:00 | `/network`: SVG rings by tier; dashed / green / orange lines from live state |
| 13:30 | Help clock: runs from `createdAt`, freezes at `acceptedAt`. Check the whole flow with everyone |
| 14:00 | Reasons for ruled-out people, matching log. **Test the tunnel on a real phone** |
| 14:30 | Everything merged; `npm test && npm run build` passes |
| 15:00 | Circle gap warnings on `/network`; fix integration bugs |

## Maron: matching

> Read PRD.md and docs/TEAM.md. I am Maron and own Matching. Plan, then build only my files: the rules and scoring in section 4, the cascade, circleGaps and daysSinceContact. lib/cascade.ts already has a starter. Write the required tests first and show me them passing.

Use relative imports in `lib/` and tests. Background: [MATCHING.md](MATCHING.md); PRD section 4 is what to build.

| By | Task |
|---|---|
| 12:45 | Tests first: distant family excluded from errands but included for calls; unchecked T3 excluded from visits; second accept rejected; decline of all three starts a new wave |
| 13:00 | `rank` with a plain-English reason for every person (too far, not checked, not available, asked recently); cascade tests passing |
| 13:30 | Check the seed results: milk → Nikki, Sam, Lee; chat afterwards → Priya first |
| 14:00 | `daysSinceContact` and `circleGaps` ("Only 2 people can visit Gerald today. Invite one more.") |
| 15:00 | Edge cases and integration bugs with Teammate 5 |

## Veer: request-flow brain and pitch

> Read PRD.md and docs/TEAM.md. I am Veer and own the request-flow brain. Plan, then build only lib/parse.ts and lib/safety.ts, with a keyword fallback and tests for the 999 rule. lib/safety.ts has a starter and lib/parse.ts a stub. Then tighten docs/pitch.md.

| By | Task |
|---|---|
| 13:00 | `isEmergency` tests: fall, chest pain, can't breathe, bleeding, stroke; "I'm out of milk" is not flagged. Solid keyword parser |
| 14:00 | Claude parsing (`claude-haiku-5-5`), Zod validation, keyword fallback on any failure; `draftInvite` with name and relationship and a template fallback |
| 14:30 | Pair with Mo on the older person's experience |
| 15:00 | Update [pitch.md](pitch.md) to match what is actually built; assign demo roles |
| 15:30 | Run three timed rehearsals; record the backup video |
| 16:10 | Submit |

## Mo: older person's screen

> Read PRD.md and docs/TEAM.md. I am Mo and own the older person's screen. Plan, then build only app/elder and lib/voice.ts: large buttons, typing, spoken replies, voice with a confirm step, thank-you and check-in, in the order in docs/TEAM.md.

| By | Task |
|---|---|
| 13:00 | Large buttons plus free text, sending to `POST /api/requests` (**Must**) |
| 13:30 | Poll state; show "Nikki is coming"; handle `emergency` ("Call 999"), `needsClarification` and 429 (**Must**) |
| 14:00 | Voice: microphone button, show words, "Send this?"; speak "Nikki is coming" **once** |
| 14:30 | Thank-you: say or tap, after the request is done |
| 15:00 | Check-in: *Good* / *I'd like company* |

## Shelly: volunteer and family screens

> Read PRD.md and docs/TEAM.md. I am Shelly and own the volunteer and family screens. Plan, then build only app/v and app/family, mobile first, in the order in docs/TEAM.md.

| By | Task |
|---|---|
| 13:00 | `/v/[id]`: invite message, accept, decline (**Must**) |
| 13:30 | "Covered" state; mark done; show the address returned by a "yes" (**Must**) |
| 14:00 | `/family`: request status and last contact, shows "Done" (**Must**) |
| 14:30 | Thank-you appears on the volunteer's screen |
| 15:00 | Circle gaps with "invite someone" (no real invite); "say hello" prompt; signup form only if time |

## Everyone

| By | Task |
|---|---|
| 12:35 | Clone, `npm install`, `npm run dev` |
| 15:00 | **Freeze.** Pushed and pulled; no new features |
| 15:30 | Rehearsals: see [DEMO.md](DEMO.md) |
