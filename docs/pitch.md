# Pitch

## The lines that matter

- **Open:** "Gerald doesn't need another app. He needs one person to say yes."
- **Promise:** "An older person asks once, and the right trusted person says yes."
- **Close:** "Ask once. Someone you trust says yes."

## Two-minute script

| Time | Say |
|---|---|
| 0:00 | "Gerald is 80. His daughter lives 260 kilometres away. He doesn't need another app. He needs one person to say yes. Would you be his neighbour, Nikki?" |
| 0:15 | (Gerald speaks.) "The clock is running. His daughter Priya is ruled out, she's too far to fetch milk, and you can see why for everyone. The three best people are asked." |
| 0:35 | "Sam can't. Nikki, that's you." (Judge accepts.) "There's the yes." |
| 0:50 | (Let Gerald's screen speak. Say nothing.) |
| 1:00 | "When it's done, Gerald says thank you, and it reaches the person who helped." |
| 1:15 | "Now he wants a chat. Same people, different answer: Priya is first." |
| 1:30 | "Circle also notices quiet. Sam hasn't checked on Gerald for six days. And it shows the family the gap: only two people can visit Gerald today." |
| 1:45 | "Later, and only if Gerald opts in, sensing could help. Not built, not today. Ask once. Someone you trust says yes." |

## Fallback lines (real matching, `/v` and `/family` are now merged)

Use this version for any piece that is not merged by the 15:00 freeze.

| If this is missing | Do and say instead |
|---|---|
| Real matching (`lib/match.ts`) | Ask for **a chat**, not milk (Priya must not appear as a milk runner). Do not say "ruled out because she's too far" or "fixed, testable rule". Say: "These are the people he knows, and who is being asked." |
| Volunteer screen (`/v`) | The judge says "yes" aloud; a teammate runs `node scripts/answer.mjs nikki yes`. Say: "My teammate is answering for Nikki." Never imply the judge's phone did it. |
| Family screen, circle gaps, quiet prompt | Stop after the thank-you or the chat request, then go to the closing line. |

About the web on `/network`: it is a replay of how fixed rules chose who to ask, shown after the decision is made. Say "watch how Circle worked it out", never "the AI is searching". It takes about ten seconds; press Esc to skip. Gerald's photo is a generated picture of a fictional person.

## Offered visits (new)

"Asking is the hardest part. So after a quiet week, someone can offer first. Gerald is never told it is because he might be lonely, and he can say not today." Say the quiet week is **simulated**: nothing is monitored.

## Why it matters

Help and company depend on someone remembering to ask, or one relative organising everyone. Age UK estimates 1.2 million older people will be lonely this festive season ([reported 4 Dec 2026](https://socialcare.today/2026/12/04/880000-older-people-wont-speak-to-anyone-on-christmas-day/)).

## What is different

Neighbour help matching already exists. We did not invent it. Our angle:

1. The person's **own circle first**.
2. Matching that **explains itself**: every person has a reason.
3. **Automatic widening** when nobody answers.
4. Check-ins **steered to whoever has had least contact**. *(Only say this if it is built.)*

## How it works, in 20 seconds

*Only say the second sentence once real matching is merged.*

"Claude turns what Gerald says into a structured request. Who gets asked is **not** decided by AI: it is a fixed, testable rule on trust, distance, availability and fairness, so we can show the reason for every person."

## Why a startup (ideas, not results)

- Circle gaps give families a reason to invite more people.
- Possible buyers to test: families, councils, care providers, community charities. We have not spoken to them, so do not claim demand or pricing.

## Judge questions

| Question | Answer |
|---|---|
| Strangers in homes? | Circle first. Home visits need family, a known contact or a checked volunteer. Real vetting is not built. |
| Who else does this? | Hoplr and Age UK Good Neighbours. NHS Volunteer Responders ran a national version until May 2025. Our angle is the person's own circle, explained matching and widening. |
| How do you measure impact? | In a pilot: time to first yes, share of requests filled, days between contacts. We have no results yet. |
| Is that response time real? | No. The clock is a demo measurement. |
| What if it's an emergency? | Circle is not an emergency service and does not detect emergencies. That is outside this prototype. |
| What if the AI gets it wrong? | Typed and spoken requests are confirmed before sending, AI output is checked against a schema, and there is a keyword fallback. |
| What if nobody answers? | When a whole wave declines or a minute passes, the next three are asked; if nobody is left, the family coordinator is alerted. |
| Does it give medical advice? | No diagnosis. If he mentions shaking or dizziness, helpers see a fixed general note on possible causes and when to get help. Real use would need consent and clinical review. |
| Privacy? | The server returns the exact address only to whoever accepts. Approving who is in the circle is designed but not built. This demo has no login and uses fictional data. |
| What if he won't use a screen? | He can talk to it, and family can ask on his behalf. |

## Never say

- That we invented neighbour matching.
- That NHS Volunteer Responders is still running.
- That DBS or identity checks are real. All skills and checks are fictional demo data.
- That it detects falls, diagnoses, or scores loneliness.
- That we have users, results or real response times.
- That helpers see Gerald's "My details" profile. It stays on his device.
- Anything about a feature that was cut. **Re-read this page after the 15:00 freeze.**
