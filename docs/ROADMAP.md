# Daymark roadmap

Goal: useful every day, and a clear demonstration of engineering skill.
Backlog: [issues](https://github.com/johnsonjr/fasting-habit-tracker/issues) and [milestones](https://github.com/johnsonjr/fasting-habit-tracker/milestones). Researched 2026-12-22.

## Research

- Open-source, privacy-first fasting trackers already exist ([FastTrack and others](https://www.androidauthority.com/open-source-fitness-fasting-app-3584785/), [Libre Fasting](https://apps.apple.com/us/app/libre-fasting/id6754898343)), so "local-first" alone does not stand out. The same review complains about paywalled features and notification spam.
- Habit trackers such as [Rhabbit](https://github.com/adilio/Rhabbit) offer offline install, heatmaps and backfill. These are expected features.
- Practitioner advice (opinion, not systematic research) puts a [live demo and a clear README first](https://scrimba.com/articles/how-to-build-a-web-developer-portfolio-that-gets-you-hired), with [tests and CI as evidence of working habits](https://underdog.io/blog/what-hiring-managers-look-for-on-github).

**Positioning (a hypothesis):** combine fasting, habits and check-ins in one private app that never loses your data, and show how they relate.

## Ideas, scored

Value = daily usefulness, Signal = what it shows a reviewer (1-5 each). Effort: S, M, L.

| Idea | Value | Signal | Effort | Verdict |
| --- | :-: | :-: | :-: | --- |
| Fix data loss and wrong numbers | 5 | 4 | S | M1 |
| Live demo and reviewer README | 2 | 5 | S | M2 |
| TypeScript, end-to-end and accessibility tests | 2 | 5 | M | M2 |
| JSON import | 5 | 3 | S | M3 |
| Offline PWA | 4 | 4 | S | M3 |
| Heatmap and backfill | 5 | 3 | M | M3 |
| Fasting presets and session editing | 4 | 2 | M | M3 |
| Blood pressure readings | 3 | 2 | S | M3 |
| Weekly insights | 4 | 4 | M | M4 |
| Encrypted sync (Supabase) | 3 | 5 | L | M4 |
| Social features, streak leaderboards | 1 | 2 | L | Skip: conflicts with privacy |
| Calorie and food database | 3 | 2 | L | Skip: crowded, large scope |
| AI health coach | 2 | 3 | M | Skip: sensitive data and medical-advice risk |

## Project board

```bash
gh auth refresh -s project
```

```bash
./scripts/setup-project.sh
```

In the project's settings, add a board view and group a table view by milestone.
To add new issues automatically, create a secret `ADD_TO_PROJECT_PAT` (classic token, `project` scope).
