# Who does what

Read [PRD.md](../PRD.md) and [OPEN-ISSUES.md](OPEN-ISSUES.md) first. Paste your prompt into Claude Code from the repo folder. Work top to bottom.

## Dependencies

```
Teammate 5: scaffold + types + seed + stubs   ← everyone waits for this, push first
      ├── Maron:  match / cascade / checkin ──┐
      ├── Veer:   parse / safety ─────────────┼──> Teammate 5 wires into API
      ├── Mo:     /elder + voice  (uses API) ─┤
      └── Shelly: /v + /family    (uses API) ─┘
```

While waiting: Maron and Veer write pure functions and tests against the types in the PRD. Mo and Shelly build screens against a hard-coded `State` object.

---

## Teammate 5 (name: ___): repo and network

**Prompt**
> Read PRD.md and docs/OPEN-ISSUES.md. Scaffold the app in section 6, create lib/types.ts exactly as written, the seed data, the in-memory store, all API routes, and typed stubs for every function in the shared contract, plus empty pages for every route. Do not overwrite README.md, PRD.md, CLAUDE.md, .gitignore or docs/. Commit and push, then build /network with the help clock.

**First push (urgent)**
- [ ] Scaffold in a separate folder and copy it in (see [TECH.md](TECH.md#scaffold))
- [ ] `lib/types.ts` exactly as in the PRD
- [ ] `lib/seed.ts` with the availability from OPEN-ISSUES
- [ ] `lib/store.ts` on `globalThis`
- [ ] Stubs for every contract function; empty page for every route
- [ ] Push, tell the team

**Then**
- [ ] All API routes; `GET /api/state` marked `force-dynamic`
- [ ] Emergency check before parsing; 5 requests per day limit
- [ ] `/network`: SVG rings by tier, dashed / green / orange lines, reasons, matching log
- [ ] Help clock: runs from `createdAt`, freezes at `acceptedAt`
- [ ] Wire in Maron's and Veer's functions as they land
- [ ] Tunnel tested on a real phone **before 14:30**

## Maron: matching

**Prompt**
> Read PRD.md and docs/OPEN-ISSUES.md. I am Maron and own Matching. Plan, then build only my files: the rules and scoring in section 4, the cascade, circleGaps and daysSinceContact. Write the required tests first and show me them passing.

- [ ] Agree cascade signatures with Teammate 5
- [ ] Tests first:
  - [ ] distant family excluded from errands, included for calls
  - [ ] unchecked T3 excluded from visits
  - [ ] second accept rejected
  - [ ] decline of all three starts a new wave
- [ ] `rank`, with a plain-English reason for every person (too far, not checked, not available, asked recently)
- [ ] Cascade: top 3, first yes wins, others "covered", widen, then alert the family coordinator
- [ ] `daysSinceContact`
- [ ] `circleGaps`, for example "Only 2 people can visit Gerald today. Invite one more."

## Veer: request-flow brain, pitch

**Prompt**
> Read PRD.md and docs/OPEN-ISSUES.md. I am Veer and own the request-flow brain. Plan, then build only lib/parse.ts and lib/safety.ts, with a keyword fallback and tests for the 999 rule. docs/pitch.md already has a draft; tighten it.

- [ ] `isEmergency` with tests: fall, chest pain, can't breathe, bleeding, stroke; also check "I'm out of milk" is not flagged
- [ ] Keyword parser **first** (it carries the 13:30 checkpoint): "milk" → `errand`, "chat" / "company" → `call`
- [ ] Claude parsing with `claude-haiku-5-5`, Zod validation, fall back to keywords on any failure
- [ ] `draftInvite` using name and relationship, with a template fallback
- [ ] Pair with Mo on the older person's experience
- [ ] Update [pitch.md](pitch.md); run the three rehearsals

## Mo: older person's screen

**Prompt**
> Read PRD.md and docs/OPEN-ISSUES.md. I am Mo and own the older person's screen. Plan, then build only app/elder and lib/voice.ts: large buttons, voice with a confirm step, typing fallback, spoken replies, check-in and thank-you.

- [ ] Large buttons plus free text (**Must**)
- [ ] "Nikki is coming" shown on screen (**Must**)
- [ ] "Call 999" screen when the API returns `{ emergency: true }`
- [ ] Microphone button, show the words, "Send this?"
- [ ] Speak "Nikki is coming" once only, not on every poll
- [ ] Thank-you: say or tap
- [ ] Check-in: *Good* / *I'd like company*

## Shelly: volunteer and family screens

**Prompt**
> Read PRD.md and docs/OPEN-ISSUES.md. I am Shelly and own the volunteer and family screens. Plan, then build only app/v and app/family, mobile first: accept, decline, done, the thank-you, the "say hello" prompt and circle gaps.

- [ ] `/v/[id]`: invite message, accept, decline (**Must**)
- [ ] "Covered" when someone else got there first
- [ ] Address shown only after accepting; mark done (**Must**)
- [ ] `/family`: request status and last contact, shows "Done" (**Must**)
- [ ] Thank-you appears on the volunteer's screen
- [ ] "Say hello?" prompt with one tap
- [ ] Circle gaps with an "invite someone" prompt (no real invite)
- [ ] Signup form only if time
