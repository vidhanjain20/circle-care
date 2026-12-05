# Circle recommendations V2 handoff

All profiles, observations, capability evidence, actors, deliveries, and results are synthetic.
Scores rank demo options. They are not probabilities, diagnoses, or care-outcome predictions.

## Run locally

Use Node 24. The existing Vitest package requires Node 22.12 or newer on its supported release lines.

```sh
npm ci
npm test
npx tsc --noEmit
npm run build -- --webpack
node scripts/recommendations-demo.mjs
```

The last command compiles the engine into ignored `build/recommendations/` and runs five scenarios.
The bundled Webpack build passed here. Default Turbopack compilation hit a local worker-port restriction.
No API key is needed. No messages, payments, camera feeds, or wearable feeds are sent or received.
The fake clock advances inside `runScenarios()`. Callers also pass `now` into every time-dependent operation.

The demonstration prints:

- Nikki's meal-preparation match after both approvals.
- An optional monitoring proposal with zero helper invitations.
- Sam's companionship ranking and declared shared activities.
- Coverage counts for each task, mode, and support window.
- Competing acceptances with exactly one reservation and one confirmed assignment.
- Eligibility decisions, score components, state transitions, simulated notification intents, and measurements.

Run only the demonstration's assertions with:

```sh
npm test -- tests/recommendations-scenarios.test.ts --reporter=verbose
```

## What runs where

| Behaviour | Shared application | Separate V2 engine and harness |
| --- | --- | --- |
| Original ranking and matching | Implemented through existing signatures | Tested for compatibility |
| Original cascade | Immediate acceptance remains | Separate reservation lifecycle |
| Circle gaps and contact interval | Callable through existing functions | Rich coverage and unknown-history records |
| Request interpretation | Existing team parser remains unchanged | Synthetic keyword adapter requests confirmation |
| Monitoring | No new API integration | Mock derived observations produce optional proposals |
| Reciprocal preferences and activities | No shared screen integration | Implemented |
| Task capabilities and pair permissions | No legacy contract migration | Implemented |
| Mutual approval and private address view | Legacy routes remain unchanged | Implemented |
| Quiet hours, limits, and deduplication | No legacy route migration | Implemented for V2 notification intents |

Do not send a V2 monitoring proposal to `POST /api/checkins` or `POST /api/requests`.
Those legacy routes can dispatch immediately.
Do not map `reserved_pending_elder` to legacy `accepted`.
The isolated tests do not prove that shared interfaces implement V2.

## Files and operations

| File | Responsibility |
| --- | --- |
| `lib/match.ts`, `lib/checkin.ts`, `lib/cascade.ts` | Existing signatures and original PRD rules |
| `lib/recommendations/contracts.ts` | Zod schemas, task catalogue, interpretation adapter, demo configuration |
| `lib/recommendations/recommend.ts` | Shared eligibility, notification controls, request and companionship scores, coverage |
| `lib/recommendations/checkins.ts` | Optional proposals, provenance, contact intervals, helper queue sorting |
| `lib/recommendations/lifecycle.ts` | Atomic commands, approvals, reservations, intents, privacy views, proposal actions |
| `lib/recommendations/fixtures.ts` | Independent fictional V2 data; unchanged team seed |
| `lib/recommendations/scenarios.ts` | Fake-clock scenarios and record-derived measurements |
| `scripts/recommendations-demo.mjs` | Standalone, key-free demonstration command |
| `docs/RECOMMENDATIONS_V2_VERIFICATION.md` | Executed checks, actual test count, and observed limits |
| `tests/matching.test.ts` | Legacy regression scenarios |
| `tests/recommendations.test.ts` | Four-mode rules and external boundaries |
| `tests/recommendations-lifecycle.test.ts` | Consent, race, capacity, expiry, notifications, and privacy |
| `tests/recommendations-scenarios.test.ts` | Complete demonstration and metrics assertions |

Public operations:

```ts
recommendHelpers(context, request, now)
recommendCompanions(context, request, now)
suggestCheckins(context, now)
approvedCheckinQueue(approvedItems)
assessCircleCoverage(context, elderId, timeWindow, now)
interpretSupport({ text })
createMatchStore(context, requests, privateAddresses?)
applyMatchCommand(store, command, now)
applySuggestionAction(store, action, now)
publicMatchState(store)
confirmedAddress(store, simulatedActor, requestId)
measureScenarios(store, observationWindow)
```

Times use UTC epoch milliseconds. Durations use minutes. Distances use kilometres.
Contracts reject invalid values. Optional fields preserve unknown data where supported.
Relationships use `(elderId, helperId)`. Membership in another circle gives no permissions here.
Evidence requires an exact task, verified status, an unexpired record, and `simulated: true`.
A home-visit permission never substitutes for personal-care capability.
`self_device_support` means being present while the older person uses their own device.
Clinical procedures and medication administration are outside the catalogue.

Every candidate appears in recommendation results, including excluded candidates.
`eligibility`, `reasons`, and `missingInformation` explain exclusions or review needs.
`invitationReady` is separate from task eligibility.
Unknown travel time permits only provisional ranking. It never permits dispatch.
The task catalogue is controlled by code. Parser text cannot reduce its requirements.

## Commands and consent

Each command supplies `requestId`, `revision`, `expectedVersion`, `idempotencyKey`, and a simulated actor.
`revision` identifies the support plan. `version` identifies a state update.
Reuse the exact command when retrying. A replay returns no new notification intents.
Reusing its key for a different command fails.

```text
awaiting_request_approval -> recruiting -> reserved_pending_elder -> matched -> completed
```

The contract also represents draft, clarification, review, cancelled, expired, and unfilled outcomes.
`interpretSupport` returns clarification or out-of-scope results before a typed request is created.
Create separate confirmed requests for multiple tasks.

The older person uses `approve_request` after reviewing the task, mode, duration, and window.
A monitoring proposal does not supply approval.
`accept` creates one reservation and a helper approval for the exact plan.
`confirm` rechecks request consent, capability, permissions, timing, and capacity.
The capacity check excludes only this offer's own reservation.
Other helpers see Covered only after confirmation.

`reject` releases capacity and excludes that helper only for this request.
`extend` gives the older person another bounded reservation hold, up to the request deadline.
`revise` withdraws old approvals and requires new request consent.
`cancel` withdraws consent, releases capacity, and cancels delivered invitations.
Helper `decline` can withdraw a provisional offer.
`tick` handles deadlines and widening. It never sends another wave while a reservation exists.
`complete` records confirmed contact. An invitation or a decline does not count as contact.
`feedback` records a pair preference or activity-only preference for later recommendations.

`applySuggestionAction` supports deliver, Not now, Change suggestion, and Pause suggestions.
It never invites a helper. Change suggestion returns the task for an editable request-confirmation interface.

The store uses synchronous copy-then-commit commands in one process.
All requests that share helpers must use the same store.
Independent stores and processes do not share reservations.
Actor checks demonstrate ownership rules. They are not authentication.
Production authentication, durable storage, and distributed transactions remain outside this prototype.

## Notification defaults and rationale

| Setting | Default | Demo rationale |
| --- | --- | --- |
| Wave | At most 3 helpers in relationship priority | Limit outreach |
| Widening | 60 seconds after actual dispatch | Show fallback during a demo |
| Reservation | 120 seconds with extension | Allow the older person to review an offer |
| Request deadline | Explicit; 10 minutes in fixtures | Keep scenarios bounded |
| Overlap | 1 task per helper, including reservations | Prevent double booking |
| Support budget | 120 minutes per helper per local day | Bound workload; helper can change it |
| Invitations | At most 5 per helper per local day | Bound notifications |
| Proactive reminders | At most 2 per helper per local day | Bound optional reminders |
| Pair reminder gaps | 24 / 48 / 168 hours for priorities 1 / 2 / 3 | Avoid repeated unsolicited contact |
| Unsolicited proposals | At most 1 per 48 hours | Avoid repeated prompts |
| Quiet hours | 20:00 to 08:00, recipient timezone | Respect recipient preferences |
| Default timezone | Europe/London | Match the demonstration context |
| Invitation rotation | 72 hours | Deterministic, capped demo rotation |
| Travel estimate freshness | 24 hours | Keep stale estimates from authorising an invitation |
| Monitoring coverage | At least 0.8 | Demonstrate a coverage requirement, not a health threshold |
| Contact prompt | 3 days since confirmed recorded contact | Demonstrate an optional check-in rule |
| Coverage target | 3 available helpers | Demonstrate a planning gap |
| Dependence | At least 60% after 5 completions | Avoid percentages from tiny histories |
| Request weights | 40% travel, 30% mutual preference, 20% rotation, 10% spare capacity | Supplied prototype policy |
| Companionship weights | 50% interests, 25% communication, 15% feedback, 10% rotation | Supplied prototype policy |

These values live in `policy` in `contracts.ts`. Task travel limits live in the adjacent catalogue.
Recipient settings can tighten notification limits and quiet hours.
Minimum reminder gaps include the pair's last invitation or reminder.
Delivery intents are treated as delivered by the synthetic harness only.
A real adapter must acknowledge actual delivery before recording it in notification history.
No reminder is required merely because its minimum interval elapsed.
Coordinator updates require sharing permission and recipient notification permission.
They are deduplicated by request, revision, recipient, and state transition.
The prototype emits small status updates. A production routine-update digest remains an adapter responsibility.

## Owner integration checklist

| Owner | Smallest integration change |
| --- | --- |
| Mo: request screen | Confirm the interpreted task, mode, duration, and window before `approve_request` |
| Mo: elder offer screen | Show helper identity, relationship, capability evidence, plan, and reservation expiry |
| Mo: accessible controls | Use large Agree, Choose someone else, Cancel, and Extend offer buttons; support keyboard and voice adapters |
| Shelly: volunteer screen | Show provisional offer after `accept`; show confirmed assignment only after `matched` |
| Shelly: family screen | Show coverage counts and suggestions; never add contacts automatically |
| Teammate 5: API/store | Keep V2 separate; add revision checks, one shared reservation store, and actual delivery timestamps |
| Teammate 5: address response | Use the authorised confirmed-helper view; never include addresses in public state or a reservation response |
| Teammate 5: polling/timers | Send `tick` with current version and unique command key; avoid duplicate dispatch during polling |
| Teammate 5: contact history | Store confirmed contacts and completions separately from messages, declines, and invitations |
| Veer: parser adapter | Validate V2 parser output; preserve explicit task codes and catalogue requirements; confirm separate tasks |
| Monitoring owner | Submit only consented derived features with provenance, coverage, expiry, and simulated status |

Do not change shared meanings until every consumer supports them.
Public projection is not authorisation. Apply request and viewer ownership checks in the real API.
Never serialise the internal store, private address map, observation payloads, or approvals directly.

## Legacy guards

The following signatures remain unchanged:

```ts
rank(people, kind, now)
circleGaps(people)
daysSinceContact(people, now)
nextWave(request, now)
respond(request, personId, answer, now)
waveExpired(request, now, timeoutMs)
```

Unknown legacy contact history returns `Number.NaN`.
Screens must use `Number.isFinite` before displaying a number.
JSON adapters must convert the sentinel to `{ days: null, reason: "NO_CONFIRMED_CONTACT" }`.
Unchanged screens and routes do not implement these guards yet.
Never display unknown history as zero days.
Legacy wave deadlines retain request-relative timing because the shared Invite type lacks dispatch timestamps.
V2 uses actual dispatch times.

## Measurements and verification

Each measurement reports its numerator, denominator, and observation window.
Confirmation time runs from request approval to mutual confirmation.
The match-rate denominator excludes cancelled requests and labels them separately.
Completion measures include only confirmed tasks due in the observation window.
Pending, awaiting approval, cancelled, expired, and unfilled cases remain separate.
Notification counts come from delivery records. Coverage reports include each task and time window.
Safety checks inspect consent, permissions, public projections, and duplicate bookings.
They assess the supplied scenarios, not unseen production traffic.

See `docs/RECOMMENDATIONS_V2_VERIFICATION.md` for executed commands and actual results.
