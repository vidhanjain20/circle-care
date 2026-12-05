# Recommendations V2 verification

Verified locally on 5 December 2026.
Branch: `feature/recommendations-v2`.
Base: `07cec2e` from `origin/main`.
Runtime: bundled Node 24.22.3.
No push, pull request, merge, deployment, or external notification was performed.

## Executed checks

| Command | Result |
| --- | --- |
| `npm test` | 68 tests passed across 4 files; zero failures |
| `node node_modules/typescript/bin/tsc --noEmit` | Passed |
| `npm run build -- --webpack` | Production build passed; all existing routes compiled |
| `node scripts/recommendations-demo.mjs` | Passed; generated all five synthetic scenarios |
| `git diff --check` | Passed |

Tests by responsibility:

- Legacy matching and cascade: 12.
- Recommendation modes, eligibility, interpretation, monitoring, and coverage: 27.
- Consent lifecycle, capacity, commands, notifications, and privacy: 28.
- Complete demonstration and measurement assertions: 1.

The repository originally had no tests. Its matching and contact functions were stubs.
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

Default `npm run build` failed while Turbopack attempted to bind a CSS build-worker port.
The error was `Operation not permitted (os error 1)` in unchanged `app/globals.css` processing.
Retrying with the available execution permission had the same result.
Next.js's documented bundled `--webpack` option completed successfully without source configuration changes.

Shared screens, parser, API routes, seed, shared types, and store remain unchanged.
V2 behaviour runs in the engine and harness. Shared application integration remains with the named owners.
See `RECOMMENDATIONS_V2_HANDOFF.md` for the exact changes each owner needs.
No browser UI claim is made for the isolated engine.
