# AutoHeal-QA - Release Checklist

This checklist covers how AutoHeal-QA versions are numbered and how a release moves from `develop` to `main`.

The package is private (`"private": true`) and proprietary (`UNLICENSED`). A release is a reviewed merge to `main` plus a version tag, **not** an npm publication. Changing the publication setting or the license requires the owner's explicit approval.

## Versioning policy

AutoHeal-QA follows [Semantic Versioning](https://semver.org/): `MAJOR.MINOR.PATCH`.

### What the version protects

The public surface consists of:

- the `autoheal-qa` and `autoheal-qa/reporter` entry points and everything they export, as listed in the [API reference](API.md)
- the documented [environment variables](API.md#environment-variables), their accepted values and their defaults
- the documented error messages and codes, and the AI result statuses and reasons
- the field names of `reports/autoheal/summary.json`
- the `sel:` log fingerprint format
- the `autoheal` CLI commands and options in the [CLI reference](CLI.md)
- the supported Node.js versions and the `@playwright/test` peer range

Anything else is internal: deep imports such as `autoheal-qa/dist/...`, undocumented exports of internal modules, log wording other than the documented messages, and the test suites.

### Which part to increase

| Change | Version part |
| --- | --- |
| Removing or renaming anything on the public surface, changing a documented default, or changing documented behaviour that consumers rely on | MAJOR |
| Raising the minimum Node.js version or the major version of the `@playwright/test` peer range | MAJOR |
| Adding to the public surface without changing what exists: a new export, an optional option, a new environment variable whose default keeps current behaviour, a new `summary.json` field, a new CLI command | MINOR |
| Fixes, documentation, and internal or test changes that leave the public surface unchanged | PATCH |

**Security fixes that make the framework fail closed** (for example, rejecting a policy that was wrongly accepted) may ship in a MINOR or PATCH release. Such a fix must keep AI recovery advisory-only, and the changelog must list it under "Behaviour changes" with migration notes.

Defaults never move in a less secure direction without a MAJOR release. AI recovery stays off, and external providers stay unauthorized, unless they are configured explicitly.

## 1. Prepare `develop`

- [ ] Every pull request planned for the release is merged into `develop`, and its CI passed.
- [ ] `CHANGELOG.md` lists every merged pull request that users would notice. Changes in behaviour are listed under "Behaviour changes" with migration notes.
- [ ] The version in `package.json` matches the changelog section. If it has to change, run `npm version <x.y.z> --no-git-tag-version`, which updates `package.json` and `package-lock.json` without creating a tag.
- [ ] The changelog section header carries the release date: `## [x.y.z] - YYYY-MM-DD`.
- [ ] The README's development status and "Verified Test Results" reflect the release, with counts from real runs only.
- [ ] `"private": true` and `"license": "UNLICENSED"` are unchanged, unless the owner has approved a change.

## 2. Verify locally on a clean checkout

Start from a fresh clone of `develop`, or a working tree with no local changes. Install exactly what the lockfile pins:

```powershell
npm ci
npx playwright install chromium
```

Run each check and record the real pass counts in the release pull request:

| Command | What it covers |
| --- | --- |
| `npm run typecheck` | TypeScript compilation of the whole repository |
| `npm run test:package` | Build, packed archive, installed-package consumer tests, documentation tests |
| `npm run test:cli` | `autoheal` CLI commands |
| `npm run test:reporting` | Reporter and report validation |
| `npm run test:reliability` | Self-healing reliability suite |
| `npm run test:ai:smoke` | OpenAI provider with mocked responses (no live call; also runs in `ci.yml`) |
| `npm run test:gemini:smoke` | Gemini provider with mocked responses (no live call; also runs in `ci.yml`) |
| `npm run test:dashboard` | Dashboard browser tests |
| `npm run test:chromium` | Main Playwright suite in Chromium |
| `npm audit` | Known vulnerabilities in dependencies |

Do **not** run `npm run test:ai:live` as part of a release. It calls the real OpenAI API, needs an API key and costs money. Run it only when the owner asks, and never in CI.

### Check the package contents

```powershell
npm pack --dry-run
```

The archive may contain only `package.json`, `README.md`, `bin/`, `docs/API.md`, `docs/CLI.md`, `docs/GETTING_STARTED.md` and `dist/`. The package integrity tests in `npm run test:package` enforce this list. Adding a file to the package means changing `files` in `package.json` and the integrity test together, and that needs the owner's approval.

Never commit `.env` files, API keys, generated archives (`*.tgz`), `reports/`, `test-results/` or temporary files.

## 3. Open the release pull request

Open a pull request from `develop` to `main`. Its description includes:

- the changelog section for the release
- the local results from step 2, with real counts
- anything not verified, stated plainly

### CI jobs

Every job below must pass, or be skipped by its path filter. A skipped job is not a failure, but say in the pull request which jobs were skipped.

| Job | Workflow |
| --- | --- |
| `TypeScript and Reporting Tests` | `ci.yml` |
| `CLI - ubuntu-latest` | `cli-ci.yml` |
| `CLI - windows-latest` | `cli-ci.yml` |
| `Dashboard Quality Checks` | `dashboard-ci.yml` |
| `SauceDemo E2E Integration` | `external-integration.yml` |
| `Package Integration - ubuntu-latest - Node 22` | `package-ci.yml` |
| `Package Integration - ubuntu-latest - Node 24` | `package-ci.yml` |
| `Package Integration - windows-latest - Node 22` | `package-ci.yml` |
| `Package Integration - windows-latest - Node 24` | `package-ci.yml` |
| `TypeScript, Cross-Browser and Reliability Tests` | `playwright.yml` |

The CLI, External Integration and Package Integration workflows are path-filtered. They run only when the release diff touches their paths.

If "Install Playwright browsers" stalls on an Ubuntu package mirror, cancel the run and re-run it. Do not change tests to get past an infrastructure failure.

## 4. Merge and tag (owner)

The owner reviews and merges the release pull request. Then the owner tags the merge commit on `main`:

```powershell
git switch main
git pull --ff-only origin main
git tag -a v1.0.0 -m "AutoHeal-QA 1.0.0"
git push origin v1.0.0
```

Use the version being released in place of `1.0.0`. Tags are never moved or deleted once pushed. A mistake is fixed with a new PATCH release.

## 5. After the release

- [ ] Add an empty `## [Unreleased]` section at the top of `CHANGELOG.md`, and update the comparison links at the bottom.
- [ ] If `main` now has commits that `develop` lacks, such as the release merge commit, merge `main` into `develop` through a pull request.
- [ ] Update the README's project status.
