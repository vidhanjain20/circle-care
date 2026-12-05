# CareCircle development guidance

CareCircle supports older adults and people in their care circles. Keep everyday support, independence and dignity at the centre of the experience. Preserve the linked Gerald and Nikki flows when making changes.

Use the shared tokens and components in `frontend/src/styles/app.css` and `frontend/src/components`. Keep navigation labelled, controls keyboard-accessible and feedback visible and announced. Give Gerald large controls with simple language. Check mobile layouts and large text without removing functionality. Use the documentation in `docs/` for details.

Keep the request form adapter and the matchmaking interface replaceable. Enforce access rules and atomic assignment on the backend. Use fictional data and restrict clinical permissions. Explain the UK emergency route in Help & Safety. A volunteer’s self-reported qualifications always remain unverified.

After significant changes, run the build, lint and relevant tests, review affected screens and update `CHANGELOG.md`.

Keep adaptive recommendations in `shared/accessibility.ts` and presentation tokens in the shared styles. User-confirmed overrides take priority. Treat accessibility needs as private profile data and keep them out of request and matching payloads.

The team repository’s main branch is a read-only reference. Remote changes require explicit authorisation for a specified feature branch. Keep this prototype isolated under `prototypes/carecircle/` in the team checkout.
