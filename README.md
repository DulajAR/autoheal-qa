# AutoHeal QA

**AI-Powered Self-Healing Test Automation Framework**

A TypeScript-based test automation framework built with **Playwright, Node.js, and Hybrid AI**, designed to improve automated testing reliability through controlled locator recovery, secure AI integration, and structured test reporting.

[![Playwright](https://img.shields.io/badge/Playwright-Test%20Automation-2EAD33)](https://playwright.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-7.x-3178C6)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-22%2B-339933)](https://nodejs.org/)
![Status](https://img.shields.io/badge/Status-Active%20Development-blue)
![License](https://img.shields.io/badge/License-Proprietary-red)

## Overview

AutoHeal QA is a modular test automation framework combining traditional Playwright automation with deterministic self-healing and optional AI-assisted locator recovery.

When an application's user interface changes, the framework can evaluate trusted fallback locators and request AI-generated alternatives.

Candidate selectors are validated, ranked, and evaluated against defined recovery policies.

**AI-generated suggestions are advisory-only and are not automatically executed.**

The framework emphasizes:

- Reliable test execution
- Deterministic locator recovery
- Secure AI integration
- Explainable recovery decisions
- Structured diagnostics and reporting
- Portable npm package integration
- Developer-friendly tooling
- Extensible architecture

## Documentation

| Document | Contents |
|---|---|
| [Getting Started](docs/GETTING_STARTED.md) | Install the package into a Playwright project and run a first test |
| [API Reference](docs/API.md) | Public API, options, environment variables, AI recovery policy, reporter output and errors |
| [CLI Reference](docs/CLI.md) | `autoheal` commands: `doctor`, `init`, `--help`, `--version` |
| [Changelog](CHANGELOG.md) | Notable changes per version, including behaviour changes with migration notes |
| [Release Checklist](docs/RELEASE_CHECKLIST.md) | Versioning policy and the release procedure |

## Compatibility

| Component | Supported | Verified by |
|---|---|---|
| Node.js | 22 or later (`engines: >=22`) | Package CI on Node.js 22 and 24 |
| Operating systems | Ubuntu and Windows | Package CI and CLI CI on `ubuntu-latest` and `windows-latest` |
| `@playwright/test` | `^1.64.1` (peer dependency) | Installed-package consumer tests |
| Module formats | CommonJS API; reporter in CommonJS and native ESM | CommonJS and ESM consumer tests |
| TypeScript | Bundled type declarations, strict mode | Strict TypeScript consumer tests, including the API reference examples |

Node.js versions other than 22 and 24, and macOS, are not tested in CI.

## Key Features

### 1. Playwright Automation Core

- TypeScript-based automation
- Chromium, Firefox, and WebKit configurations
- Page Object Model architecture
- Reusable fixtures and utilities
- Environment-based configuration
- Smoke and regression tests
- Screenshots, videos, and traces
- Configurable timeouts and retries

### 2. Deterministic Self-Healing

- Primary locator validation
- Trusted fallback locator evaluation
- Confidence-based acceptance
- Unique-match validation
- Visibility validation
- Controlled recovery failures
- Structured healing events
- Policy-enforced locator recovery

### 3. Hybrid AI Recovery

Supported AI provider integrations:

- OpenAI
- Google Gemini
- Mock AI provider for deterministic testing

Recovery capabilities include:

- Sanitized DOM context extraction
- Structured AI recovery requests
- Explicit provider authorization
- Confidence thresholds
- Candidate validation
- Timeout enforcement
- Error classification
- Advisory-only suggestions

External AI requests are governed by runtime configuration and authorization controls.

### 4. Intelligent Candidate Ranking

AI-generated candidates are evaluated using:

- Selector validity
- Confidence scores
- Element uniqueness
- Element visibility
- Duplicate detection
- Deterministic ranking

Invalid or unsafe candidates are rejected according to validation policies.

### 5. Explainable AI Recovery

The explainability system supports:

- Accepted candidate records
- Rejected candidate records
- Not-evaluated candidate records
- Validation rejection reasons
- Ranking rejection reasons
- Duplicate-selector diagnostics
- Validation timeout explanations
- Candidate identity preservation
- Evaluation counts
- Validation duration metrics

Diagnostic records are designed to minimize exposure of sensitive selectors and DOM content.

### 6. AI Provider Reliability

- Provider request timeouts
- Retry policies
- Bounded backoff
- Request cancellation
- AbortSignal support
- Response validation
- Error classification
- Runtime authorization
- Provider diagnostics
- Controlled handling of late responses
- Fail-closed recovery behavior

### 7. Automated Reporting

Supported reporting capabilities include:

- Playwright HTML reports
- JUnit XML reports
- AutoHeal JSON summaries
- Execution statistics
- Self-healing metrics
- AI recovery metrics
- Candidate evaluation analytics
- Recovery confidence statistics

### 8. Portable Developer CLI

AutoHeal QA provides a command-line interface for framework diagnostics and non-destructive project initialization.

Available commands:

- `autoheal --help`
- `autoheal --version`
- `autoheal doctor`
- `autoheal doctor --project <path>`
- `autoheal init`
- `autoheal init --project <path>`

The CLI supports diagnostics in both the framework repository and independently configured Playwright projects.

### 9. npm Package Integration

The framework provides package entry points for:

- Public framework API
- Custom Playwright reporter
- Portable CLI

The package has been validated using a locally generated npm archive installed into a separate consumer project.

**The package is currently private and has not been published to the public npm registry.**

### 10. CI/CD Integration

GitHub Actions supports automated regression validation.

Development follows a feature-branch workflow with pull requests targeting `develop`.

## Technology Stack

| Technology | Purpose | Status |
|---|---|---|
| TypeScript | Framework implementation | Implemented |
| Node.js | Runtime | Implemented |
| Playwright | Browser automation | Implemented |
| OpenAI API | AI recovery provider | Integrated |
| Google Gemini API | AI recovery provider | Integrated |
| GitHub Actions | CI/CD | Implemented |
| npm | Package distribution tooling | Implemented locally |
| NestJS | Backend API | Planned |
| Next.js | Web dashboard | Planned |
| PostgreSQL | Persistent storage | Planned |
| Ollama | Local AI integration | Planned |

## Getting Started

There are two supported development workflows:

1. Work directly with the AutoHeal QA framework repository.
2. Install a locally packaged version into an independent Playwright project.

### Prerequisites

- Node.js 22 or later
- npm
- Git
- Playwright browser dependencies

## Framework Development Installation

Clone the repository:

```bash
git clone https://github.com/DulajAR/autoheal-qa.git
cd autoheal-qa
```

Install dependencies:

```bash
npm install
```

Install Chromium:

```bash
npx playwright install chromium
```

Build the framework:

```bash
npm run build
```

Verify TypeScript:

```bash
npm run typecheck
```

### Environment Configuration

Create a local environment configuration from the example:

```powershell
Copy-Item .env.example .env
```

Configure the environment values required for your testing scenario.

Never commit credentials, API keys, or sensitive configuration values.

AI provider access requires explicit authorization through framework runtime configuration.

## Install AutoHeal QA in Another Project

The framework can be packaged locally and installed into an independent Playwright project.

### Step 1: Build the Package

From the AutoHeal QA repository:

```powershell
npm install
npm run build
npm pack
```

This creates a local archive similar to:

```text
autoheal-qa-1.0.0.tgz
```

### Step 2: Create a Consumer Project

```powershell
mkdir autoheal-consumer
cd autoheal-consumer
npm init -y
npm install -D @playwright/test@^1.64.1
npx playwright install chromium
```

### Step 3: Install AutoHeal QA

Install the package using the actual path to your generated archive.

Example:

```powershell
npm install "E:\gitHubRepos\autoheal-qa\autoheal-qa-1.0.0.tgz"
```

### Step 4: Initialize Playwright

```powershell
npx --no-install autoheal init
```

For a fresh consumer project, this creates `playwright.config.cjs` and `tests/autoheal.example.spec.cjs`. Existing files are preserved.

### Step 5: Verify the generated files

```powershell
Test-Path playwright.config.cjs
Test-Path tests/autoheal.example.spec.cjs
```

For existing projects, inspect the existing configuration and ensure the AutoHeal reporter is registered. See the [Getting Started Guide](docs/GETTING_STARTED.md) for manual configuration.

### Step 6: Run Diagnostics

```powershell
npx --no-install autoheal doctor
```

The diagnostic command checks:

- Node.js compatibility
- npm availability
- Playwright dependency
- Playwright configuration
- AutoHeal reporter availability

### Step 7: Execute Tests

```powershell
npx playwright test --config=playwright.config.cjs
```

### Step 8: Verify the Report

```powershell
Test-Path reports/autoheal/summary.json
```

The report contains test execution statistics and available healing and AI recovery analytics.

### Step 9: Inspect Public API Exports

```powershell
node -e "console.log(Object.keys(require('autoheal-qa')))"
```

Verified runtime exports:

- `createSelfHealingRuntime`
- `loadAIRuntimeConfig`
- `PolicyEnforcedSelfHealingLocator`
- `SelfHealingLocator`

For more information:

- [Getting Started Guide](docs/GETTING_STARTED.md)
- [API Reference](docs/API.md), including the public types
- [CLI Documentation](docs/CLI.md)

## Developer CLI

Display available commands:

```powershell
npx --no-install autoheal --help
```

Display version:

```powershell
npx --no-install autoheal --version
```

Check the current project:

```powershell
npx --no-install autoheal doctor
```

Check another existing project:

```powershell
npx --no-install autoheal doctor --project ./client-project
```

The `--project` argument must reference an existing directory.

Initialize the current project:

```powershell
npx --no-install autoheal init
```

Initialize another existing project:

```powershell
npx --no-install autoheal init --project ./client-project
```

Initialization requires an existing Node.js project with Playwright and AutoHeal-QA installed. Existing configurations and starter tests are preserved. Dependencies are not installed automatically.

## Running Framework Tests

### Chromium Tests

```bash
npm run test:chromium
```

### All Configured Projects

```bash
npm test
```

### Smoke Tests

```bash
npm run test:smoke
```

### Regression Tests

```bash
npm run test:regression
```

### TypeScript Validation

```bash
npm run typecheck
```

### CLI Tests

```bash
npm run test:cli
```

### Reporting Tests

```bash
npm run test:reporting
```

### Reliability Tests

```bash
npm run test:reliability
```

### Build

```bash
npm run build
```

## Verified Test Results

### Standalone Framework V1 Release Candidate — December 5, 2026

Final regression from the [Release Checklist](docs/RELEASE_CHECKLIST.md): a fresh clone of the release candidate (`develop` with PRs #48-#56 merged), dependencies installed with `npm ci`, and no `.env` file. Run on Windows 11 with Node.js 24.21.0 and Playwright 1.64.1.

| Check | Result |
|---|---|
| `npm run typecheck` | Passed |
| `npm run test:package` | 94/94 passed |
| `npm run test:cli` | 54/54 passed |
| `npm run test:reporting` | 99/99 passed |
| `npm run test:reliability` | 14/14 passed |
| `npm run test:ai:smoke` (mocked OpenAI) | 4/4 passed |
| `npm run test:gemini:smoke` (mocked Gemini) | 14/14 passed |
| `npm run test:dashboard` | 8/8 passed |
| `npm run test:chromium` | 329 passed, 1 skipped (LIVE-001, which runs only when live AI is explicitly enabled) |
| `npm audit` | 0 vulnerabilities |
| `npm pack --dry-run` | 174 files, 84.4 kB: only `package.json`, `README.md`, `bin/`, `docs/CLI.md`, `docs/GETTING_STARTED.md` and `dist/` |

No live AI requests were made, and the run left the clone's working tree unchanged. In CI, the pull requests for this phase passed all their checks, including Package Integration on Node.js 22 and 24 across Ubuntu and Windows.

### Independent Consumer Integration — November 21, 2026

| Verification | Result |
|---|---|
| Local npm archive installation | Passed |
| Node.js diagnostic | Passed |
| npm diagnostic | Passed |
| Playwright dependency diagnostic | Passed |
| Playwright configuration diagnostic | Passed |
| AutoHeal reporter diagnostic | Passed |
| Consumer integration test | 1 passed |
| Consumer integration failures | 0 |
| Public API exports | Verified |
| JSON report generation | Passed |

The consumer test ran successfully using Chromium.

Generated report:

```text
reports/autoheal/summary.json
```

Reported execution statistics:

```text
Overall status: passed
Total attempts: 1
Passed attempts: 1
Failed attempts: 0
```

No locator healing or AI recovery was triggered in this basic consumer integration test.

### Project Initialization — November 23, 2026

| Verification | Result |
|---|---|
| Fresh packaged consumer initialization | Passed |
| Generated starter test | 1 passed |
| Repeated initialization | Existing files preserved |
| Environment diagnostics | 5/5 passed |
| PR #46 CI checks | 6/6 passed |

### CLI Regression Tests — November 24, 2026

| Metric | Result |
|---|---|
| Total tests | 44 |
| Passed | 44 |
| Failed | 0 |


### Installed-Package Integration — November 24, 2026

| Verification | Result |
|---|---|
| Package integration tests | 13/13 passed |
| Playwright recovery scenarios | 7/7 passed |
| CLI regression tests | 44/44 passed |
| Reporting regression tests | 99/99 passed |
| Deterministic healing events | 1 |
| AI advisory suggestions | 1 |
| AI recovery failures | 0 |
| Automatic AI healing | 0 |
| TypeScript validation | Passed |
| Production build | Passed |
| Local Windows validation | Passed |

AI recovery was validated using a controlled mock provider
and an isolated HTTPS browser fixture. AI-generated locator
suggestions remain advisory-only.

Cross-platform package integration is configured through
GitHub Actions for Windows and Linux.

### Historical Chromium Regression — November 9, 2026

| Metric | Result |
|---|---|
| Total tests | 226 |
| Passed | 226 |
| Failed | 0 |
| Execution time | 45.6 seconds |
| Explainability tests | 11 passed |
| Healing events | 5 |
| AI recovery evaluations | 4 |

These figures describe recorded test executions, not guaranteed results for future runs.

## Test Reports

Execute tests:

```bash
npm run test:chromium
```

Open the Playwright HTML report:

```bash
npm run report
```

Example report structure:

```text
reports/
├── html/
├── junit/
│   └── results.xml
└── autoheal/
    └── summary.json
```

The custom AutoHeal summary provides execution, healing, and AI recovery metrics.

## Development Progress

| Phase | Description | Status |
|---|---|---|
| Phase 1 | Playwright Automation Core | Completed |
| Phase 2 | Deterministic Self-Healing | Implemented |
| Phase 3 | AI-Assisted Recovery | Implemented |
| Phase 4.0 | AI Provider Security and Reliability | Implemented |
| Phase 4.1 | Candidate Ranking and Validation | Completed |
| Phase 4.1.1 | Validation Reliability Hardening | Completed |
| Phase 4.2 | Explainable AI Recovery | Completed |
| Phase 4.3 | Recovery Analytics and Reporting | Implemented |
| Phase 5 | Package Adoption and Developer Experience | In progress |
| Phase 5.5.1 | Developer Installation and Quick Start | Validated locally |
| Phase 5.5.2 | Developer Project Initialization | Completed (PR #46) |
| Phase 5.5.3 | Developer Adoption and Package Integration Hardening | Completed (PR #47) |
| Phase 5.5.4 | Standalone Framework V1 Stabilization | Completed (v1.0.0, PRs #48-#59) |
| Phase 6 | Backend API and Web Dashboard | Planned |
| Phase 7 | Production Readiness | Planned |

## Roadmap

Standalone Framework V1 was released as `v1.0.0` on December 5, 2026. Changes after the release are collected under `[Unreleased]` in the [Changelog](CHANGELOG.md).

Completed during Phase 5.5: CLI initialization regression tests, automated installed-package consumer tests, and package compatibility CI on Node.js 22 and 24 across Ubuntu and Windows.

Later development priorities include:

- Developer onboarding improvements
- Real-world locator recovery testing
- Multi-project test management
- Persistent execution history
- NestJS backend services
- Next.js dashboard
- PostgreSQL integration
- Optional local AI providers
- Production security validation

## Development Workflow

The project follows a Git branching strategy:

```text
main
└── develop
    ├── feature/playwright-core
    ├── feature/ai-recovery-reliability
    ├── feature/cli-portability
    └── feature/developer-experience
```

Changes are developed in feature branches, validated with automated tests, and submitted through pull requests.

### Selected Milestones

- [PR #27 - Intelligent Candidate Ranking](https://github.com/DulajAR/autoheal-qa/pull/27)
- [PR #28 - AI Validation Reliability Hardening](https://github.com/DulajAR/autoheal-qa/pull/28)
- [PR #29 - Explainable AI Recovery](https://github.com/DulajAR/autoheal-qa/pull/29)
- [PR #36 - AI Recovery Reliability](https://github.com/DulajAR/autoheal-qa/pull/36)
- [PR #44 - Portable npm Distribution](https://github.com/DulajAR/autoheal-qa/pull/44)
- [PR #46 - Non-destructive Project Initialization](https://github.com/DulajAR/autoheal-qa/pull/46)
- [PR #47 - Developer Adoption and Package Integration Hardening](https://github.com/DulajAR/autoheal-qa/pull/47)
- [PR #48 - V1 Public API, Package Compatibility and CI Matrix](https://github.com/DulajAR/autoheal-qa/pull/48)
- [PR #49 - Fail-closed AI Runtime Policy Validation](https://github.com/DulajAR/autoheal-qa/pull/49)
- [PR #52 - Selector Redaction in Console Logs](https://github.com/DulajAR/autoheal-qa/pull/52)
- [PR #53 - V1 API Reference](https://github.com/DulajAR/autoheal-qa/pull/53)
- [PR #54 - V1 Changelog and Release Checklist](https://github.com/DulajAR/autoheal-qa/pull/54)

## Project Goals

AutoHeal QA aims to provide an extensible automation framework for software engineering and QA teams.

Primary goals include:

- Reduce maintenance caused by changing UI locators
- Improve automated test diagnostics
- Provide explainable AI-assisted recovery
- Support repeatable testing
- Improve framework portability
- Enable integration into independent projects
- Provide structured execution analytics
- Integrate with professional CI/CD workflows

## Current Limitations

AutoHeal QA remains under active development.

- AI-generated locator suggestions are advisory-only.
- Version 1.0.0 records the outcome of AI recovery (status, provider, confidence), but not the suggested selector itself.
- AI recovery runs only on pages loaded over HTTP or HTTPS.
- The npm package has not been publicly published.
- Initialization preserves existing configurations; existing projects may require manual reporter configuration.
- Automated installed-package consumer testing covers installation, initialization, CLI execution, locator recovery, runtime policy enforcement, and reporting.
- Controlled installed-package recovery validation is complete; broader application compatibility testing is ongoing.
- Local AI integration is planned.
- A custom `AIProvider` is used only when its `name` is `"mock"`, and is then trusted as a local provider without external-request or production authorization. See [AI Provider Trust Model](#ai-provider-trust-model).
- Multi-project management is not yet complete.
- Backend and dashboard development is planned.
- Additional security and production validation are required.

## Security

- Never commit API keys or credentials.
- Keep sensitive environment values outside version control.
- Require explicit authorization for external AI providers.
- Sanitize DOM context before provider requests.
- Validate AI-generated locator candidates.
- Preserve fail-closed recovery behavior.
- Avoid exposing sensitive selectors in diagnostics. Console logs carry a fingerprint (`sel:` followed by 12 hexadecimal characters of the selector's SHA-256 hash) instead of the selector. Thrown errors and reports keep the full selector so failing tests can be fixed.

### AI Provider Trust Model

AI recovery can call three kinds of provider. Runtime policy applies differently to each:

| Provider | How it is supplied | Policy that applies |
|---|---|---|
| Built-in `openai` / `gemini` | `createSelfHealingRuntime` with `AI_PROVIDER=openai` or `gemini` | Requires `AI_RECOVERY_ENABLED=true`, `AI_ALLOW_EXTERNAL_REQUESTS=true`, `TEST_ENV` of `development`, `staging` or `production`, and `AI_ALLOW_PRODUCTION_ENVIRONMENT=true` for production |
| Built-in `mock` | `createSelfHealingRuntime` with `AI_PROVIDER=mock` | Requires `AI_RECOVERY_ENABLED=true`; makes no network requests |
| Custom `AIProvider` you implement | Passed to `SelfHealingLocator` or `PolicyEnforcedSelfHealingLocator` | Called only if its `name` is `"mock"`; any other name ends recovery with `DISABLED` / `PROVIDER_NOT_ALLOWED` and the provider is never called |

What this means for a custom provider:

- AutoHeal QA recognizes the local mock by its name. A custom provider named `"mock"` is trusted as a local provider; the framework does not inspect what its code does, including whether it makes network requests. Treat it as your own code, with your own data-handling responsibility.
- `AI_ALLOW_EXTERNAL_REQUESTS` and `AI_ALLOW_PRODUCTION_ENVIRONMENT` gate only the built-in OpenAI and Gemini providers. They do not restrict a custom provider.
- With `PolicyEnforcedSelfHealingLocator`, the runtime configuration still decides whether AI recovery runs at all (`recoveryEnabled` must be `true` and the provider label must not be `disabled`), and the caller must also pass `aiRecovery: { enabled: true }`.
- Plain `SelfHealingLocator` applies no runtime policy: the caller's `aiRecovery.enabled` option alone decides. Use `createSelfHealingRuntime` or `PolicyEnforcedSelfHealingLocator` when environment policy must apply.

What any provider receives:

- The primary selector, only when it is a simple `#id`, `.class` or `[data-testid=...]` selector. Any other selector ends AI recovery before the provider is called.
- A sanitized page snapshot: at most 100 interactive elements, each limited to tag, `id`, `data-testid`, `name`, `role` and input type. Element text, `aria-label` and `placeholder` are never sent. Password, hidden and file inputs are excluded. Attribute values that look sensitive (for example containing `password`, `token`, `session` or `payment`), or that contain an email address or a JWT, are dropped. Only the page origin is sent, never its path or query. A request is limited to 16 KB.

Suggestions from every provider remain advisory-only: they are validated against the page and recorded in the AI recovery audit, but never used to resolve the locator.

## Author

**Dulaj Ranasinghe**

Software Engineer | Test Automation & AI Engineering

- GitHub: [@DulajAR](https://github.com/DulajAR)
- Portfolio: [dulajar.github.io/dulaj-portfolio-site](https://dulajar.github.io/dulaj-portfolio-site/)

## License

**Proprietary - All Rights Reserved**

This repository does not grant permission to copy, modify, redistribute, or commercially use its source code without authorization from the copyright holder.

## Project Status

**Active Development - Phase 5.5: Developer Experience and Package Adoption**

Phase 5.5.1 has been validated locally through an independent Playwright consumer integration test.

Phase 5.5.2 was merged into `develop` through PR #46 on November 23, 2026.

Phase 5.5.3 was merged into `develop` through PR #47 on November 24, 2026.

**Latest release:** `v1.0.0`, Standalone Framework V1 (Phase 5.5.4), released on December 5, 2026.

Phase 5.5.4 work merged into `develop` on December 4-5, 2026:

- PR #48: V1 public API, native ESM reporter, Node.js 22/24 × Ubuntu/Windows package CI
- PR #49: fail-closed validation of the AI runtime policy
- PR #50: bounded CI browser installs with apt retries and one install retry
- PR #51: AI provider trust model documentation
- PR #52: selector fingerprints in console logs
- PR #53: API reference with compile-checked examples
- PR #54: changelog, versioning policy and release checklist
- PR #55: GEMINI-005 test aligned with per-candidate Gemini validation
- PR #56: README refresh for the V1 release candidate
- PR #57: final regression results for the release candidate
- PR #58: release branch (changelog dated, `main` history merged in)

PR #59 merged `develop` into `main` on December 5, 2026, and the `v1.0.0` tag marks that merge commit. See the [Changelog](CHANGELOG.md) for what changed in 1.0.0.

---

Built with Playwright, TypeScript, and Hybrid AI to advance reliable, explainable test automation.
