# Daymark — Fasting & Habit Tracker

[![CI](https://github.com/johnsonjr/fasting-habit-tracker/actions/workflows/ci.yml/badge.svg)](https://github.com/johnsonjr/fasting-habit-tracker/actions/workflows/ci.yml)

**[Live demo](https://johnsonjr.github.io/fasting-habit-tracker/)**

A private tracker for fasting windows, daily habits, weight, mood and notes. There is no account, backend or telemetry: your data stays in your browser.

![Daymark dashboard with sample data](docs/screenshot.png)

## Why

Fasting, habits and how you feel usually live in separate apps, several of which want an account for data this personal. Daymark keeps them in one place on your device.

## Features

- Fasting timer that survives refreshes and crosses midnight, and ticks off the fasting habit when you reach the target
- 16:8, 18:6 and 20:4 presets, plus editing, deleting and adding past fasts
- Daily habits you can add, rename, archive and restore, with a 12-week history you can backfill
- One editable check-in per date with weight, mood, blood pressure and notes
- Check-in streak, seven-day completion, fasting summary, weight and blood pressure trends
- JSON export, and import with a preview before anything is replaced
- Weekly insights comparing your own habits, weight, mood and fasting, with sample sizes
- Installs to the home screen and works offline
- Optional notification when you reach your fasting target
- Recovery copy if stored data can't be read

## Engineering notes

| Decision | Reason | Trade-off |
| --- | --- | --- |
| `localStorage`, one versioned document | No server holds health data | No sync; clearing site data deletes it |
| Unreadable data is copied aside before anything is saved | A bad load must never destroy history | Individual malformed records are still dropped |
| Local `YYYY-MM-DD` keys for days, ISO timestamps for timers | "Today" matches the user's calendar | Timezone travel can shift day boundaries |
| Date, streak and storage logic kept out of React | Testable without rendering | |
| Hand-written service worker, generated at build time | Offline support without another dependency | Cache logic is ours to maintain |
| Hand-written CSS with a small reset | Few styles, no build-time CSS dependency | No utility classes |

**Stack:** React 19, strict TypeScript, Vite, Vitest with Testing Library, Playwright with axe, GitHub Actions.

**Quality:** every pull request is type-checked, unit tested, linted and built. End-to-end tests run against the production build on desktop, phone and touch-tablet profiles, including accessibility checks for serious violations.

## Run locally

Needs Node.js 22 or later.

```bash
npm install
npm run dev
```

```bash
npm test           # unit and component tests
npm run typecheck
npm run lint
npm run build
npx playwright install chromium   # once
npm run test:e2e
```

## Behaviour details

- The check-in streak includes today once you check in. An unfinished day does not break yesterday's streak.
- Weekly completion counts only dates on which each habit was active.
- A window that ends earlier than it starts crosses midnight: 8 PM to 12 PM is a 16-hour target.
- Switching lb/kg changes labels only; values are not converted.
- The target notification works only while the app is open, including in a background tab, where it may arrive late. There is no push server.
- Editing or deleting a successful fast also updates the fasting habit's tick for that day.
- Adding a habit day before the habit was created moves its start date back.
- Blood pressure readings are recorded and charted, never interpreted.

## Privacy and limitations

Anyone with access to your browser profile can read the stored data, and exports are unencrypted. This is a personal tracking tool, not medical software.

## Roadmap

See [docs/ROADMAP.md](docs/ROADMAP.md), the [encrypted sync design note](docs/design/encrypted-sync.md) and the [open issues](https://github.com/johnsonjr/fasting-habit-tracker/issues).

## License

[MIT](LICENSE)
