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

CI sends the coverage report to [SonarQube Cloud](https://sonarqube.us/dashboard?id=johnsonjr_fasting-habit-tracker). Without the `SONAR_TOKEN` secret, as on forks, the step is skipped. To set it up again:

1. At sonarqube.us (the US region, set by `sonar.region`), sign in with GitHub and import this repository.
2. Under Administration → Analysis Method, turn off Automatic Analysis. While it is on, the CI scan fails.
3. Check that the organization and project keys match `sonar-project.properties`.
4. Create a token and add it in GitHub under Settings → Secrets and variables → Actions as a **repository** secret named `SONAR_TOKEN`. CI does not see an environment secret.

The CI job does not wait for the SonarQube quality gate, so a failed gate does not fail CI. Look at the result on the dashboard.

## Manual checks

Not automated, and not yet done. [Issue 34](https://github.com/johnsonjr/fasting-habit-tracker/issues/34) has the steps and expected results. Record the date and result here.

- [ ] Install on a real phone, open offline, receive the fast-target notification
- [ ] Sign in on the live site with the email link
- [ ] Sign in with the code in the installed app (needs custom SMTP on Supabase's Free plan)
- [ ] Back up on one device and restore on another
- [ ] With two real accounts, confirm neither can read the other's backup
