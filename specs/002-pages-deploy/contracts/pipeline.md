# Contract: Pages Pipeline

File: `.github/workflows/pages.yml`

## Triggers

| Event | Branch | Jobs that run |
|-------|--------|---------------|
| `push` | `main` | `check`, `build`, `deploy`, `release` |
| `workflow_dispatch` | `main` | `check`, `build`, `deploy`, `release` |
| `pull_request` | into `main` | `check` |

A manual start on any other branch runs `check` only.

## Job `check`

Runs on `ubuntu-latest`, Node 26, read-only token, timeout 15 min.

1. Checkout with full history and tags.
2. `npm ci`
3. `npm run typecheck`
4. `npm test`
5. `npm run test:catalog`
6. `npx playwright install --with-deps chromium webkit`
7. `npx playwright test`; screenshot tests skip off macOS.
8. Upload the Playwright HTML report and traces as an artifact when the
   job fails (CI uses the `list` and `html` reporters and keeps traces of
   failed tests; a committed `test.only` fails the run).

Any failing step fails the job; nothing later runs.

## Job `build`

Needs `check`; runs only for `main`. Permission `contents: read`. Timeout
10 min. Outputs `current` and `artifact`.

1. Checkout (shallow).
2. Head check: if `github.sha` is not the current head of `main`, set
   output `current=false`, write a note to the run summary and skip the
   next steps (a re-run of an older run). If the head of `main` cannot be
   read, the job fails.
3. Name the artifact `github-pages-<run attempt>` and output the name.
4. `actions/configure-pages`
5. `actions/upload-pages-artifact` with `path: web` and that name

## Job `deploy`

Needs `build`; runs only when `build` reported `current=true`. Permissions
`contents: read`, `pages: write`, `id-token: write`. Environment
`github-pages`, its URL is the published address. Timeout 10 min.

1. Head check again through the API (a re-run of only this job reuses
   `build`'s old output); if not current, note it and skip step 2.
2. `actions/deploy-pages` with the artifact name from `build`.

Upload and deploy are separate jobs, as in GitHub's Pages template:
`deploy-pages` lists artifacts through the artifact service, which may not
yet show an upload made moments earlier in the same job (three deploy
attempts on 2026-11-30 failed that way).

## Job `release`

Needs `deploy`; runs only when `deploy` reported `current=true`. Permission `contents: write`. Timeout 5 min.

1. Checkout with tags.
2. Tag nothing (and note why in the summary) when a `release-*` tag
   already points at `github.sha`, or when the newest `release-*` tag is a
   descendant of it (a newer publish already contains it). A re-run of only
   this job reuses `deploy`'s old output, so this is checked here; `main`
   moving on is not a reason to skip, because this commit stays live until
   the next deploy.
3. Pick the first free name of `release-YYYY-MM-DD`,
   `release-YYYY-MM-DD-2`, … (UTC date).
4. Create an annotated tag on the deployed commit and push only that tag.

## Concurrency

`group: pages-<ref>`; `cancel-in-progress` is true for pull requests and
false for `main`. On `main`, runs never overlap and only the newest pending
run is kept.

## Published site

- URL: `https://alek.ws/websudoku/`
- Contents: exactly `web/` (index.html, css/, js/, puzzles/).
- Shared links: `https://alek.ws/websudoku/?id=<id>`.
