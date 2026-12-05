# Adaptive accessibility

## User flow

Gerald starts with a seeded fictional profile. Open **Make CareCircle comfortable for you** on Home to save its display name and continue to the two-step accessibility setup. Choose one or more functional needs, then try the suggested layout and change text, button size, spacing or contrast before saving. **Skip for now** keeps the current layout. **Keep the standard layout** explicitly replaces saved accessibility choices with accessible defaults. **Settings → Review accessibility choices** reopens setup. Nikki can change the same preferences in Settings. The needs questionnaire is optional and available for Gerald.

Settings show a draft in the preview, with **Save changes**, **Cancel** and **Reset to defaults**. Reset clears the needs and overrides for the current role and preserves requests, messages, check-ins, alert categories and quiet hours. In the general Demo menu, **Demo accessibility profiles** offers seven presentation profiles. A demo profile temporarily changes the current Gerald view. Return to saved settings from the banner or profile picker. Reloading, changing roles or resetting the demo also clears the presentation profile.

## Architecture and schema

`shared/accessibility.ts` contains the pure, deterministic rules. It accepts functional needs, optional confirmed values and explicit overrides, applied in that order. Quantity settings are bounded enums. Multiple needs use one value for each setting. Hearing and vision can both be satisfied by showing written alternatives and offering explicit Read aloud actions.

| Selection | Suggested changes |
|---|---|
| Motor | Larger targets, taller main controls, and more room between actions |
| Vision | Extra-large text, high contrast, larger icons and prominent Read aloud |
| Hearing | Visible updates, expanded transcripts when supplied, and optional vibration |
| Simpler screens | Fewer choices upfront, guided context, and secondary actions behind labelled controls |
| Typing | Voice recording first, quick replies as editable drafts, and the usual text field |
| Technology guidance | Plain next steps on Home, the request form and Messages |
| Standard | Bounded accessible defaults |

`AccessibilityProfile` stores `status` (pending, skipped, confirmed), `needs` (a distinct enum list with an exclusive standard choice), and `overrides` (a sparse object). The confirmed effective value is stored in the existing `UserPreferences` payload for compatibility. `DeviceAccessibility` is read on the client and kept separate from the profile. Operating-system reduced motion is respected through the device media query. Microphone access, playback, speech and vibration depend on the browser and remain optional. Read aloud requires an explicit action. Availability and formatting of transcripts depend on the stored message attachment. The seeded example has a transcript. New recordings show **Transcript unavailable**.

`frontend/src/main.tsx` supplies effective presentation settings through the existing care context. `features/accessibility/presentation.ts` maps them to shared CSS attributes. `app.css` defines the tokens for typography, targets, spacing, contrast and focus. Use `Button`, `ActionLink`, `ActionCard`, `Switch`, `Dialog` and `Speak` in the existing layout to inherit them. Forms use a visible label, semantic fieldset and the shared `field`, `form-panel` and `button-row` patterns. The interactive local preview uses the same attribute vocabulary on its own section.

## Persistence and privacy

SQLite continues to use the transactional version-one demo row. Reads hydrate its JSON with missing default settings and role-private metadata. During the next successful write, the normalized JSON is saved in the same transaction. Existing values are retained. Values that differ from the old seeded defaults are reconstructed as legacy manual overrides. Historical choices equal to the old defaults cannot be distinguished from those defaults.

`GET /api/state` returns the current role’s `accessibility` metadata beside `preferences`. `PATCH /api/preferences` saves manual changes and records any adaptive keys as overrides. `PUT /api/accessibility` validates and atomically confirms, skips or resets adaptive choices. Needs are neither attached to request payloads nor exposed on another person’s public record. The prototype uses fictional role selection. A future product integration must derive identity from authentication and keep preference routes private.

## Team repository reference

The read-only reference is `vidhanjain20/circle-care` main at `cb5d211`. It uses Next.js 16 App Router, React, TypeScript, Tailwind, Zod and an in-memory `globalThis` store for requests. `app/elder/page.tsx` and `ProfileView.tsx` provide the team’s older-person experience. `app/elder/profile.ts` uses browser storage for the fictional profile. The team has its own voice capture and request parser. Team requests submit `{text}` through `app/api/requests/route.ts`, then parse, rank and cascade through `app/api/_lib/requests.ts` and `lib/`. The standalone prototype uses Vite, React Router, Express and SQLite, with a category and note request contract. Two adapters are therefore needed for a later integration.

1. Add the functional-needs setup after the existing older-person profile view. Keep the team’s profile form as the source of identity. Map its functional settings explicitly and avoid sending care notes or medical fields into the adaptive rules.
2. Port `shared/accessibility.ts` and the shared token mapping into the Next.js project after approval. Wire the profile and overrides to the authenticated user’s private persistence layer when available. Keep the interactive provider in a client component, and keep server-only profile updates out of the public team state endpoint.
3. Wrap the team’s existing `/elder` request form in the provider and substitute accessible controls. Retain its `{text}` POST contract, parser, matcher and cascade. The prototype’s `submit(RequestInput)` adapter is specific to its category-and-note form. The recommendation engine has no dependency on that adapter.

The feature branch keeps this prototype in `prototypes/carecircle/` alongside the team app. The two projects install and run independently. Connecting them directly would require a reviewed profile adapter and request contract mapping.

## Verify and demo

Run `npm run build`, `npm run lint`, `npm test`, and `npm run test:browser` after installing Playwright Chromium or setting `CHROMIUM_EXECUTABLE`. Browser tests use an isolated in-memory database. Playwright captures the setup, preview and combined mobile view under `test-results/screenshots/`. The accessibility test suite covers keyboard selection, preference review and reset, persistence and role isolation, responsive presentation and regression flows. Real microphone, speech voice, vibration, screen reader, and older-adult usability validation require suitable devices and participants.
