# Demo guide

1. Use **Demo → Reset demo** to start fresh as Gerald. Change text size or contrast in **Settings**.
2. From Home, open **I’d like a chat**, add an optional note and submit. Open **View my request** to see its waiting status.
3. Switch to **Nikki** in the Demo menu. Open **Notifications** and choose the newly submitted request. Select **I can help**, enter a time and send the offer.
4. Switch back to **Gerald**. Open the offer from Notifications and choose **Confirm this time**.
5. In **Messages**, send a text or choose **Record a voice message**. Grant microphone access, record, stop, review, confirm the recipient and send.
6. Switch to **Nikki** and open Messages. Read the text or play the recording. Open the confirmed request, mark it completed and check **Requests → History** on both sides.
7. Optional: explore **Carer profile**, pause availability, snooze a check-in reminder in **Care circle**, or test connection controls in **Help & safety**.

| Coverage | Details |
|---|---|
| Implemented | Shared persisted requests, atomic offers and confirmations, cancellation and history, carer onboarding, preference editing, in-app notifications, consent-based circles, private check-in, text and browser audio, read-aloud, blocking, demo reporting and reset. |
| Simulated | Fictional identities and connections, lightweight request intake, deterministic eligibility and matching, synthesised seed voice transcript, and arrangements agreed by message. |
| Pending | Real calls, transcription of user audio, push, production authentication, professional verification, operational report handling, appointment scheduling, PWA installation and actual AI matching. |
| Scope decisions | Only Gerald and Nikki are interactive roles. Sarah, James, Margaret and Arthur provide seeded context. Check-in reminders are evaluated in-app. Text and broad preferences work independently per role. |

## Adaptive accessibility walkthrough

1. As Gerald, choose **Make CareCircle comfortable for you** and save the fictional display name. Choose tap, vision, hearing and typing needs together. Continue to **Your app, your way**.
2. Try the sample help button and sample Read aloud action. Change the text size or contrast. Apply the result, reload, and open Settings to see the saved choices.
3. Open **Demo → Demo accessibility profiles** and switch between Standard elderly, Hand tremor, Reduced vision, Hearing difficulty, Simplified interface, Voice-first, and Combined needs. Visit Home and Messages with a profile active. The demo banner’s **Use saved settings** restores the saved layout.
4. As Nikki, open Settings and adjust accessibility independently. Gerald’s needs are private to Gerald’s role.
