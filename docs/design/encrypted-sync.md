# Design note: opt-in encrypted sync

Status: proposed, not built. Issue #21. Written 2026-12-23.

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

**Conflicts:** an upload succeeds only if the server `revision` still equals the one last downloaded. On a mismatch, download, merge and retry:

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
| Free plan projects [pause after a week of low activity](https://supabase.com/docs/guides/platform/free-project-pausing) | Sync stops until restored by hand | Accept for a demo, or pay for the Pro plan |
| Metadata | The server sees email, sizes and times | State it in the app |
| Account deletion | Removing the auth user needs server-side code | One edge function; required before release |

The custom domain change also moves browser storage: existing users must export and import.

## Alternatives

| Option | For | Against |
| --- | --- | --- |
| Manual export and import (today) | No server, no new risk | Easy to forget |
| File in the user's own cloud drive | No backend to run | Sign-in and API work per provider |
| CRDT library with a relay | Better merging | Much larger change for one person's data |
| Unencrypted tables with row level security | Simple, queryable | The operator can read health data |

## Build order

1. Schema version 2 with `updatedAt`, deletion markers and migration tests
2. Encryption module with test vectors
3. Merge function, tested without a network
4. Supabase project, policies and tests that one user cannot read another's row
5. Settings screen: turn on, turn off, delete server copy

## Decisions needed before building

1. Is losing the passphrase, and so the server copy, acceptable?
2. Will you use a custom domain?
3. Is a free project that can pause good enough?
