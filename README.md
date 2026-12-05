# Circle (working name)

**An older person asks once, and the right trusted person says yes.**

Encode Club hackathon · Care track · 5 December 2026 · **Submit by 16:10** (hard deadline 16:30)

Circle is a trusted network around one older person. A request ("I'm out of milk", "I'd like a chat") goes to the few people who are suited, nearby and free. One accepts, and the family can see it got done.

## Read this first

| Document | What it answers |
|---|---|
| [PRD.md](PRD.md) | What we are building and the rules |
| [docs/OPEN-ISSUES.md](docs/OPEN-ISSUES.md) | **What the team must decide before coding** |
| [docs/TEAM.md](docs/TEAM.md) | Who does what, step by step |
| [docs/TECH.md](docs/TECH.md) | Setup, contract, API, matching rules, technical traps |
| [docs/DEMO.md](docs/DEMO.md) | The ideal live demo, setup and fallbacks |
| [docs/pitch.md](docs/pitch.md) | Script, lines and judge questions |

## Do these now

- [ ] **Ask the organisers about team size.** Rules say "Teams of up to four, or hack solo." We have five.
- [ ] **Name Teammate 5**, who owns the repo, API and network screen. Everyone else depends on their scaffold.
- [ ] **Agree the fixes in [OPEN-ISSUES](docs/OPEN-ISSUES.md)** (about 5 minutes).
- [ ] **Do not say NHS Volunteer Responders is running.** It ended on 31 May 2025.

## Who is doing what

| Person | Job | Only edits | Done when |
|---|---|---|---|
| **Teammate 5** (name: ___) | Repo, scaffold, store, API, `/network`, help clock, integration | `lib/types.ts`, `lib/seed.ts`, `lib/store.ts`, `app/api/**`, `app/network/**` | Graph follows state changes |
| **Maron** | Matching rules, scoring, cascade, circle gaps, contact rotation, tests | `lib/match.ts`, `lib/cascade.ts`, `lib/checkin.ts`, tests | Required matching tests pass |
| **Veer** | AI parsing, personalised asks, 999 rule, pitch and demo script | `lib/parse.ts`, `lib/safety.ts`, `docs/pitch.md` | Free text becomes a safe, structured request |
| **Mo** | Older person's screen, voice in and out, check-in, thank-you | `app/elder/**`, `lib/voice.ts` | Gerald can ask, confirm, hear the answer and say thanks |
| **Shelly** | Volunteer and family screens, "say hello", signup form if time | `app/v/**`, `app/family/**` | Accept, decline, done work on a phone |

Veer and Mo pair on the older person's experience. Detailed checklists: [docs/TEAM.md](docs/TEAM.md).

## Timeline

| Time | Checkpoint | Pass means |
|---|---|---|
| 11:55–12:10 | Approve PRD; scaffold, types, seed and stubs pushed | Everyone can clone and run |
| **13:30** | Request → ask → accept works end to end | Keyword parser is fine |
| **14:30** | All Musts merged | Works on a second person's phone |
| **15:00** | Feature freeze | Bug fixes only |
| **15:30** | Three timed rehearsals; backup video recorded | Demo fits in 2:00 |
| **16:10** | Submit | |

**If late, cut in this order:** signup form → circle gaps → `/family` → thank-you → automatic widening → live AI parsing → voice.

## Scope

**Must, by 14:30**
1. Request screen: large buttons plus free text.
2. AI turns text into a structured request (keyword parser as fallback).
3. Matching with visible reasons for who is and is not asked.
4. Volunteer screen on a phone: accept, decline, mark done.
5. Network screen: dashed = asked, solid green = accepted, orange = declined; ruled-out people show why; help clock runs until the first yes.
6. Older person sees "Nikki is coming"; family sees "Done".

**Winning extras, in this order:** voice in and out → thank-you loop → circle gaps.
**Should:** daily check-in, quiet-days prompt, automatic widening. **Could:** volunteer signup.
**Won't:** wearables, camera, fall detection, payments, real SMS, real identity or DBS checks, login, clinical tasks.

## Quick start (after the scaffold is pushed)

```bash
git clone https://github.com/vidhanjain20/circle-care.git && cd circle-care
npm install
cp .env.example .env.local      # add the Anthropic key; never commit this file
npm run dev                     # http://localhost:3000
```

| Screen | URL |
|---|---|
| Older person | `/elder` |
| Volunteer inbox | `/v/nikki`, `/v/sam`, ... |
| Judge screen | `/network` |
| Family | `/family` |

## Team rules

- Only code written today goes in this repo.
- Edit only your own files. Need a change elsewhere? Ask that owner.
- Do not change `lib/types.ts` without telling the team.
- Missing someone else's function? Use a stub with the same signature.
- Small commits. `git pull --rebase` before pushing to `main`.
- Fictional data only. No real names, addresses or API keys in the repo.

## Safety, in one paragraph

Circle is about wellbeing, not diagnosis. Text suggesting an emergency shows **"Call 999"** and skips matching; this is a keyword rule that will not catch everything. Skills and checks shown are fictional demo data. Real vetting is not built.
