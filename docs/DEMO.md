# The ideal live demo (2:00)

Spoken lines are in [pitch.md](pitch.md).

## The stage

| Device | Shows | Who holds it |
|---|---|---|
| Laptop, projected | `/network` large, `/elder` beside it | Presenter + "Gerald" |
| Phone 1 | `/v/nikki` | **The judge** |
| Phone 2 | `/v/sam` | A teammate |
| Spare tab | `/family` | Ready if asked |

Proposed roles (confirm with the team):

| Person | Role in the demo |
|---|---|
| Veer | Presenter: speaks the script, runs reset |
| Mo | Plays Gerald on `/elder` |
| Shelly | Hands the judge Phone 1, shows `/family` |
| Maron | Plays Sam on Phone 2 |
| Fifth teammate | Backup video, and `node scripts/answer.mjs` if a phone fails |

## Run of show

| Time | Action | Judge sees | Shows |
|---|---|---|---|
| 0:00 | Opening line; hand the judge Phone 1 | Gerald's circle in three layers of trust, gently pulsing | Problem |
| 0:15 | Gerald **says** "I'm out of milk", confirms "Send this?" | Help clock starts. The web replays the working-out: Priya ruled out (too far), then Nikki, Sam, Lee pinpointed and asked. **Wait about 10 s** before anyone answers | Voice, glass-box matching |
| 0:35 | Sam taps decline. Judge taps accept | Sam's line orange, Nikki's solid green, clock freezes, Lee "Covered" | The judge is Nikki |
| 0:50 | Wait for the voice | Gerald's screen **says** "Nikki would love to help, and is coming" | Usability |
| 1:00 | Judge taps done. Gerald says thank you | Thank-you appears on the judge's phone | Emotional finish |
| 1:15 | Gerald: "I'd like a chat" | Same circle reshuffles; Priya is first | One circle, two answers |
| 1:30 | Show Sam's phone, then the gap warning | "6 days since you checked on Gerald. Say hello?" and "Only 2 people can visit Gerald today. Invite one more." | Care fit, startup potential |
| 1:45 | Future slide (opt-in sensing), closing line | | Vision |

## Optional: someone reaches out first

Reset, press **Simulate a quiet week** on `/network`, tap yes on the judge's phone, then **Yes, why not** on `/elder`. Say: "Gerald didn't ask. Nikki offered, and he chooses." It is a button standing in for monitoring, so say "simulated".

## If a feature was cut

| Cut | Change |
|---|---|
| Voice | Gerald types; presenter reads the reply |
| Thank-you | Skip to the chat request at 1:00 |
| Circle gaps or quiet prompt | Show only the one that works, or end the demo earlier |
| `/family` | Point at "Done" on `/network` |

## 10 minutes before

- [ ] `git pull`, `npm test`, `npm run build && npm start`
- [ ] Tunnel up; both phones load their page over mobile data
- [ ] `curl -X POST http://localhost:3000/api/reset`
- [ ] Chrome microphone permission already allowed on `/elder`
- [ ] Laptop volume up; speak one test phrase, then reset again
- [ ] Phones: screen lock off, brightness up, notifications off
- [ ] Laptop: charger in, sleep off, notifications off
- [ ] Backup video open in another window; future slide ready

## If something breaks

| Problem | Do this |
|---|---|
| Mic fails once | Type it. Do not try twice |
| No spoken reply | Read the screen aloud and carry on |
| AI slow or down | Keyword parser takes over; say nothing |
| Judge's phone will not load | Teammate opens `/v/nikki` on their own phone and hands it over |
| Tunnel dies | Use `/v/nikki` in a laptop window |
| Judge does not tap in time | "Nikki, that's you: tap yes." |
| App crashes | Play the backup video and narrate it |

## Rehearsal (15:00–15:30)

- [ ] Three full timed runs, reset between each (finished by 15:30)
- [ ] One run with typing only
- [ ] Record the backup video from the best run
- [ ] Someone outside the team plays the judge once, if possible
