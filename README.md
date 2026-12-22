# Daymark — Fasting & Habit Tracker

[![CI](https://github.com/johnsonjr/fasting-habit-tracker/actions/workflows/ci.yml/badge.svg)](https://github.com/johnsonjr/fasting-habit-tracker/actions/workflows/ci.yml)

A private, local-first React app for tracking fasting windows, daily habits, weight, mood, notes, and consistency. All health data stays in the browser unless you explicitly export it.

## Features

- Recurring fasting window with a refresh-safe start/stop timer
- Automatic fasting-habit completion after reaching the target duration
- Five useful default habits plus add, edit, archive, and restore controls
- One editable check-in per date with weight, mood, and notes
- Daily check-in streak, rolling seven-day completion, fasting summary, and weight trend
- Versioned `localStorage` persistence and complete JSON export
- Responsive, keyboard-accessible interface built with Tailwind CSS v4

## Run locally

Requires a current Node.js LTS release and npm.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. Other commands:

```bash
npm test          # run Vitest and React Testing Library tests
npm run test:watch
npm run lint      # run oxlint
npm run build     # create the production bundle in dist/
npm run preview   # preview the production bundle
```

## Continuous integration

GitHub Actions runs `npm ci`, tests, lint, and the production build for every pull request and push to `main`. It can also be started manually from the Actions tab. Concurrent runs for the same branch are cancelled so only the latest commit is verified.

## Architecture and data

The UI is split into `HabitList`, `FastingTimer`, `DailyCheckin`, and `Dashboard`. Pure date, streak, fasting-duration, and storage behavior lives under `src/utils`, where it can be tested without rendering React.

The app stores a single versioned document at `fasting-habit-tracker:v1`. It contains settings, habits, dated completion IDs, fasting sessions, the active fast timestamp, and dated check-ins. Dates use local `YYYY-MM-DD` keys; timer events use ISO timestamps.

- If stored data cannot be parsed or has an unknown version, it is copied to a backup key and offered for download before anything new is saved. If the copy fails, nothing is written.
- The check-in streak includes today when a check-in exists. An unfinished current day does not break yesterday's streak.
- Weekly completion counts only dates on which each habit was active.
- A fasting window whose end is earlier than its start crosses midnight. For example, 8 PM–12 PM is a 16-hour target.
- Ending a successful fast checks the fasting habit on the local end date.
- Changing lb/kg changes labels only; existing values are not converted.

## Privacy and limitations

Weight, mood, notes, and fasting history can be sensitive. The app sends no telemetry and has no backend, but anyone with access to the browser profile can inspect its storage. Clearing site data deletes the records; export JSON regularly if the history matters. Exported files are unencrypted.

This is a personal tracking tool, not medical software. Device clock changes and timezone travel can affect daily boundaries. V1 does not include accounts, sync, JSON import, reminders, BP values, or medical interpretation.

## Deployment

Build settings for Vercel are the Vite defaults:

- Build command: `npm run build`
- Output directory: `dist`

Deploy from the CLI with `npx vercel --prod`, or import the GitHub repository in Vercel.

To publish a new GitHub repository after authenticating `gh`:

```bash
git init -b main
git add .
git commit -m "Build fasting and habit tracker MVP"
gh repo create fasting-habit-tracker --public --source=. --remote=origin --push
```

## Suggested Codex workflow

1. Ask Codex for one bounded change and require a short plan first.
2. Review the diff, especially storage migrations and date calculations.
3. Run the tests and reproduce UI changes at mobile and desktop widths.
4. Report failures with the exact action, expected result, actual result, and console output.
5. Ask for risks and a README update before accepting the change.

## Next steps

- Capture the running dashboard to `docs/daymark-dashboard.png` and add it near the top of this README.
- Add JSON import with schema validation and a preview before overwrite.
- Add Supabase authentication and opt-in synchronization.
- Track blood-pressure readings, configurable schedules, and reminders.
- Add richer date-range reports after enough history exists to make them useful.
