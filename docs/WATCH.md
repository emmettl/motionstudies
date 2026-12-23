# The daily watch

A job that stays red and tells nobody is how LUFT showed 16 October and Gleislicht 12 November until late December 2026. The watch opens one issue in the repository concerned, assigned to its owner, and closes it when everything is clear. It is adapted from Rowdies' red-streak watcher and secrets check.

## What it reports

| Finding | When |
| --- | --- |
| Red | A scheduled workflow's newest three finished runs failed, or the newest one of a workflow started by a push or another workflow. Cancelled and skipped runs do not count. |
| Silent | A schedule started nothing for 3 days (9 when it runs on certain weekdays, 35 on certain days of the month). |
| Stopped | GitHub switched a schedule off, which it does in public repositories after 60 quiet days. |
| Key missing | The caller says a key is not set. |
| Key refused or expiring | Cloudflare refuses the API token, or it expires within 21 days. |

Only the default branch is read. Pull requests and workflows a person starts by hand are left out, because someone is already looking at them. Other keys, such as R2 and SSH keys, are only checked for presence: a set key can still be wrong.

The issue is labelled `watch`. It is rewritten each day and gets a comment only when something new appears. A red run of the watch itself means that it could not look, not that it found something.

## Adding it to a repository

The code is the action in [`.github/actions/watch`](../.github/actions/watch). Callers need no checkout or install. A repository's `.github/workflows/watch.yml` calls it at a pinned commit once a day, with `actions: write`, `contents: read` and `issues: write`.

- List every key a workflow needs under `present`, as `NAME=${{ secrets.NAME != '' }}`. Never pass a value there.
- Pass the Cloudflare token itself as `cloudflare-token`, so that Cloudflare can be asked about it. The action sends it nowhere else.
- When the key lives in a GitHub environment, name that environment on the job with `deployment: false`, so the daily check does not appear as a deployment.
- When a workflow starts needing a new key, add it to `present` in the same pull request.

## Limits

- Issues in public repositories are public. They name jobs, keys and expiry dates, never values.
- The watch enables itself again on every run so that its own schedule survives the 60 quiet days. GitHub does not document that this restarts the count. If the watch stops, its Actions page shows it as disabled.
- `NPM_TOKEN` is not checked here: releases are started by hand and normally use trusted publishing.
