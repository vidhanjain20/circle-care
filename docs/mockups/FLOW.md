# Team flowchart compared with the build (5 Dec)

| Flowchart step | In the app today |
|---|---|
| Check-in, then offer an optional activity | Check-in built (*Good* / *I'd like company*) |
| Monitoring observation | Not built, and on the "Won't" list |
| Voice or manual request | Built |
| Confirm the requested support | Typed and spoken requests are confirmed; the four tiles send at once |
| Filter and rank helpers | **Stub** until Maron's rules land |
| Invite up to three helpers | Built |
| Helper agrees, offer reserved | **Not built:** the first yes is final |
| Older person approves helper and plan | **Not built** (mock-up only) |
| No or offer expires, rank again | **Not built** |
| No suitable helper, coordinator support | Built as the family alert |
| Complete support and record feedback | Built: done and thank-you |

## If the team wants the approval step

It changes the shared contract, so agree it first: a `reserved` request status in `lib/types.ts`; an approve/refuse API route; reserve and release logic in `lib/cascade.ts` (Maron); an approval screen on `/elder` (Mo); a "waiting for Gerald" state on `/v` (Shelly). The address must only be returned after approval.
