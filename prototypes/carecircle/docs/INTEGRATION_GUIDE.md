# Team integration guide

## Request submission

Replace the UI in `frontend/src/features/RequestForm.tsx`. The route adapter passes `submit(input): Promise<CareRequest>` and an optional initial category. Use `RequestInput` in `shared/domain.ts` with `category`, a short optional description represented as an empty string when omitted, and a unique `clientId`. Preserve the identifier when retrying the same submission. The default adapter posts to `POST /api/requests`. The response includes the request ID for navigating to `/requests/:id`.

Interpretation output can be adapted to these input fields. Extend the shared type and schema together if adding structured schedule or support details. Keep sensitive intake material out of cards and notifications unless the recipient is permitted to see it.

## Matchmaking

Implement `MatchmakingService.recommend(request, candidates): PersonId[]` in `backend/src/matchmaking/`, then pass it to `createApp(databasePath, service)` in `backend/src/main.ts`. `refreshMatches` in `backend/src/app.ts` screens for consent, blocks, opted-in availability and declines before calling the service, and rejects returned IDs outside that permitted set. The demo service additionally filters by activity and remote/in-person preference, then ranks by known relationship. It stores typical schedules and radius for the future integration. No precise address or live location is collected.

Keep selection separate from assignment. The accepted state and notification are written atomically by the request route. For asynchronous matching, publish a candidate update only after checking the current request version and lifecycle state. Extend tests for stale responses and simultaneous acceptances before enabling it.

## Production integration

Replace demo-role selection with authenticated sessions, independently verified relationships and scoped media access. Add retention controls, audit trails, operational safeguarding, a real report workflow, notification scheduling and participant consent management. Professional verification needs a separate evidence process. Complete a security, privacy and accessibility review before use with real people.

For adapting the team’s independently developed Next.js request form, see [Adaptive accessibility](ADAPTIVE_ACCESSIBILITY.md#team-repository-reference). The shared recommendation rules are UI and framework independent.
