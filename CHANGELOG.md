# Changelog

This file records every notable change to AutoHeal-QA.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Version numbers follow the [versioning policy](docs/RELEASE_CHECKLIST.md#versioning-policy).

## [Unreleased]

### Added

- The package now includes the [API reference](docs/API.md), so an installed copy has it at `node_modules/autoheal-qa/docs/API.md` next to the CLI reference and Getting Started guide. A new package test checks that every relative link in the packaged `docs/` files points to a file that is also in the package.

### Changed

- CI now runs the mocked OpenAI and Gemini provider smoke tests (`npm run test:ai:smoke` and `npm run test:gemini:smoke`) in the `TypeScript and Reporting Tests` job. No workflow ran them before, which is how GEMINI-005 failed unnoticed until [#55]. They use an injected `fetch` and make no real API call. The live OpenAI test (`npm run test:ai:live`) still never runs in CI.

## [1.0.0] - 2026-12-05

Standalone Framework V1 (Phase 5.5.4), the first versioned release. The public API is described in the [API reference](docs/API.md). The package stays private (`"private": true`) and proprietary (`UNLICENSED`).

### Behaviour changes

Read these before upgrading from a pre-V1 development build (PR #47 or earlier).

1. **Importing the package no longer loads `.env` or checks the demo application's settings.** Earlier builds loaded `.env` through `dotenv` and validated `BASE_URL`, `WORKERS`, `HEADLESS`, `ACTION_TIMEOUT`, `TEST_TIMEOUT` and `TEST_ENV` as soon as the package was imported. They also required `BASE_URL` whenever `TEST_ENV` was not `demo`. V1 reads `process.env` only, and only the [variables it documents](docs/API.md#environment-variables). `SELF_HEALING_ENABLED` still defaults to `false`.
   *Migration:* load your `.env` file yourself, for example with `node --env-file=.env` or `dotenv` in your Playwright configuration. ([#48])
2. **`PolicyEnforcedSelfHealingLocator` fails closed on an invalid or unauthorized policy.** Its constructor now rejects a policy object with a missing field, an unsupported value, or a flag that is not a real boolean, throwing `INVALID_AI_RUNTIME_CONFIG`. Before this, the string `"false"` counted as truthy and could turn AI recovery on. The constructor also applies the same external-request and production rules as `createSelfHealingRuntime`, throwing `EXTERNAL_AI_NOT_AUTHORIZED`, `PRODUCTION_AI_NOT_AUTHORIZED` or `AI_ENVIRONMENT_NOT_ALLOWED`. It keeps a frozen copy of the policy, so later changes to the object passed in have no effect. ([#48], [#49])
3. **An empty `AI_PROVIDER` or `TEST_ENV` now takes the default.** An empty value means `disabled` and `demo` respectively, as for the boolean variables. Earlier builds threw `INVALID_AI_PROVIDER` or `INVALID_TEST_ENV`. ([#49])
4. **Console logs no longer contain selectors.** Log lines carry a fingerprint instead: `sel:` followed by the first 12 hexadecimal characters of the selector's SHA-256 hash. Thrown error messages, test attachments and `reports/autoheal/summary.json` still contain the full selector.
   *Migration:* update any log parsing that matched raw selectors. ([#52])

### Added

- Native ESM build of the reporter. `autoheal-qa/reporter` now serves ESM to `import` and CommonJS to `require`, each with type declarations. ([#48])
- Public type exports `AIProvider`, `AILocatorRequest`, `AILocatorCandidate` and `AIRecoveryOptions`. ([#48])
- Strict TypeScript consumer tests for CommonJS, ESM, the reporter and the public types, including tests that reject invalid usage. ([#48])
- Package CI matrix: Node.js 22 and 24 on Ubuntu and Windows. ([#48])
- npm scripts `test:api`, `test:policy` and `test:locator-config` for focused package checks. ([#48])
- README section "AI Provider Trust Model": which runtime policy applies to the built-in OpenAI, Gemini and mock providers and to a custom `AIProvider`, and exactly what any provider receives. ([#51])
- [API reference](docs/API.md). Its TypeScript examples are compiled against the installed package in CI, and tests keep its environment-variable table and export list in step with the source. ([#53])
- This changelog and the [release checklist](docs/RELEASE_CHECKLIST.md), with tests that check the npm script names and CI job names they cite. ([#54])

### Changed

- `npm run build` removes the old `dist/` before compiling, so deleted sources cannot leave stale files in the package. ([#48])
- CI browser installs no longer hang until the job times out. The apt mirror now retries (`Acquire::Retries 3`, 60-second timeouts), each install step is limited to 12 minutes, and a failed install is retried once. ([#50])

### Fixed

- Package integrity tests passed `tar` an absolute Windows path, which GNU tar read as a remote host (`C:` as `host:path`). They now pass a workspace-relative archive name. ([#48])
- Reliability test REL-001 failed intermittently on a cold browser start because its primary-selector timeout was 100 ms. It now waits up to 2000 ms. ([#49])
- Gemini smoke test GEMINI-005 expected the whole call to fail on an unsafe candidate. Since November 18 the Gemini provider drops unsafe candidates and keeps the safe ones, so the test failed on every run. It now checks that behaviour. ([#55])

## Before 1.0.0

Development builds up to Phase 5.5.3 (PR #47) were not versioned. See the README's development progress table and milestone list for that history.

[Unreleased]: https://github.com/DulajAR/autoheal-qa/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/DulajAR/autoheal-qa/tree/v1.0.0
[#48]: https://github.com/DulajAR/autoheal-qa/pull/48
[#49]: https://github.com/DulajAR/autoheal-qa/pull/49
[#50]: https://github.com/DulajAR/autoheal-qa/pull/50
[#51]: https://github.com/DulajAR/autoheal-qa/pull/51
[#52]: https://github.com/DulajAR/autoheal-qa/pull/52
[#53]: https://github.com/DulajAR/autoheal-qa/pull/53
[#54]: https://github.com/DulajAR/autoheal-qa/pull/54
[#55]: https://github.com/DulajAR/autoheal-qa/pull/55
