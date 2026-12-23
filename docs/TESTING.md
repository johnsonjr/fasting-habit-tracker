# Testing

```bash
npm run validate
```

Runs every automated check and prints one PASS or FAIL table. CI runs it on each pull request, and a failure blocks deployment. First run needs `npx playwright install chromium`.

| Layer | Covers |
| --- | --- |
| Types and lint | Strict TypeScript, oxlint |
| Unit and component | Dates, streaks, storage, import, insights, encryption, backup conflicts, sign-in screens |
| Database rules | The real migration in an in-process Postgres: no user can reach another's backup |
| End-to-end | Core flows on desktop, phone and touch tablet, offline, accessibility, page errors, Content Security Policy |
| Dependencies | Known vulnerabilities, high severity and above |

The coverage floor is set in `vite.config.ts`. Raise it as coverage grows.

## Manual checks

Not automated. Run these before relying on a release, and note the date and result in the pull request.

- [ ] Install on a real phone, open offline, receive the fast-target notification
- [ ] Sign in on the live site with the email link, and with the code in the installed app
- [ ] Back up on one device and restore on another
- [ ] With two real accounts, confirm neither can read the other's backup
