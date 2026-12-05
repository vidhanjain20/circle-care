# Matching engine: team brief compared with the PRD

Source: "Volunteer matchmaking engine", high-level build prompt v0.1, 5 December 2026 (team brainstorm). It says its tiers and weights are placeholders, with detailed algorithms and schemas to follow.

**For today, [PRD.md](../PRD.md) section 4 is what we build.** Change that only if the team agrees.

## The flow in the brief

Manual request or consented check-in → AI interprets need → mandatory eligibility filter (consent, permissions, skills, availability, distance) → request-specific ranking with explanations → notify top 1–3 → accepted: assign, complete, feedback; declined or timed out: next candidates, then escalate.

## Already covered

In the design. For what is actually built, see the status table in [README.md](../README.md).

| Brief | In Circle |
|---|---|
| Manual and automated requests share one contract | `/elder` requests; "I'd like company" check-in creates a request |
| Deterministic scoring with explanations | `rank` returns a score and reasons for everyone |
| Notify top 1–3; retry; escalate | Waves of 3, 60 s widening, family coordinator alert |
| Distance irrelevant for remote calls | `call` has no distance limit |
| Collect feedback; use history | Thank-you; `lastAskedAt` and `lastContactAt` |
| Synthetic profiles, simulated notifications | Fictional seed data, in-app invites |
| No emergency response, no camera monitoring | Circle is not an emergency service; camera is a future slide only |

## Differences: team decides

| Topic | Brief | PRD (current) | Suggestion for today |
|---|---|---|---|
| Weights | Trust 30, proximity 25, availability 25, preferences 10, workload 10 | Trust up to 40, proximity 25, availability 20, fairness 15 | Keep PRD. We have no preference data, and the demo scores are checked against it |
| Tier 3 | "Verified" community volunteers | Unchecked volunteers can call and do doorstep errands, not visits | Keep PRD, but say it plainly. Requiring checks for all of T3 removes Lee from the milk demo |
| Clinical tasks | Family status alone never authorises them | Clinical tasks are not built; `health_support` (being there while someone uses their own device) allows T1 | Consistent. Never let `health_support` grow into a clinical task |
| Request fields | Also location, trigger, urgency, duration, mode, required capabilities | `kind`, `title`, `message` | Mode follows from `kind`. Leave the rest for later |
| Volunteer fields | Also travel radius, permissions, preferences, workload | Distance limit by tier, availability, checks, last asked | Leave for later |
| Consent and permissions filter | Mandatory | Older person approves the circle; no per-task permissions | Describe as future work. Do not claim it is built |

## If asked by a judge

"Next we would add per-task permissions, helper preferences, travel radius and urgency." Say these are not built.

## Adding any of it

New fields change `lib/types.ts`: tell the team first, and update the seed data, parser and tests together.
