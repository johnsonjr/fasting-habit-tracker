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

## SonarQube

CI sends the coverage report to SonarQube Cloud once it is set up. Until then the step is skipped.

1. At sonarqube.us (the US region, set by `sonar.region`), sign in with GitHub and import this repository.
2. Under Administration → Analysis Method, turn off Automatic Analysis, which cannot read coverage and conflicts with the CI scan.
3. Check that the organization and project keys match `sonar-project.properties`.
4. Create a token and add it in GitHub as the Actions secret `SONAR_TOKEN`.

The CI job does not wait for the SonarQube quality gate. Its result appears as a separate check on the pull request.

## Manual checks

Not automated. Run these before relying on a release, and note the date and result in the pull request.

- [ ] Install on a real phone, open offline, receive the fast-target notification
- [ ] Sign in on the live site with the email link, and with the code in the installed app
- [ ] Back up on one device and restore on another
- [ ] With two real accounts, confirm neither can read the other's backup
