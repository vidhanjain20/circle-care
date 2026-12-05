# Adaptive accessibility file changes

The editable prototype began at local commit `cfdaf51`. The team review branch adds the source under `prototypes/carecircle/` on team main `cb5d211`. Use `git diff origin/main...HEAD -- prototypes/carecircle` in the team checkout.

## Shared rules and backend

- `backend/src/app.ts`
- `backend/src/database/seed.ts`
- `backend/src/database/store.ts`
- `backend/src/schemas.ts`
- `shared/accessibility.ts`
- `shared/domain.ts`

## Frontend

- `frontend/src/components/Layout.tsx`
- `frontend/src/components/ui.tsx`
- `frontend/src/features/Community.tsx`
- `frontend/src/features/ElderProfile.tsx`
- `frontend/src/features/Home.tsx`
- `frontend/src/features/Messages.tsx`
- `frontend/src/features/RequestForm.tsx`
- `frontend/src/features/Settings.tsx`
- `frontend/src/features/accessibility/AccessibilitySetup.tsx`
- `frontend/src/features/accessibility/DemoAccessibility.tsx`
- `frontend/src/features/accessibility/PreferenceControls.tsx`
- `frontend/src/features/accessibility/presentation.ts`
- `frontend/src/main.tsx`
- `frontend/src/services.ts`
- `frontend/src/styles/app.css`

## Tests and configuration

- `package.json`
- `tests/accessibility.spec.ts`
- `tests/accessibility.test.ts`
- `tests/api.test.ts`
- `tests/demo.spec.ts`

## Documentation and screenshots

- `AGENTS.md`
- `CHANGELOG.md`
- `README.md`
- `docs/ACCESSIBILITY.md`
- `docs/ADAPTIVE_ACCESSIBILITY.md`
- `docs/ADAPTIVE_FILE_CHANGES.md`
- `docs/API_CONTRACT.md`
- `docs/DEMO_GUIDE.md`
- `docs/INTEGRATION_GUIDE.md`
- Playwright generates review screenshots under `test-results/screenshots/`.
