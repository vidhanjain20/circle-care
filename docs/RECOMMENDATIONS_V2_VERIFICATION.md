# Recommendations V2 verification

Verified locally on 5 December 2026.
Publication branch: `maron/recommendation-engine`.
Synchronised base: `cb5d21148bb5b3cfc66abea7bd931e881a3a8121` from `origin/main`.
Original implementation: `09554d1`, preserved on local `feature/recommendations-v2`.
Rebased implementation: `d7c8926`.
Runtime: bundled Node 24.22.3.
Publication targets only the feature branch and a draft pull request.
No merge, main-branch push, deployment, or external notification is authorised.

## Executed checks

| Command | Result |
| --- | --- |
| `npm ci` | Passed; locked dependencies preserved; audit reported zero vulnerabilities |
| `npm test` | 93 tests passed across 5 files; zero failures |
| `npx tsc --noEmit` | Passed |
| `npm run lint` | Passed |
| `npm run build` | Default production build passed; all existing routes compiled |
| `npm test -- tests/matching.test.ts --reporter=verbose` | 12 legacy tests passed |
| `node scripts/recommendations-demo.mjs` | Passed; generated all five synthetic scenarios |
| `git diff --check` | Passed |
| Built-app API smoke test | Milk ranking, acceptance, completion, and remote call passed |
| Built-app screen HTTP checks | `/elder`, `/family`, `/network`, and `/v/nikki` returned 200 |

Tests by responsibility:

- Legacy matching and cascade: 12.
- Recommendation modes, eligibility, interpretation, monitoring, and coverage: 27.
- Consent lifecycle, capacity, commands, notifications, and privacy: 28.
- Complete demonstration and measurement assertions: 1.
- Existing parser tests from synchronised `main`: 25.

Our implementation contributes 68 tests. The combined branch executes 93 tests.
The original checkout at `07cec2e` had no tests. Its matching and contact functions were stubs.
The latest `main` adds 25 parser tests, which remain unchanged and pass with the engine.
The first regression run failed on those missing behaviours before implementation.
Review findings were reproduced with failing tests before fixes.

## Demonstration observations

Observation window: 5 December 2026, 12:00–14:00 UTC.
All measurements below use fictional records and an advanced fake clock.

| Scenario | Observed result |
| --- | --- |
| Meal preparation | Nikki reserved at 10 seconds; Gerald confirmed at 25 seconds; support completed |
| Monitoring | One optional meal-support proposal; zero helper invitations |
| Companionship | Sam ranks first among eligible peers; gardening and walking explain common interests |
| Meal coverage | 1 structural, 1 available, and 1 contactable helper; a planning gap is reported |
| Competing responses | 1 successful acceptance, 1 version conflict, and exactly 1 confirmed assignment |

Meal-scenario measurements:

- Approval to mutual confirmation: 25,000 milliseconds for 1 confirmed request.
- Match rate: 1 confirmed match / 1 approved, non-cancelled request in the window.
- Completion rate: 1 completion / 1 confirmed task due in the window.
- Consent, permission, public-projection, and duplicate-assignment failures: 0 in these scenarios.

The full harness reports notification counts, pending cases, cancellations, expiry, and coverage by task.
The generated local report is `build/recommendations-demo.json`. Build output is ignored by Git.
Synthetic outcomes are not evidence of real-world response times or care outcomes.

## Independent review

An independent read-only review identified and reproduced these issues:

- Final confirmation retained an old travel buffer after a changed travel estimate.
- Explicit activity refusals did not exclude that activity from a specific request.
- Missing distance and temporary reservations could prematurely exhaust the candidate pool.
- Completion released return-travel occupancy before the booking ended.
- Prototype-property request IDs could throw instead of returning not found.

Each issue has a regression test and a fix.
The follow-up review also found combined missing distance and expiring capacity.
That combined case now has a parameterised regression test.
Required departure time is also checked before outreach, reservation, and confirmation.

## Environment and integration limits

The system Node 18 is too old for the repository's Vitest and Next.js versions.
Locked dependencies were installed using bundled Node 24. No package versions or lockfile changed.

During the earlier isolated build, default `npm run build` failed while Turbopack attempted to bind a CSS build-worker port.
The error was `Operation not permitted (os error 1)` in unchanged `app/globals.css` processing.
The bundled `--webpack` option completed successfully at that stage.
After synchronisation and a clean install, the required default build passed with local worker permission.
No check remains failed on the publication branch.

Shared screens, parser, API routes, seed, shared types, and store remain unchanged.
V2 behaviour runs in the engine and harness. Shared application integration remains with the named owners.
See `RECOMMENDATIONS_V2_HANDOFF.md` for the exact changes each owner needs.
No browser UI claim is made for the isolated engine.

## Publication scope review

The target branch was absent when inspected. The local working tree was clean.
The unpublished implementation was rebased onto `origin/main` without conflicts.
The original feature branch and commit remain preserved.
Engine code and tests match the preserved implementation after rebase.

Our diff contains only matching code, separate V2 modules, tests, the harness, and documentation.
The parser, screens, API routes, shared types, seed, store, package file, and lockfile match `origin/main`.
The built-app API test confirmed the original milk scores: Nikki 89.5, Sam 75, and Lee 52.5.
It confirmed legacy acceptance, completion, and Priya first for a call.
The local server was started without an API key. Demo data was reset after the smoke test.

A tracked-file review found no credential patterns, environment files, generated outputs, or prohibited paths in our diff.
Fixtures and observations are explicitly synthetic. No real personal data or raw monitoring data was added.
The final staged documentation diff was reviewed before committing.
