# Daymark sprint plan

Written 2026-12-23. Follows [ROADMAP.md](ROADMAP.md).

**Assumptions:** one-week sprints starting Monday; you review and merge, Claude builds; points are relative size (1 small, 3 medium, 5 large); about 13 points per sprint.

## Where we are

| Milestone | State |
| --- | --- |
| M1 Trustworthy | Done and live |
| M2 Showcase | Done and live |
| M3 Useful daily | Done and live |
| M4 Stretch | Insights, sign-in and encrypted backup pushed, not merged; not yet run against a real Supabase project. Merge sync not started |

## Definition of done (every item)

- Type check, unit tests, lint, build, end-to-end and accessibility checks pass
- New behaviour has a test
- README updated if behaviour changes
- Anything not tested on a real device or service is listed in the pull request

## Sprint 0: close Milestone 4 part one (Dec 23–27)

**Goal:** insights and encrypted backup live, with sync off until configured.

| ID | Item | Pts | Owner | Done when |
| --- | --- | :-: | --- | --- |
| S0-1 | Finish sign-in, backup and restore | 5 | Claude | Done: pushed, local checks green |
| S0-2 | Review and merge Milestone 4 part one | 2 | Claude, then you | Issue 20 closed, 21 still open |
| S0-3 | Approve and apply the database migration | 1 | You approve, Claude applies | Table exists with row level security |
| S0-4 | Add the two Supabase repository variables and the sign-in redirect URL | 1 | You | Sign-in works on the live site |

## Sprint 1: prove it on real services (Dec 28 – Jan 3)

**Goal:** nothing important is only tested against mocks.

| ID | Item | Pts | Owner | Done when |
| --- | --- | :-: | --- | --- |
| S1-0 | Set up custom SMTP so people outside the Supabase team can sign in | 2 | You, Claude documents | A non-team address receives the link |
| S1-1 | Test that one user cannot read or change another's row | 3 | Claude, you provide two emails | Both attempts are refused |
| S1-2 | Backup on one device, restore on another | 1 | You | Data matches |
| S1-3 | Phone check: install, offline, notification | 1 | You | Results recorded in an issue |
| S1-4 | Account and server data deletion | 3 | Claude | A user can remove both |
| S1-5 | Triage the Dependabot pull requests (24, 25, 26, 28) | 3 | Claude | Merged or closed with a reason |
| S1-6 | Run end-to-end tests before deploy | 1 | Claude | Done: `npm run validate` gates the deploy |
| S1-7 | Create the Project board with `scripts/setup-project.sh` | 1 | You | Board shows the backlog |

**Gate:** do not put real health data in the cloud until S1-1 and S1-4 pass.

## Sprint 2: safe foundations for sync (Jan 4–10)

**Goal:** the data model can merge two devices without losing anything.

| ID | Item | Pts | Owner | Done when |
| --- | --- | :-: | --- | --- |
| S2-1 | Decide on a custom domain and set it up | 2 | You, Claude updates config | App no longer shares the `github.io` origin |
| S2-2 | Schema version 2: `updatedAt` and deletion markers | 5 | Claude | Version 1 data migrates, tests cover it |
| S2-3 | Keep and report individual malformed records instead of dropping them | 3 | Claude | Nothing is discarded silently |
| S2-4 | Content Security Policy review | 2 | Claude | Policy enforced, app unaffected |

A domain change moves browser storage, so export your data first. Doing this before more people use the app is cheaper.

## Sprint 3: merge sync (Jan 11–17)

**Goal:** close issue 21.

| ID | Item | Pts | Owner | Done when |
| --- | --- | :-: | --- | --- |
| S3-1 | Merge function for habits, check-ins, fasts and completions | 5 | Claude | Conflict and deletion cases tested offline |
| S3-2 | Sync with revision check and retry | 5 | Claude | Two devices converge |
| S3-3 | Sync status and errors in the interface | 3 | Claude | The user can tell when it last synced |

## Sprint 4: showcase polish (Jan 18–24)

**Goal:** a reviewer understands the engineering in two minutes.

| ID | Item | Pts | Owner | Done when |
| --- | --- | :-: | --- | --- |
| S4-1 | Architecture diagram and two decision records | 3 | Claude | Linked from the README |
| S4-2 | Short demo recording with sample data | 2 | Claude | In the README |
| S4-3 | Apple Health import (weight, blood pressure), parsed on the device | 5 | Claude, you provide a sample export | Readings imported after a preview |
| S4-4 | CSV export, safe against spreadsheet formula injection | 1 | Claude | Opens cleanly in a spreadsheet |
| S4-5 | Calendar (`.ics`) download of the fasting window | 1 | Claude | Imports into a calendar |

**Later, not scheduled:** passphrase-encrypted backup file, web push (needs a server), error monitoring (conflicts with the no-telemetry promise).

## Risks

| Risk | Effect | Response |
| --- | --- | --- |
| Free Supabase project pauses when idle | Backup stops until restored | Say so in the app; pay only if it matters |
| Lost passphrase | Server copy unrecoverable | Warn at setup; keep JSON export |
| Schema version 2 migration goes wrong | Data loss | Back up before migrating; test with real exports |
| Sprint 3 overruns | Sync ships half-built | Keep manual backup as the released feature |

## Decisions for you

| Decision | Needed by | Recommendation |
| --- | --- | --- |
| Apply the migration to your existing Supabase project | Sprint 0 | Yes, if the project holds nothing else important |
| Custom domain | Start of Sprint 2 | Yes, before real health data syncs |
| Accept that a lost passphrase loses the server copy | Sprint 0 | Yes, with a clear warning |
