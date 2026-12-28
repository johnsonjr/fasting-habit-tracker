#!/usr/bin/env bash
# Creates the GitHub Project board and adds every open issue. Safe to re-run.
# Needs: gh CLI, and `gh auth refresh -s project` once.
set -euo pipefail

OWNER="${OWNER:-johnsonjr}"
REPO="${REPO:-johnsonjr/fasting-habit-tracker}"
TITLE="${TITLE:-Daymark Roadmap}"

number=$(gh project list --owner "$OWNER" --limit 100 --format json \
  --jq ".projects[] | select(.title == \"$TITLE\") | .number" | head -n 1)

if [[ -z "$number" ]]; then
  number=$(gh project create --owner "$OWNER" --title "$TITLE" --format json --jq .number)
fi

gh project link "$number" --owner "$OWNER" --repo "$REPO"

gh issue list --repo "$REPO" --state open --limit 200 --json url --jq '.[].url' |
  while read -r url; do
    gh project item-add "$number" --owner "$OWNER" --url "$url" >/dev/null
    echo "added $url"
  done

url=$(gh project view "$number" --owner "$OWNER" --format json --jq .url)
gh variable set PROJECT_URL --repo "$REPO" --body "$url"
echo "Project ready: $url"
