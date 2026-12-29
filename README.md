# Daymark — Fasting & Habit Tracker

[![CI](https://github.com/johnsonjr/fasting-habit-tracker/actions/workflows/ci.yml/badge.svg)](https://github.com/johnsonjr/fasting-habit-tracker/actions/workflows/ci.yml)

**[Live demo](https://johnsonjr.github.io/fasting-habit-tracker/)**

A private tracker for fasting windows, daily habits, weight, mood and notes. No account is needed and there is no telemetry: your data stays in your browser. A deployment can switch on [optional encrypted cloud backup](#cloud-backup-optional).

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
- Optional end-to-end encrypted cloud backup and restore, off unless configured

## Engineering notes

| Decision | Reason | Trade-off |
| --- | --- | --- |
| `localStorage`, one versioned document | No server is needed to use the app | No sync; clearing site data deletes it unless you backed it up |
| Cloud backup encrypted in the browser, manual only | The operator cannot read health data, and nothing is overwritten silently | A lost passphrase loses the server copy; no merging |
| Supabase library imported only when configured | Unconfigured builds contain none of it and contact no server | The check is made at build time |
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
npm test           # unit, component and database rule tests
npm run validate   # every check, see docs/TESTING.md
npm run typecheck
npm run lint
npm run build
npx playwright install chromium   # once
npm run test:e2e
```

## Cloud backup (optional)

Without the two settings below the app has no sign-in and contacts no server. With them, a user can sign in by email, then **Back up now**, **Restore** (with a preview), **Delete server copy** or **Sign out**. There is no automatic or background sync and no merging. If the server copy changed since this device last saw it, the upload is refused until you restore it or choose to overwrite it.

The data is encrypted with AES-GCM in the browser. The key is protected by a passphrase that is never sent or stored, so **a forgotten passphrase means the server copy cannot be recovered**. The server can still see the email address, backup size and times.

### Setup for the owner

1. Create a project at [supabase.com](https://supabase.com/dashboard).
2. Create the table: paste [the migration](supabase/migrations/20261223000000_daymark_backups.sql) into the SQL Editor and run it, or run `supabase link` and `supabase db push`. Then check **Advisors** shows no security warnings for `daymark_backups`.
3. Under **Authentication → URL Configuration**, set the Site URL to `https://johnsonjr.github.io/fasting-habit-tracker/` and add the same address to Redirect URLs. Add `http://localhost:5173/` for local development.
4. Set up email. The [built-in sender](https://supabase.com/docs/guides/auth/auth-smtp) delivers only to members of your Supabase organisation and allows very few messages per hour. That is enough to try it yourself; for anyone else to sign in, configure custom SMTP under **Authentication → Emails**.
5. Needed to sign in inside an installed iPhone app: add `<p>Or enter this code: {{ .Token }}</p>` to the **Magic link** and **Confirm sign up** email templates. A link opens in the default browser, which is not where an installed iOS web app keeps its data, and it only works in the browser that asked for it. Typing the code avoids both. On the Free plan, projects created since 3 June 2026 [cannot edit templates](https://supabase.com/docs/guides/auth/auth-email-templates) until custom SMTP is set up. Without the code, the email link still works in a normal browser.
6. In GitHub, under **Settings → Secrets and variables → Actions → Variables**, add `VITE_SUPABASE_URL` (the project URL) and `VITE_SUPABASE_PUBLISHABLE_KEY` (the `sb_publishable_…` key). Then run the deploy workflow.
7. If the app is only for you, turn off new sign-ups under **Authentication → Sign In / Providers** after your first sign-in.

For local development, copy `.env.example` to `.env.local`. Never use a secret or `service_role` key: both values are public in the built app, and the build refuses a secret key.

Before inviting other people, read the open risks in the [design note](docs/design/encrypted-sync.md): the shared `github.io` origin, and no self-service account deletion.

## Behaviour details

- The check-in streak includes today once you check in. An unfinished day does not break yesterday's streak.
- Weekly completion counts only dates on which each habit was active.
- A window that ends earlier than it starts crosses midnight: 8 PM to 12 PM is a 16-hour target.
- Switching lb/kg changes labels only; values are not converted.
- The target notification works only while the app is open, including in a background tab, where it may arrive late. There is no push server.
- A fast ended within a minute of starting is not saved.
- Editing or deleting a successful fast also updates the fasting habit's tick for that day.
- Adding a habit day before the habit was created moves its start date back.
- Blood pressure readings are recorded and charted, never interpreted.

## Privacy and limitations

Anyone with access to your browser profile can read the stored data, including a cloud sign-in session, and exports are unencrypted. This is a personal tracking tool, not medical software.

## Roadmap

See [docs/ROADMAP.md](docs/ROADMAP.md), the [encrypted sync design note](docs/design/encrypted-sync.md) and the [open issues](https://github.com/johnsonjr/fasting-habit-tracker/issues).

## License

[MIT](LICENSE)
