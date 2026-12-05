# Circle recommendations V2 implementation plan

> Use inline execution and test-driven development. Review the complete change before delivery.

**Goal:** Build the four recommendation modes and mutual approval from the supplied Circle prototype brief.

**Architecture:** Keep the existing application contracts. Add validated, deterministic V2 functions and a synchronous command store. Return notification intents instead of sending messages.

**Stack:** Existing TypeScript, Zod, Vitest, and Next.js versions. Use Node 24 for this checkout.

**Spec:** Circle_Codex_Prototype_Build_Prompt.pdf, supplied by Maron on 5 December 2026.

## Constraints and decisions

- Work in the fresh local checkout on `feature/recommendations-v2`. Do not push.
- Edit matching-owned code, separate V2 modules, tests, and handoff documentation.
- Preserve shared types, parser, seed, screens, routes, and installed package versions.
- Build the independent engine and harness. Document shared application integration separately.
- Validate external objects with Zod. Pass epoch-millisecond time explicitly.
- Use synthetic data, fictional capability evidence, and simulated actor identity.
- Keep exact addresses outside public state. Release them only after mutual confirmation.
- Use one synchronous in-memory command transaction. Do not claim distributed safety.
- Retain raw precision for sorting. Explain every excluded candidate.

## Review focus

- Stale revisions, duplicate commands, and concurrent responses must not double-book helpers.
- Missing travel evidence must defer invitations without pretending a helper is ineligible.
- Quiet hours and daily notification caps must not declare a deferred pool exhausted.
- Feedback, permissions, and trust must remain scoped to the elder-helper pair.
- Unknown history and incomplete monitoring must remain unknown.

## Task 1: Legacy compatibility

Files: `lib/match.ts`, `lib/checkin.ts`, `lib/cascade.ts`, `tests/matching.test.ts`.

- [x] Write and run tests for milk scores 89.5/75/52.5, remote family, visit rules, health support, contact history, and cascade.
- [x] Implement unchanged function signatures. Use NaN for unknown legacy contact history.
- [x] Run the complete test suite.

## Task 2: V2 recommendations

Files: `lib/recommendations/contracts.ts`, `recommend.ts`, `checkins.ts`, `fixtures.ts`, `tests/recommendations.test.ts`.

Interfaces: `recommendHelpers(context, request, now)`, `recommendCompanions(context, request, now)`, `suggestCheckins(context, now)`, `assessCircleCoverage(context, elderId, timeWindow, now)`.

- [x] Write failing tests for eligibility, pair relationships, scores, travel, consented observations, feedback, and three coverage counts.
- [x] Add task catalogue, configuration, Zod contracts, and synthetic fixtures.
- [x] Implement the four modes without mutating inputs.
- [x] Run tests and type checks.

## Task 3: Mutual approval and notifications

Files: `lib/recommendations/lifecycle.ts`, `tests/recommendations-lifecycle.test.ts`.

Interfaces: `createMatchStore(context, requests)`, `applyMatchCommand(store, command, now)`, `publicMatchState(store)`, `confirmedAddress(store, actor, requestId)`.

- [x] Write failing tests for request approval, reservation, elder confirmation, stale commands, rejection, expiry, capacity, caps, and privacy.
- [x] Add synchronous version checks, idempotency, approval snapshots, reservations, delivery intents, and actual dispatch timestamps.
- [x] Recheck eligibility at dispatch, reservation, and confirmation.
- [x] Run the complete suite.

## Task 4: Demonstration and handoff

Files: `lib/recommendations/scenarios.ts`, `tests/recommendations-scenarios.test.ts`, `docs/RECOMMENDATIONS_V2_HANDOFF.md`.

- [x] Build an executable fake-clock scenario harness for all four modes and competing responses.
- [x] Print score components, reasons, transitions, intents, and metrics with explicit denominators and windows.
- [x] Document configuration rationale and each owner's smallest integration change.
- [x] Run all tests, TypeScript checks, and the project build. Record the actual test count.
- [x] Review the full affected flow. Leave all work local for the requested later push.
