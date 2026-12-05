# PRD: Circle (working name)

Encode Club hackathon, Care track · 5 Dec 2026 · **Draft for team approval**

## 0. Check with the organisers
- **Team size:** the event rules say "Teams of up to four, or hack solo." We have five. Ask now.
- **Judging criteria** and **whether the repo must be public** to submit. Ask now.
- **Fresh code:** the rules say to start from scratch on the day. Only code written today goes in the repo.

## 1. Direction
**An older person asks once, and the right trusted person says yes.**

Circle is a trusted network around one older person. A request ("I'm out of milk", "I'd like a chat") goes to the few people who are suited, nearby and free. One accepts, and the family can see it got done.

- **Users:** the older person (or family on their behalf), the people in their circle, and one family coordinator.
- **Problem:** help and company depend on someone remembering to ask, or one relative organising everyone. Age UK estimates 1.2 million older people will be lonely this festive season ([reported 4 Dec 2026](https://socialcare.today/2026/12/04/880000-older-people-wont-speak-to-anyone-on-christmas-day/)).
- **Not new:** neighbour help matching exists (Hoplr, Age UK Good Neighbours). NHS and Care Volunteer Responders ran a national version until 31 May 2025. Do not claim we invented it.
- **Our angle:** the person's own circle first, matching that explains itself, automatic widening when nobody answers, and check-ins steered to whoever has had least contact.

## Why this can win
Criteria for this event are unconfirmed. A past Encode hackathon listing judged creativity, technical skill, usability and startup potential, so we aim at those.

| Moment | What the judge sees | Shows |
|---|---|---|
| **One circle, two answers** | "Milk" rules Priya out; "a chat" puts her first. Same network, reshuffled live | Creativity |
| **The judge is Nikki** | A request lands on their phone and their yes turns the line green | Usability |
| **Glass-box agent** | Every person has a reason: too far, not checked, asked recently | Technical skill |
| **Help clock** | A timer from request to first yes, frozen on screen | Measurable impact |
| **Gerald just talks** | He says it out loud and hears "Nikki is coming" back | Usability |
| **Gaps in the circle** | "Only 2 people can visit Gerald today. Invite one more." | Startup potential |
| **The thank-you** | Gerald says thanks and it appears on the judge's phone | Emotional finish |
| **Nobody is forgotten** | When a whole wave says no, the circle widens; quiet days prompt a check-in | Care track fit |

Opening line: **"Gerald doesn't need another app. He needs one person to say yes."**

If only one extra gets built, make it the help clock. The time shown is a demo measurement, not evidence of real-world response times.

## 2. Approaches considered
| Approach | For | Against |
|---|---|---|
| **A. Request → tiered match → accept (chosen)** | Live two-minute demo; concrete | Needs a circle that exists |
| B. Loneliness detection from wearables or indoor camera | Memorable idea | Cannot be shown honestly in a day; consent and privacy |
| C. Open "neighbourhood LinkedIn" | Large vision | Empty without users; strangers in homes |

Loneliness stays in as a simple self-reported check-in. The camera is one "future, opt-in" slide.

## 3. Scope
**Must (by 14:30)**
1. Request screen: large buttons plus free text.
2. AI turns text into a structured request.
3. Matching with visible reasons for who is and is not asked.
4. Volunteer screen on a phone: accept, decline, mark done.
5. Network screen: people light up; dashed = asked, solid green = accepted, orange = declined; ruled-out people show why; a help clock runs until the first yes.
6. Older person sees "Nikki is coming"; family sees "Done".

**Winning extras (build in this order once the Musts work)**
1. **Voice in and out.** A large microphone button (browser speech recognition). Show the words and ask "Send this?" before sending. Read "Nikki is coming" aloud with browser speech synthesis. Typing always works as the fallback.
2. **Thank-you loop.** After "done", Gerald says or taps a thank-you; the volunteer sees it.
3. **Circle gaps.** `/family` and `/network` show plain warnings, such as only one person able to visit, with an "invite someone" prompt (no real invite sent).

**Should**
- Daily check-in: "How are you today?" → *Good* / *I'd like company* (creates a chat request).
- Volunteer prompt: "It's been 6 days since you checked on Gerald. Say hello?" One tap sends a prepared message. Use `daysSinceContact([thatVolunteer], now)`. A decline does not count as contact.
- Automatic widening after a timeout.

**Could:** volunteer signup form.

**Won't:** wearables, camera, fall detection, payments, real SMS, real identity or DBS checks, login, clinical tasks such as injections or giving medication.

## 4. Matching rules (deterministic, no LLM)
Relationship sets **trust**. Distance decides **in-person eligibility**. Professional skill is a badge, not a tier.

| Tier | Who |
|---|---|
| 1 | Close family |
| 2 | Friends and neighbours known in person |
| 3 | Community volunteers |

| Task kind | Who is eligible | Max distance T1 / T2 / T3 |
|---|---|---|
| `call` | everyone | none |
| `errand` (doorstep) | everyone | 25 / 5 / 2 km |
| `visit` (inside home) | T1, T2, or T3 with `dbsChecked` | 25 / 5 / 2 km |
| `health_support` (be there while they use their own device) | T1, or `verifiedProfessional` | 25 / 5 / 5 km |

So a daughter in Manchester is not asked to fetch milk, but is first choice for a phone call.

**Score (0–100) for eligible, available people**
- Trust: T1 40, T2 30, T3 15
- Proximity: `25 * (1 - km / maxKm)`; 25 for calls
- Available now: 20 (unavailable people are excluded)
- Fairness: `15 * min(hoursSinceLastAsked, 72) / 72`

**Cascade:** ask the top 3. First yes wins and the others see "Covered". If all of the latest wave decline, or 60 s pass (demo value, `WAVE_TIMEOUT_MS`), ask the next 3. People from earlier waves can still accept. Wave N times out N × 60 s after the request. If nobody is left, alert the family coordinator.

**Required tests:** distant family excluded from errands but included for calls; unchecked T3 excluded from visits; second accept rejected; decline of all three starts a new wave; urgent text creates no request (Veer tests `isEmergency`; the API calls it before parsing).

## 5. Safety rules
- Wellbeing, not diagnosis. No health inference or loneliness score.
- Text suggesting an emergency (fall, chest pain, can't breathe, bleeding, stroke) shows **"Call 999"** and skips matching. This is a keyword rule that runs before the AI, and it will not catch everything; say so.
- The older person approves who is in their circle.
- Exact address is shown only to the person who accepted. It lives in `lib/address.ts` (fictional), outside `State`, and is returned only by a "yes" response. With no login, this shows the idea; it is not real access control.
- Skills and checks are fictional demo data and labelled so.
- Limit: 5 requests per person per day.

## 6. Tech
- One Next.js (App Router) app in TypeScript with Tailwind. One repo, one server.
- In-memory store on `globalThis`; clients poll `GET /api/state` every second. No database, no login.
- Run on one laptop (`npm run build && npm start`); phones reach it by HTTPS tunnel. The microphone needs `localhost` or HTTPS. Do not deploy to serverless, because memory is not shared between instances.
- Each invite's `message` is worded for that person (name and relationship), with a plain template as fallback.
- AI: Anthropic API, model `claude-haiku-5-5`, server side only, key in `.env.local` (never committed). Output validated with Zod. On failure or no key, use a keyword parser.
- Network screen: hand-drawn SVG with fixed positions by tier (rings around the person).

### Routes
| Route | Screen |
|---|---|
| `/elder` | Request and check-in |
| `/v/[id]` | Volunteer inbox |
| `/network` | Judge screen: graph and matching log |
| `/family` | Request status and last contact |

### Shared contract (`lib/types.ts`, agree first)
```ts
export type Tier = 1 | 2 | 3;
export type Kind = "call" | "errand" | "visit" | "health_support";
export type Person = {
  id: string; name: string; relationship: string; tier: Tier; km: number;
  available: boolean; skills: string[]; dbsChecked: boolean;
  verifiedProfessional: boolean; lastAskedAt?: number; lastContactAt?: number;
};
export type Candidate = { personId: string; eligible: boolean; score: number; reasons: string[] };
export type Invite = { personId: string; wave: number; message: string; status: "asked" | "accepted" | "declined" | "covered" | "expired" };
export type Parsed = { kind: Kind; title: string; message: string; needsClarification?: string };
export type HelpRequest = Parsed & {
  id: string; originalText: string; createdAt: number; acceptedAt?: number;
  status: "matching" | "accepted" | "done" | "unfilled";
  candidates: Candidate[]; invites: Invite[]; thankYou?: string;
};
export type State = { elder: { id: string; name: string; age: number }; people: Person[]; requests: HelpRequest[]; log: string[] };
```
```ts
rank(people: Person[], kind: Kind, now: number): Candidate[]   // lib/match.ts
circleGaps(people: Person[]): string[]                         // lib/match.ts
daysSinceContact(people: Person[], now: number): number        // lib/checkin.ts
parseRequest(text: string): Promise<Parsed>                    // lib/parse.ts
isEmergency(text: string): boolean                             // lib/safety.ts
draftInvite(parsed: Parsed, person: Person): Promise<string>   // lib/parse.ts
nextWave(request: HelpRequest, now: number): string[]          // lib/cascade.ts, [] = nobody left
respond(request: HelpRequest, personId: string, answer: "yes" | "no", now: number): { ok: boolean; request: HelpRequest } // lib/cascade.ts
waveExpired(request: HelpRequest, now: number, timeoutMs: number): boolean // lib/cascade.ts
```

### API
| Call | Body | Returns |
|---|---|---|
| `GET /api/state` | | `State`; also expires old waves |
| `POST /api/requests` | `{ text }` | request (201), `{ emergency: true }`, `{ needsClarification }`, or 429 `{ error }` |
| `POST /api/requests/:id/respond` | `{ personId, answer: "yes" \| "no" }` | `{ request }`, plus `address` on yes; 409 if already covered |
| `POST /api/requests/:id/complete` | `{ personId }` | `{ request }`; accepter only |
| `POST /api/requests/:id/thanks` | `{ text }` | `{ request }`; after done |
| `POST /api/checkins` | `{ answer: "good" \| "company" }` | `{ ok }`, or a new chat request |
| `POST /api/contact` | `{ personId }` (volunteer "say hello") | `{ ok }` |
| `POST /api/reset` | | restores seed data |

### Seed data (all fictional)
Gerald, 80, Shoreditch.
Availability and last contact are set so the demo works. Nobody has `lastAskedAt` at the start.

| id | Who | Tier | km | Notes |
|---|---|---|---|---|
| priya | daughter, in Manchester | 1 | 262 | family coordinator; available; last contact 8 days ago |
| nikki | neighbour | 2 | 0.1 | available; last contact 9 days ago |
| sam | old friend | 2 | 3 | available; last contact 6 days ago |
| ade | community volunteer | 3 | 1 | `dbsChecked`; **not available today** |
| jo | community nurse | 3 | 1.5 | `verifiedProfessional`, `dbsChecked`; **not available today** |
| lee | community volunteer | 3 | 1.8 | not checked; available |

Expected with the real rules: milk asks Nikki (89.5), Sam (75), Lee (52.5). A chat afterwards puts Priya first (100). Only Nikki and Sam can visit today.

## 7. Owners (each edits only their files)
| Owner | Builds | Files | Done when |
|---|---|---|---|
| **Maron** · Matching | Rules, scoring, cascade, circle gaps, contact rotation, tests | `lib/match.ts`, `lib/cascade.ts`, `lib/checkin.ts`, tests | Section 4 tests pass |
| **Veer** · Request flow (brain) | AI parsing, personalised asks, 999 rule, pitch and demo script | `lib/parse.ts`, `lib/safety.ts`, `docs/pitch.md` | Free text becomes a safe, structured request |
| **Mo** · Request flow (screen) | `/elder`, voice in and out, check-in buttons, thank-you | `app/elder/**`, `lib/voice.ts` | Gerald can ask, confirm, hear the answer and say thanks |
| **Shelly** · Volunteer and family | `/v/[id]`, "say hello" prompt, `/family`, signup form if time | `app/v/**`, `app/family/**` | Accept, decline, done work on a phone |
| **Teammate 5** (name: ___) · Repo and network | Scaffold, types, seed, store, API, `/network`, help clock, integration | `lib/types.ts`, `lib/seed.ts`, `lib/store.ts`, `lib/address.ts`, `app/api/**`, `app/network/**` | Graph follows state changes |

Veer and Mo pair on the older person's experience.

## 8. Timeline
| Time | Checkpoint |
|---|---|
| Done | PRD, docs, scaffold, types, seed, store, API and stubs pushed |
| 12:35 | Everyone has cloned and run the app; fifth person named; organisers asked |
| 13:00 | First pieces pushed (see `docs/TEAM.md`) |
| 13:30 | Request → ask → accept works end to end on screen (keyword parser is fine) |
| 14:00 | Musts built; tunnel tested on a real phone |
| 14:30 | All Musts merged; works on a second person's phone |
| 15:00 | Feature freeze |
| 15:30 | Three timed rehearsals done; backup video recorded |
| 16:10 | Submit (deadline 16:30) |

Cut order if late: signup form, circle gaps, `/family` page (show "Done" on `/network` instead), thank-you, live AI parsing, voice.

## 9. Two-minute demo
| Time | Beat |
|---|---|
| 0:00 | "Gerald is 80. His daughter lives 260 km away. He doesn't need another app. He needs one person to say yes." |
| 0:15 | Gerald **says** "I'm out of milk." The help clock starts. Priya is ruled out (too far); Nikki, Sam and Lee are asked. |
| 0:35 | Sam declines. A judge, playing Nikki, accepts on a phone. Line turns green; clock stops. |
| 0:50 | Gerald's screen **says aloud** "Nikki is coming." |
| 1:00 | Nikki marks it done. Gerald says thank you; it lands on the judge's phone. |
| 1:15 | "I'd like a chat." The same circle reshuffles and Priya is first. |
| 1:30 | Quiet-days prompt on Sam's phone, then a circle gap: "only 2 people can visit today". |
| 1:45 | Future slide (opt-in sensing). "Ask once. Someone you trust says yes." |

The room may be noisy: use a close microphone and switch to typing after one failed attempt.

**Judge questions**
- *Strangers in homes?* Circle first; home visits need family, a known contact or a checked volunteer. Real vetting is not built.
- *Who else does this?* Name the services in section 1, then our angle.
- *How do you measure impact?* Pilot measures: time to first yes, share of requests filled, days between contacts. We have no results yet.

## 10. Instructions for Claude Code
- Read this whole file first. Build only the files of the owner you are working for.
- Do not change `lib/types.ts` without telling the team.
- Until another owner's function exists, use a stub with the same signature.
- Small commits; pull with rebase before pushing to `main`.
- No features from the "Won't" list. No real personal data.

**Teammate 5**
> Read PRD.md and docs/TEAM.md. The scaffold and API are already pushed. I am Teammate 5. Plan, then build app/network with the help clock, and handle integration.

**Maron**
> Read PRD.md. I am Maron and own Matching. Plan, then build only my files: the rules and scoring in section 4, the cascade, circleGaps and daysSinceContact. Write the required tests first and show me them passing.

**Veer**
> Read PRD.md. I am Veer and own the request-flow brain. Plan, then build only lib/parse.ts and lib/safety.ts, with a keyword fallback and tests for the 999 rule. Then tighten docs/pitch.md.

**Mo**
> Read PRD.md. I am Mo and own the older person's screen. Plan, then build only app/elder and lib/voice.ts: large buttons, voice with a confirm step, typing fallback, spoken replies, check-in and thank-you.

**Shelly**
> Read PRD.md. I am Shelly and own the volunteer and family screens. Plan, then build only app/v and app/family, mobile first: accept, decline, done, the thank-you, the "say hello" prompt and circle gaps.
