# Design note: opt-in encrypted sync

Status: partly built. Issue #21 stays open. Written 2026-12-23.

## Status

**Built:** opt-in email sign-in (link, or a typed code), manual encrypted backup and restore, refusal to overwrite a changed server copy, delete server copy, sign out, the table with row level security, and a Content Security Policy.

**Not built:** merge sync (schema version 2, `updatedAt`, deletion markers, merge function), changing the passphrase, account deletion.

**Not verified:** the app has only run against intercepted Supabase requests. The migration is applied to a real project, but its policies were tested with users only on a local PostgreSQL with a stand-in `auth` schema. Issue #34 lists the remaining checks.

**How the build differs from the proposal below:**

- Binary columns are base64 `text`, which the Data API carries without conversion.
- The data key is wrapped with AES-KW, which needs no extra IV. The user id is authenticated with the ciphertext.
- The database sets `revision` (from the clock, always increasing), so a deleted and recreated copy never repeats a number.
- A mismatched `revision` is not merged. The user restores or overwrites.
- It was built without the custom domain recommended under Risks. That risk is open.

## Goal

Use the same data on two devices without the server being able to read it.
The app stays fully usable without an account, and nothing is uploaded until sync is turned on.

Not in scope: sharing, collaboration, server-side insights, real-time sync.

## Proposal

**Backend:** Supabase for sign-in (email link) and one table.

| Column | Type | Note |
| --- | --- | --- |
| `user_id` | uuid, primary key | references the signed-in user |
| `revision` | bigint | increases on every write |
| `wrapped_key` | bytes | data key, encrypted with the passphrase key |
| `salt`, `iterations` | bytes, int | for deriving the passphrase key |
| `iv`, `ciphertext` | bytes | the whole state document, encrypted |
| `updated_at` | timestamptz | |

Row level security limits every operation to `auth.uid() = user_id`. The browser only ever holds the publishable key.

**Encryption**, using Web Crypto only:

1. A random AES-GCM 256-bit data key encrypts the document, with a new IV on every write.
2. A key derived from a sync passphrase (PBKDF2-SHA-256, at least 600,000 iterations) wraps the data key.
3. The passphrase is never sent. Changing it re-wraps the data key only.

The passphrase is separate from sign-in. **If it is lost, the server copy cannot be recovered.** Local data and JSON export still work.

**Conflicts (merge is not built):** an upload succeeds only if the server `revision` still equals the one last downloaded. On a mismatch, download, merge and retry:

- habits, check-ins and fasts merge by id or date
- completions merge per day and habit
- the newer edit wins

This needs two additions to the local schema first: an `updatedAt` on each record, and markers for deletions so that deleted items do not come back. That is a version 2 schema with a migration.

## Risks

| Risk | Effect | Response |
| --- | --- | --- |
| GitHub Pages serves every project of one account from the same origin | Another page on `johnsonjr.github.io` could read this app's storage and session | Move to a custom domain before building sync |
| Script injection or a tampered deploy | Can read the passphrase and the data | Strict Content Security Policy, few dependencies; end-to-end encryption in a web app cannot fully prevent this |
| Weak passphrase | Ciphertext can be guessed offline after a server leak | Minimum length and a plain warning |
| The built-in email sender [only reaches organisation members](https://supabase.com/docs/guides/auth/auth-smtp) and is tightly rate limited | Others cannot sign in | Custom SMTP before inviting anyone |
| An email link opens outside an installed iOS web app | The installed app stays signed out | Type the code from the email; needs `{{ .Token }}` in the template, which on the Free plan needs custom SMTP first |
| Free plan projects [pause after a week of low activity](https://supabase.com/docs/guides/platform/free-project-pausing) | Sync stops until restored by hand | Accept for a demo, or pay for the Pro plan |
| Metadata | The server sees email, sizes and times | State it in the app |
| Account deletion | Removing the auth user needs server-side code. Not built; the owner deletes users in the dashboard | One edge function; required before inviting others |

The custom domain change also moves browser storage: existing users must export and import.

## Alternatives

| Option | For | Against |
| --- | --- | --- |
| Manual export and import (today) | No server, no new risk | Easy to forget |
| File in the user's own cloud drive | No backend to run | Sign-in and API work per provider |
| CRDT library with a relay | Better merging | Much larger change for one person's data |
| Unencrypted tables with row level security | Simple, queryable | The operator can read health data |

## Remaining work

1. Decide on a custom domain
2. Account deletion (one edge function)
3. Schema version 2 with `updatedAt`, deletion markers and migration tests
4. Merge function, tested without a network
5. Changing the passphrase
