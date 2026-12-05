# Decide before coding

Found while checking the PRD. Each has a recommended fix. **Tick it once the team agrees.** The other docs assume the recommended fix; if you choose differently, update them.

## A. Facts

- [ ] **NHS Volunteer Responders has ended.** The PRD lists it as an existing service. The NHS and Care Volunteer Responders programme's last day was **31 May 2025** ([programme site](https://nhscarevolunteerresponders.org/home), [Hansard debate](https://hansard.parliament.uk/Commons/2025-05-19/debates/3C9707A8-7619-43FC-98D5-78B53DF1DA37/NHSAndCareVolunteerRespondersService)). Checked through web search results.
  **Fix:** name Hoplr and Age UK Good Neighbours only. If asked about NHS Volunteer Responders, say it ended in 2025.
- [ ] **Age UK figure.** "1.2 million older people will be lonely this festive season" is reported by [Social Care Today, 4 Dec 2026](https://socialcare.today/2026/12/04/880000-older-people-wont-speak-to-anyone-on-christmas-day/). We did **not** find the original press release or confirm its 1 Dec date.
  **Fix:** say "Age UK estimates" and do not quote a release date unless someone opens the release. Do not mix it up with the 1.4 million ("most isolating time") figure in the same article.
- [ ] **Team size** is five; the rules say up to four. Ask the organisers.
- [ ] **Judging criteria** for this event are unconfirmed. Ask.

## B. These can break the demo

- [ ] **The 20 s timeout can expire the judge's invite.** The request lands at 0:15 and the judge accepts at about 0:35, which is already 20 s.
  **Fix:** make the timeout a constant, set it to **60 s** for the demo, and let people from earlier waves still accept after a new wave starts.
- [ ] **The quiet-days prompt disappears.** Nikki completes the milk errand at 1:00, so "days since *anyone* checked on Gerald" becomes 0 before the 1:30 beat.
  **Fix:** word it per volunteer, "It's been 6 days since **you** checked on Gerald", and show it on **Sam's** screen. Call `daysSinceContact([sam], now)`; the signature does not change. A decline does not count as contact.
- [ ] **The seed table has no availability.** With everyone available, four people can visit, not two.
  **Fix:** seed `ade` and `jo` with `available: false`; everyone else `true`. Seed `sam.lastContactAt` to 6 days ago, nobody more recent, and no `lastAskedAt`. Results:

  | Beat | Asked first | Why |
  |---|---|---|
  | Milk (`errand`) | Nikki 89.5, Sam 75, Lee 52.5 | Priya too far; Ade and Jo not available |
  | Chat (`call`), after milk | Priya 100, then Nikki 75, Sam 75 | Others were asked recently |
  | Visit gap | Only Nikki and Sam | Lee not checked; Priya too far |

  Side effects: if all three decline the milk request there is no second errand wave, so it goes straight to the family coordinator. `health_support` has nobody available, so `circleGaps` may also warn about it.

## C. Gaps in the contract (Teammate 5 + owner, agree early)

- [ ] **Cascade has no function signatures.** Proposal for `lib/cascade.ts` (Maron + Teammate 5):
  ```ts
  nextWave(request: HelpRequest, now: number): string[]   // ids to ask next; [] = nobody left
  respond(request: HelpRequest, personId: string, answer: "yes" | "no", now: number): { ok: boolean; request: HelpRequest }
  waveExpired(request: HelpRequest, now: number, timeoutMs: number): boolean
  ```
- [ ] **Unclear text and the daily limit have no API response.** Proposal: if `needsClarification` is set, return `{ needsClarification }` and create nothing. On the 6th request, return HTTP 429 with `{ error }`. (Veer + Mo + Teammate 5)
- [ ] **"Exact address only to the accepter" has nowhere to live.** No type has an address, and `GET /api/state` goes to every screen.
  **Fix:** keep a fictional address in a server-only constant, outside `State`, and return `{ address }` from `/respond` to the person who accepted. With no login this is a demo of the idea, not real access control. (Teammate 5 + Shelly)
- [ ] **"Urgent text creates no request"** spans two owners. Veer tests `isEmergency`; Teammate 5 calls it in `POST /api/requests` **before** parsing and returns `{ emergency: true }`.
- [ ] **"A no widens the circle"** is not quite the cascade rule: widening happens when **all** of a wave decline, or on timeout. Say it that way to judges.
