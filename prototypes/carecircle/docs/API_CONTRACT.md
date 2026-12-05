# API contract

All endpoints use the `/api` prefix. Except for health and demo user discovery, send `X-Demo-User: gerald` or `X-Demo-User: nikki`. HTML audio can use `?as=gerald` or `?as=nikki` on the voice route because native audio elements cannot add custom headers. These fictional role markers provide demo scoping. They are intentionally selectable by any visitor with access.

Shared entities are in `shared/domain.ts`. Zod validates inputs. Errors return `{error: string}` and may include validation field paths. Statuses include 400 for invalid input, 401 for a missing role, 403 for forbidden actions, 404 for missing resources, 409 for state conflicts, and 413 or 415 for invalid audio uploads.

| Method and path | Input and scope |
|---|---|
| GET /health, /demo-users | Health or role discovery |
| GET /state | Role-scoped Snapshot. Client polls every four seconds while open. |
| PATCH /preferences | Partial UserPreferences |
| GET, PUT /capabilities | Nikki. Put the full CarerCapabilities object. |
| PUT /onboarding | Nikki. `{profile: CarerCapabilities, notifications: boolean}`. Saves both together. |
| PATCH /availability | Nikki. `{available: boolean}` |
| GET /circle | Agreed connections |
| GET /requests, /requests/:id | Role-scoped request list or detail |
| POST /requests | Gerald. RequestInput with UUID clientId for safe retries. |
| POST /requests/:id/accept | Nikki. `{time: string}` |
| POST /requests/:id/decline | Nikki. No reason required. |
| PATCH /requests/:id/status | `{action: 'arrange' \| 'another-time' \| 'complete' \| 'cancel', time?: string}` |
| GET /notifications | Role notifications and due reminders |
| PATCH /notifications/read | `{id?: string}`. Omit id to mark all read. |
| GET /conversations | Eligible Gerald–Nikki conversation |
| PATCH /messages/read | Marks incoming messages read |
| POST /messages/text | `{text: string, clientId: UUID}` |
| POST /messages/voice | Multipart audio, duration in seconds, clientId UUID, consent=yes. Max 8 MiB and 180 seconds. |
| GET /voice/:id | Audio for conversation participants |
| POST /check-in | Gerald. `{feeling: 'Good' \| 'Okay' \| 'Not great' \| 'Skipped'}` |
| PATCH /reminder | Nikki. `{action: 'weekly' \| 'fortnightly' \| 'off' \| 'later' \| 'dismiss'}` |
| POST /safety | `{action: 'block' \| 'unblock' \| 'report', reason?: string}` |
| POST /reset | Resets both demo roles and deletes audio. |

## Request state

Creating a request records it and runs the deterministic matcher, then persists **notified** if eligible candidates exist or **unresolved** otherwise. The interface explains receipt and matching as stages. **Notified → accepted** reserves a single carer and a proposed time atomically. **Accepted → arranged** requires Gerald’s confirmation. A new time takes a confirmed arrangement back to **accepted**. A carer proposing a new time preserves the existing assignment. A participant can mark an **arranged** interaction **completed**. Gerald may **cancel** an open request. When Nikki cancels an offer or arrangement, matching reruns and Nikki is removed from the candidate pool for that request.

**Pending**, **matching**, **expired** and **failed** have shared labels and presentation support. A replacement asynchronous matching service can use them as persisted stages with corresponding guarded transitions. Demo matching is synchronous and there is no automatic expiry job.

`BEGIN IMMEDIATE` locks the SQLite writer before reading assignment state to handle simultaneous offers and retries across threads or instances sharing the same database. The transaction also includes notifications. Uploaded audio and message metadata commit together.

## Adaptive accessibility

`GET /state` also includes the current role’s `accessibility` object. See [Adaptive accessibility](ADAPTIVE_ACCESSIBILITY.md) for field types and backwards compatibility.

| Method and path | Input and scope |
|---|---|
| PATCH /preferences | Existing preference fields plus adaptive keys. Adaptive keys are saved as manual overrides. |
| PUT /accessibility | Gerald may send `{action:'confirm', needs, overrides, useDefaults?}` or `{action:'skip'}`. Both roles may send `{action:'reset'}` for their own role. Returns `{preferences, accessibility}`. |

Profiles stay in the role-scoped metadata response. Public contact cards, requests, matching and notifications keep their existing payloads.

`PUT /elder-profile` accepts `{name: string}` for the fictional receiving role. It saves the display name on the existing SQLite demo record and preserves the role ID, messages and requests. Reset restores the seeded name.
