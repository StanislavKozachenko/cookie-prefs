# Contributing

## Reporting bugs

Open an issue with the entry point (`cookie-prefs`, `cookie-prefs/react`, `cookie-prefs/script`, `cookie-prefs/next`, `cookie-prefs/theme`, `cookie-prefs/theme/server`, `cookie-prefs/theme/next` or `cookie-prefs/theme/color`), the versions of cookie-prefs, React, Next.js and Node.js, and a minimal reproduction.

## Development setup

Development needs Node.js 22 or newer (`.nvmrc` pins 22, so `nvm use` picks it); CI tests on Node.js 22 and 24. This is a toolchain requirement only: the published package declares no `engines`, so apps can install it on any Node.js version their Next.js and React support. Run `npm ci` to install.

## End-to-end tests

`e2e/` holds a Next.js app (App Router, plus a few Pages Router routes for the theme preset) and a Playwright suite (Chromium, Firefox and WebKit, production build) that run against the package packed from your checkout. Run one Next major at a time:

```bash
npm run e2e -- 16        # 14, 15 or 16: build and pack the package, install and build the app, run the tests
npm run e2e -- 15 test   # only the tests, against the app built last time (steps: pack, app, test)
npm run e2e -- 16 test -- -g theme   # arguments after the second `--` go to Playwright
npm run e2e -- 16 test -- --project firefox   # one browser: chromium, firefox or webkit
```

The first run installs `e2e/`'s dependencies, and the `test` step installs the browsers it runs (all three, or those picked with `--project`). The browsers' system libraries need root and are not installed by the script: if a browser fails to launch for a missing library, run `cd e2e && sudo npx playwright install-deps chromium firefox webkit`. The app is generated into `e2e/.apps/next<major>` (gitignored) from `e2e/app/` (`app/` and `pages/`), with the versions pinned in `e2e/versions.json`; the specs are in `e2e/tests/`. The app is built once per run and every browser tests the same `next start`. CI runs the three majors in parallel as the `e2e` job, each with all three browsers; on failure it uploads the Playwright report and traces. The CI e2e jobs run in the official Playwright image (`mcr.microsoft.com/playwright:v<version>-noble`, with the `@playwright/test` version read from `e2e/package-lock.json`), which already holds the three browsers and their system libraries: nothing is installed with apt and the script's browser install finds them in place.

SSR outside Next.js is covered by `e2e/react-router/`, a React Router 7 app in framework mode with its own `package.json` and lockfile, and the specs in `e2e/tests/react-router/`. It takes the same steps and Playwright arguments:

```bash
npm run e2e -- react-router                         # pack, then npm ci, install the tarball, typecheck and build the app, run the tests
npm run e2e -- react-router test -- --project chromium
```

The `app` step installs the tarball with `npm install --no-save`, so the committed lockfile does not change; the tests run against `react-router-serve` of the production build, except `dev-checks.spec.ts`, which also loads the app from its Vite dev server (`react-router dev`, started next to it on port 3201) to see the package's development-only checks run. CI runs it as the `e2e-react-router` job.

Playwright's WebKit is not Safari: it does not reproduce Safari's tracking prevention, so the 7-day cap on script-written cookies (see [docs/security.md](docs/security.md)) is not covered by the suite.

## Submitting changes

Nothing is pushed to `main` directly.

1. Open (or pick) an issue
2. Branch from `main`: `feat/...`, `fix/...`, `docs/...`, `ci/...`, `chore/...`
3. Make the change and add tests
4. Run `npm run lint`, `npm run typecheck`, `npm run build`, `npm test`, `npm run check:package` and `npm run size`; all must pass
5. Open a pull request with `Closes #N` in the body; CI runs automatically
6. A maintainer reviews and merges

CI runs only the jobs a pull request can affect: the OS and Node.js matrix, the dependency audit, the React 18 job and the e2e jobs when the package changes (anything outside `demo/`, `e2e/` and the docs), the e2e jobs alone for a change in `e2e/` (only the React Router job for `e2e/react-router/` and `e2e/tests/react-router/`, only the Next.js jobs for `e2e/app/` and `e2e/versions.json`), the demo job for a change in `demo/`, and none of them for Markdown, `docs/` and `demo/gif/` only (no job installs the gif scripts). A change to a workflow or its scripts, and every push to `main`, runs everything. `CI ok` is the one required check: it is green when every job that had to run passed. A new push to a pull request cancels its previous run. `CHANGELOG pre-check` is a notice, never a failure: it says whether anything releasable (`feat`, `fix`, `refactor`, `perf`, `docs`, `ci`) has landed since the last tag, counting the pull request's title.

Criteria for 1.0 are in [docs/roadmap.md](docs/roadmap.md).

## Commit style

[Conventional Commits](https://www.conventionalcommits.org/) with a scope, one short lowercase subject line:

```text
feat(core): add cookie parser
fix(next): read cookies in route handlers
docs: add contributing guide
ci: add test matrix
```

- `feat` goes under **Added**, `fix` under **Fixed**, `refactor` / `perf` / `docs` / `ci` under **Changed** in the CHANGELOG; `chore` and `test` are not listed
- Mark a breaking change with `!` (`feat(core)!: ...`); it goes under **Breaking**
- No `Closes #N` in commit messages, only in the PR body; no co-author trailers

## Layout

```text
src/index.ts          cookie-prefs (zero-dependency core)
src/core/             core internals: builder, cookie, store, sync, reflect, types, standard-schema
src/react/index.tsx   cookie-prefs/react
src/script/index.ts   cookie-prefs/script
src/next/index.tsx    cookie-prefs/next
src/theme/index.tsx   cookie-prefs/theme
src/theme/server/     cookie-prefs/theme/server
src/theme/next/       cookie-prefs/theme/next
src/theme/color/      cookie-prefs/theme/color
e2e/                  Next.js app template, React Router app and Playwright suite (not published)
demo/                 live demo, a standalone Next.js app using cookie-prefs from npm (not published)
```

Tests go in the `__tests__` folder next to the code they cover: `src/core/__tests__/`, `src/react/__tests__/`, `src/script/__tests__/`, `src/next/__tests__/`, `src/theme/__tests__/`, `src/theme/server/__tests__/`, `src/theme/next/__tests__/` and `src/theme/color/__tests__/`. Vitest runs `*.test.ts` and `*.test.tsx`; `*.test-d.ts` files are type tests, checked by `npm run typecheck`.

The core must keep zero runtime dependencies and stay within the 2 KB gzip budget (`npm run size`).

## Releases

Releases are published by the maintainer with the manual **Release** workflow (Actions, Release, Run workflow, pick patch / minor / major). It needs a `RELEASE_TOKEN` secret (contents write access) and npm trusted publishing set up for the repository (see below for the first release).

The workflow checks and builds first, then publishes to npm, then commits the version bump and changelog to `main`, creates the tag and the GitHub release. If a step after the publish fails, fix the cause and re-run with the same bump: the publish is skipped when that version is already on npm. If the bump commit already landed, do not re-run; create the missing tag and release by hand.

### The demo after a release

The demo (`demo/`) installs `cookie-prefs` from npm. When a Release run succeeds, the **Demo bump** workflow (`demo-bump.yml`) moves it to the new version; it is a separate workflow, so nothing in it can fail or undo the release.

1. It takes the version from `package.json` on `main` and waits (up to 15 minutes) until npm can install it: a fresh publish takes a few minutes to become installable.
2. It sets `cookie-prefs` to `^<version>` in `demo/package.json` and `demo/package-lock.json`, and fails if npm changed anything else in the lockfile. If the demo is already on that version it stops there.
3. It commits both files to `chore/demo-cookie-prefs-<version>` through the API (a Verified commit, like the release bump) and opens the pull request `chore(demo): bump cookie-prefs to <version>` with `RELEASE_TOKEN`, so CI runs on it.
4. It enables auto-merge (squash): the pull request merges when `CI ok` is green and Vercel deploys the demo from `main`. If the `Demo app` job fails, the release changed something the demo uses; the pull request stays open until the demo is fixed on its branch.

To run it by hand (a Release run that failed after publishing, or a re-run): Actions, Demo bump, Run workflow, with the version or empty for the one in `package.json` on `main`. Re-runs reuse the branch and the open pull request. `RELEASE_TOKEN` needs pull request write access for this, besides contents. Dependabot ignores `cookie-prefs` in `demo/`; this workflow owns it.

### First release

Trusted publishing can only be configured for a package that already exists on npm, so 0.1.0 is published by hand. Later releases come from the workflow and carry a provenance attestation; the manually published 0.1.0 has none.

1. Bump locally with `npm version 0.1.0 --no-git-tag-version` and do not commit it. A plain `npm version` would create a commit and a local tag, while the workflow creates the tag through the API.
2. Run `npm run build`, then `npm pack --dry-run` and check that the listing includes `dist` (`dist` is gitignored and `npm pack` runs no build).
3. Run `npm publish`. The `prepublishOnly` script lints, type-checks, builds, tests and checks the package first.
4. Discard the local version change (`git checkout package.json package-lock.json`).
5. On npmjs.com, open the package settings and configure the trusted publisher: this repository and the workflow file `release.yml`.
6. Add the `RELEASE_TOKEN` secret, then run the Release workflow with `minor`. It computes 0.1.0, finds it on npm and skips publishing, commits the bump and the changelog, creates the tag and the GitHub release.
