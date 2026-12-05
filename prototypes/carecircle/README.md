# CareCircle

CareCircle is a UK-focused prototype for everyday community support. Choose **Gerald** to receive support or **Nikki** to provide it. Both roles use the same SQLite database.

## Run locally

Use Node.js 24+ and npm. In the team checkout, run these commands from `prototypes/carecircle/`.

```sh
npm ci
cp .env.example .env
npm run dev
```

Open http://localhost:5173. Vite proxies API requests to Express on port 3000. If the team Next.js app already uses port 3000, set `PORT=3001` in the prototype’s `.env` before starting it. Run either process separately with `npm run dev:web` or `npm run dev:api`. SQLite creates its tables and fictional seed data on startup. Existing files are upgraded automatically as the app reads and saves settings. The **Reset demo** option in the role menu restores fictional data and deletes demo recordings for both roles.

## Reproduce the demo

Open Gerald’s **Settings** and change the text size. On **Home**, select **I’d like a chat** and submit a request. Switch to Nikki, find that request in **Notifications**, and choose **I can help** to propose a time. Switch back to Gerald, open the offer and confirm the arrangement. Send a text or record a voice message, then switch to Nikki to read or listen. Mark the arrangement completed and check **Requests → History** in both roles. [Full presenter walkthrough](docs/DEMO_GUIDE.md)

## Build and verify

```sh
npm run typecheck
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

Use `CHROMIUM_EXECUTABLE=/path/to/chromium npm run test:browser` with an existing compatible browser. The browser suite uses an isolated in-memory database, checks the shared user journey, and writes representative screenshots to `test-results/screenshots/`.

## Deploy the demo

```sh
npm ci
npm run build
PORT=3000 DATABASE_PATH=/path/to/persistent-volume/carecircle.sqlite npm start
```

From the project root, Express serves the built client and API on the same origin. On a Node hosting service, configure the health check as `/api/health`, attach a writable persistent volume and use the platform’s assigned `PORT`. Run one instance with that SQLite volume. An HTTPS reverse proxy or localhost is required for microphone capture. Use access controls at the hosting layer for a team review. The role selector chooses fictional identities and every visitor with access to the same running instance shares their data and reset controls.

## Team source handoff

The GitHub review branch adds this prototype under `prototypes/carecircle/`. The team’s Next.js app, dependency manifests and API remain at the repository root. [Team integration notes](docs/ADAPTIVE_ACCESSIBILITY.md#team-repository-reference)

## Project references

- [Design system](docs/DESIGN_SYSTEM.md)
- [Accessibility and UX audit](docs/ACCESSIBILITY.md)
- [API contract and request state](docs/API_CONTRACT.md)
- [Request form and matchmaking integration](docs/INTEGRATION_GUIDE.md)
- [Feature coverage and walkthrough](docs/DEMO_GUIDE.md)
- [Development guidance](AGENTS.md)
- [Changelog](CHANGELOG.md)

## Adaptive accessibility

Open **Make CareCircle comfortable for you** from Gerald’s Home, save the fictional display name, and continue into accessibility setup. **Review accessibility choices** in Settings opens setup directly. Choose several needs, try the suggested layout, and save or keep the standard experience. From the **Demo** menu, **Demo accessibility profiles** lets you try seven temporary layouts while retaining the current requests, messages and saved settings.

[Accessibility architecture, storage, and team integration](docs/ADAPTIVE_ACCESSIBILITY.md) · [API contract](docs/API_CONTRACT.md) · [Demo guide](docs/DEMO_GUIDE.md)
