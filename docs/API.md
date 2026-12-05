# AutoHeal-QA - API Reference

This reference covers the public API of `autoheal-qa` 1.0.0, the Standalone Framework V1.

The package is private and is not published to the npm registry. Install it from a local archive as described in [Getting Started](GETTING_STARTED.md). For the `autoheal` command-line tool, see the [CLI reference](CLI.md).

Every `ts` example in this document is compiled with strict TypeScript against the installed package by the package test suite (`npm run test:package`, test PKG-045).

## Contents

- [Requirements](#requirements)
- [Entry points](#entry-points)
- [How a locator is resolved](#how-a-locator-is-resolved)
- [Runtime API](#runtime-api)
- [Types](#types)
- [Environment variables](#environment-variables)
- [AI recovery policy](#ai-recovery-policy)
- [Examples](#examples)
- [AI recovery results](#ai-recovery-results)
- [Logs](#logs)
- [Reporter](#reporter)
- [Errors](#errors)

## Requirements

| Requirement | Version |
| --- | --- |
| Node.js | 22 or later (CI runs Node 22 and 24 on Ubuntu and Windows) |
| `@playwright/test` | `^1.64.1` (peer dependency) |
| TypeScript (optional) | Types are bundled. CommonJS and native ESM consumers are both tested. |

## Entry points

| Import | Formats | Contents |
| --- | --- | --- |
| `autoheal-qa` | CommonJS, with type declarations | The runtime API and public types listed below |
| `autoheal-qa/reporter` | CommonJS and native ESM, with type declarations | The Playwright reporter (default export) |

Only these two entry points are public. Deep imports such as `autoheal-qa/dist/...` are not supported.

## How a locator is resolved

`resolve()` tries each step in order and stops at the first that succeeds:

1. **Primary selector.** It must match exactly one visible element within `timeoutMs`.
2. **Self-healing switch.** If self-healing is disabled, `resolve()` throws.
3. **Trusted fallbacks.** The `LocatorStrategy` entries you supply, highest confidence first. Entries below `minimumConfidence` or above `1` are skipped. The first one that matches exactly one visible element is returned and recorded as a healing event.
4. **Advisory AI recovery (optional).** Runs only when both the runtime policy and the call allow it. The provider's suggestion is validated and recorded, **but never returned or executed**.
5. **Controlled failure.** `resolve()` throws `Self-healing failed for locator: <primary selector>`.

AI recovery can never make `resolve()` succeed. It only adds evidence to the logs and the report for a person to review.

## Runtime API

### `createSelfHealingRuntime`

```text
createSelfHealingRuntime(page, env = process.env, options = {}): SelfHealingRuntime
```

This is the recommended entry point. It reads the [AI runtime policy](#environment-variables) from `env`, creates the AI provider that the policy authorizes (if any), and returns a `PolicyEnforcedSelfHealingLocator`.

| Parameter | Type | Description |
| --- | --- | --- |
| `page` | Playwright `Page` | The page the locator resolves against. |
| `env` | `NodeJS.ProcessEnv` | Source of the AI runtime policy. Defaults to `process.env`. |
| `options` | [`AIRuntimeFactoryOptions`](#airuntimefactoryoptions) | Provider configuration and test hooks. |

It throws if the policy is invalid or not authorized (see [Errors](#errors)), so a misconfiguration fails at setup, not in the middle of a test.

The `env` argument controls only the runtime policy. When an OpenAI or Gemini provider is created, its credentials and settings are read from `process.env` unless you pass `options.productionConfig` or `options.geminiConfig`.

### `loadAIRuntimeConfig`

```text
loadAIRuntimeConfig(env = process.env): AIRuntimeConfig
```

Parses and validates the AI runtime policy from environment variables. It makes no network requests and creates no provider. Missing or empty values fall back to the secure defaults; invalid values throw, for example `INVALID_AI_PROVIDER` or `INVALID_AI_RECOVERY_ENABLED`.

```ts
import { loadAIRuntimeConfig } from "autoheal-qa";
import type { AIRuntimeConfig } from "autoheal-qa";

// Nothing set: every AI feature is off.
const defaults: AIRuntimeConfig = loadAIRuntimeConfig({});

if (defaults.provider !== "disabled" || defaults.recoveryEnabled) {
  throw new Error("Expected secure defaults");
}

// Booleans must be exactly "true" or "false".
const staging: AIRuntimeConfig = loadAIRuntimeConfig({
  AI_PROVIDER: "openai",
  TEST_ENV: "staging",
  AI_RECOVERY_ENABLED: "true",
  AI_ALLOW_EXTERNAL_REQUESTS: "true",
});

export { defaults, staging };
```

### `PolicyEnforcedSelfHealingLocator`

```text
new PolicyEnforcedSelfHealingLocator(page, provider: AIProvider | null, runtimeConfig: AIRuntimeConfig)
```

A `SelfHealingLocator` that applies the runtime AI policy to every call. The constructor:

- validates `runtimeConfig` strictly. Every flag must be a real boolean, so the string `"false"` is rejected with `INVALID_AI_RUNTIME_CONFIG` rather than being treated as truthy;
- checks the external and production authorization rules and throws if they are not met;
- keeps a frozen copy of the policy, so later changes to the object you passed have no effect.

On each `resolve()`, AI recovery runs only when **both** of these hold: the policy has `recoveryEnabled: true` with a provider other than `disabled`, **and** the call passes `aiRecovery: { enabled: true }`. A call can opt out of AI, but cannot turn it on when the policy forbids it.

`createSelfHealingRuntime` builds this class for you. Construct it directly only when you hold an explicit policy object, as in the [explicit policy example](#explicit-policy-without-environment-variables).

### `SelfHealingLocator`

```text
new SelfHealingLocator(page, aiProvider: AIProvider | null = null)
resolve(primarySelector: string, alternatives: LocatorStrategy[] = [], options: HealingOptions = {}): Promise<Locator>
```

The core locator, without runtime policy enforcement. Use it for deterministic fallbacks only. For anything involving AI recovery, use `createSelfHealingRuntime`.

`resolve()` returns a Playwright `Locator` that matches exactly one visible element, or throws (see [Errors](#errors)).

## Types

All types are exported from `autoheal-qa` as type-only exports.

### `SelfHealingRuntime`

| Field | Type | Description |
| --- | --- | --- |
| `locator` | `PolicyEnforcedSelfHealingLocator` | The policy-enforced locator. |
| `config` | `AIRuntimeConfig` | The policy the runtime was built from. |

### `AIRuntimeConfig`

| Field | Type | Default (from `loadAIRuntimeConfig`) |
| --- | --- | --- |
| `provider` | `"disabled" \| "mock" \| "openai" \| "gemini"` | `"disabled"` |
| `testEnvironment` | `AIRuntimeEnvironment` | `"demo"` |
| `recoveryEnabled` | `boolean` | `false` |
| `allowExternalRequests` | `boolean` | `false` |
| `allowProductionEnvironment` | `boolean` | `false` |

### `AIRuntimeEnvironment`

`"demo" | "development" | "staging" | "production"`

### `AIRuntimeFactoryOptions`

Optional settings for `createSelfHealingRuntime`. All fields are optional, and they are used only when the policy authorizes OpenAI or Gemini.

| Field | Description |
| --- | --- |
| `productionConfig` | OpenAI settings `{ apiKey, model, timeoutMs, maxOutputTokens }`. When omitted, they are read from the `OPENAI_*` variables in `process.env`. |
| `geminiConfig` | Gemini settings with the same shape. When omitted, they are read from the `GEMINI_*` variables in `process.env`. |
| `fetchImpl` | A `fetch` replacement, mainly for tests that must not reach the network. |
| `retryPolicy` | `{ maxRetries, baseDelayMs, maxDelayMs }`. Retries are off by default (`maxRetries: 0`). Allowed ranges: `maxRetries` 0-2, `baseDelayMs` 0-1000, `maxDelayMs` from `baseDelayMs` up to 2000. Only HTTP 429, 500, 502, 503, 504 and network errors are retried, with exponential backoff. Invalid values raise `INVALID_AI_RETRY_POLICY`. |
| `diagnostics` | A provider diagnostics recorder. Its class is internal in V1, so consumers normally leave this unset. |

```ts
import type { AIRuntimeFactoryOptions } from "autoheal-qa";

// One retry for temporary provider failures, at most 500 ms apart.
export const factoryOptions: AIRuntimeFactoryOptions = {
  retryPolicy: {
    maxRetries: 1,
    baseDelayMs: 100,
    maxDelayMs: 500,
  },
};
```

### `HealingOptions`

| Field | Type | Default | Description |
| --- | --- | --- | --- |
| `enabled` | `boolean` | `SELF_HEALING_ENABLED`, which defaults to `false` | Allows fallback and AI steps. When it is `false`, a missing primary selector throws at once. |
| `timeoutMs` | `number` | `2000` | Wait for the primary selector and for each fallback. Must be a positive number. |
| `minimumConfidence` | `number` | `0.85` | Fallbacks below this value are skipped. Must be between 0 and 1. |
| `aiRecovery` | `AIRecoveryOptions` | not set (AI off) | Per-call AI recovery settings. |

Self-healing is **off** unless you pass `enabled: true` or set `SELF_HEALING_ENABLED=true`.

### `LocatorStrategy`

| Field | Type | Description |
| --- | --- | --- |
| `name` | `string` | Label recorded in the healing event, for example `"test-id"`. |
| `selector` | `string` | A Playwright selector. |
| `confidence` | `number` | Your confidence that this selector finds the same element, from 0 to 1. |

### `AIRecoveryOptions`

| Field | Type | Default | Allowed range |
| --- | --- | --- | --- |
| `enabled` | `boolean` | `false` | |
| `minimumConfidence` | `number` | `0.85` | 0 to 1 |
| `providerTimeoutMs` | `number` | `3000` | integer, 1 to 10000 |
| `maxCandidates` | `number` | `5` | integer, 1 to 10 |
| `validationTimeoutMs` | `number` | `3000` | integer, 1 to 10000 |
| `signal` | `AbortSignal` | not set | Aborting gives `FAILED` with `RECOVERY_CANCELLED`. |

An out-of-range value does not fail the test by itself. The AI step is abandoned, an `AI_RECOVERY_PIPELINE_ERROR` warning is logged, and `resolve()` ends with its normal failure.

### `AIProvider`

The contract every AI provider implements:

| Member | Description |
| --- | --- |
| `readonly name: string` | Provider label, recorded in audit events. |
| `suggestLocators(request, signal?)` | Returns candidate selectors. It should stop work when `signal` is aborted. |

The recovery pipeline only consults a provider that was created by the framework's own factory (the `AI_PROVIDER` setting), or whose `name` is `"mock"`. Any other provider is reported as `DISABLED` with reason `PROVIDER_NOT_ALLOWED` and is never called.

A custom provider named `"mock"` is consulted **without** the external-request and production checks. Use that name only for local test doubles that make no network calls. The README's [AI Provider Trust Model](../README.md#ai-provider-trust-model) section explains this in full.

```ts
import type {
  AIProvider,
  AILocatorCandidate,
  AILocatorRequest,
} from "autoheal-qa";

// A local test double: deterministic and offline.
export class FixedSuggestionProvider implements AIProvider {
  readonly name = "mock";

  async suggestLocators(
    request: AILocatorRequest,
    signal?: AbortSignal
  ): Promise<AILocatorCandidate[]> {
    if (signal?.aborted) {
      return [];
    }

    return [
      {
        selector: '[data-testid="save"]',
        confidence: 0.92,
        reasoning: `Stable test id for ${request.primarySelector}`,
      },
    ];
  }
}
```

### `AILocatorRequest`

| Field | Type | Description |
| --- | --- | --- |
| `primarySelector` | `string` | The selector that failed. |
| `domSnapshot` | `string` | A JSON string holding a sanitized summary of the page (see [What a provider receives](#what-a-provider-receives)). |

### `AILocatorCandidate`

| Field | Type | Description |
| --- | --- | --- |
| `selector` | `string` | Suggested selector. |
| `confidence` | `number` | From 0 to 1. |
| `reasoning` | `string` (optional) | Short explanation. It is not copied into logs or reports. |

## Environment variables

None of these is required. The framework reads `process.env` only; it does not load `.env` files itself.

Boolean variables accept exactly `true` or `false`. A missing or empty variable takes its default. Any other value throws an error named after the variable, for example `INVALID_AI_RECOVERY_ENABLED`.

| Variable | Values | Default | Purpose |
| --- | --- | --- | --- |
| `SELF_HEALING_ENABLED` | `true`, `false` | `false` | Default for `HealingOptions.enabled`. An invalid value throws `Invalid environment variable: SELF_HEALING_ENABLED. Use true or false.` |
| `AI_PROVIDER` | `disabled`, `mock`, `openai`, `gemini` | `disabled` | Which AI provider the runtime creates. |
| `TEST_ENV` | `demo`, `development`, `staging`, `production` | `demo` | Environment used by the AI authorization rules. |
| `AI_RECOVERY_ENABLED` | `true`, `false` | `false` | Master switch for AI recovery. |
| `AI_ALLOW_EXTERNAL_REQUESTS` | `true`, `false` | `false` | Required for `openai` and `gemini`. |
| `AI_ALLOW_PRODUCTION_ENVIRONMENT` | `true`, `false` | `false` | Also required for `openai` and `gemini` when `TEST_ENV=production`. |
| `OPENAI_API_KEY` | API key | none | Required when an OpenAI provider is created. |
| `OPENAI_MODEL` | `[A-Za-z0-9._-]`, at most 100 characters | `gpt-4.1-mini` | OpenAI model. |
| `OPENAI_TIMEOUT_MS` | integer, 1 to 10000 | `3000` | OpenAI request timeout. |
| `OPENAI_MAX_OUTPUT_TOKENS` | integer, 1 to 1000 | `300` | OpenAI output token limit. |
| `GEMINI_API_KEY` | API key | none | Required when a Gemini provider is created. |
| `GEMINI_MODEL` | `[A-Za-z0-9._-]`, at most 100 characters | none (required) | Gemini model. There is no default. |
| `GEMINI_TIMEOUT_MS` | integer, 1 to 10000 | `5000` | Gemini request timeout. |
| `GEMINI_MAX_OUTPUT_TOKENS` | integer, 1 to 2048 | `512` | Gemini output token limit. |

The `OPENAI_*` and `GEMINI_*` variables are read only when the policy authorizes that provider. API keys are never logged.

## AI recovery policy

`createSelfHealingRuntime` and `PolicyEnforcedSelfHealingLocator` check the policy when they are created:

| Policy | Result |
| --- | --- |
| `AI_RECOVERY_ENABLED` is not `true`, or `AI_PROVIDER=disabled` | Allowed. No provider is created and AI recovery never runs. |
| `AI_PROVIDER=mock` | Allowed in every `TEST_ENV`. The built-in mock returns no candidates and makes no network calls. |
| `openai` or `gemini` without `AI_ALLOW_EXTERNAL_REQUESTS=true` | Throws `EXTERNAL_AI_NOT_AUTHORIZED`. |
| `openai` or `gemini` with `TEST_ENV=production`, without `AI_ALLOW_PRODUCTION_ENVIRONMENT=true` | Throws `PRODUCTION_AI_NOT_AUTHORIZED`. |
| `openai` or `gemini` with `TEST_ENV=demo` | Throws `AI_ENVIRONMENT_NOT_ALLOWED`. External providers are allowed only in `development`, `staging` and `production`. |

### What a provider receives

AI recovery runs only on pages loaded over `http:` or `https:`. On other pages, such as `about:blank` after `page.setContent()` or `file:` URLs, it ends as `FAILED` with `RECOVERY_PIPELINE_FAILED`, and nothing is sent.

- The failed primary selector. AI recovery accepts only `#id`, `.class` and `[data-testid=...]` primary selectors, up to 200 characters. Any other form ends as `FAILED` with `RECOVERY_PIPELINE_FAILED`, and nothing is sent.
- A sanitized list of at most 100 page elements. For each it keeps only tag, `id`, test id, `name`, `role` and `type`. Text, `aria-label` and placeholder values are dropped. Password, hidden and file inputs are excluded, as are values that look sensitive (credential keywords, e-mail addresses, JWTs).
- The page's origin only, never the full URL.

The whole request is limited to 16 KB.

## Examples

### Deterministic fallback in a Playwright test

```ts
import { test, expect } from "@playwright/test";
import { createSelfHealingRuntime } from "autoheal-qa";
import type { LocatorStrategy } from "autoheal-qa";

const saveFallbacks: LocatorStrategy[] = [
  { name: "test-id", selector: '[data-testid="save"]', confidence: 0.95 },
  { name: "button-text", selector: 'button:has-text("Save")', confidence: 0.9 },
];

test("saves the profile after a selector change", async ({ page }) => {
  await page.setContent('<button data-testid="save">Save</button>');

  const { locator } = createSelfHealingRuntime(page);

  // "#save-button" no longer exists, so the first fallback that
  // matches exactly one visible element is returned.
  const save = await locator.resolve("#save-button", saveFallbacks, {
    enabled: true,
    timeoutMs: 1000,
  });

  await expect(save).toHaveText("Save");
});
```

The healing event is logged with selector fingerprints (see [Logs](#logs)). When the [reporter](#reporter) is configured, it is also recorded in `reports/autoheal/summary.json`.

### Deterministic fallback without the runtime

```ts
import type { Locator, Page } from "@playwright/test";
import { SelfHealingLocator } from "autoheal-qa";
import type { HealingOptions, LocatorStrategy } from "autoheal-qa";

export async function findCheckoutButton(page: Page): Promise<Locator> {
  const healer = new SelfHealingLocator(page);

  const fallbacks: LocatorStrategy[] = [
    { name: "test-id", selector: '[data-testid="checkout"]', confidence: 0.95 },
    // Skipped: below minimumConfidence.
    { name: "any-primary-button", selector: "button.primary", confidence: 0.6 },
  ];

  const options: HealingOptions = {
    enabled: true,
    minimumConfidence: 0.85,
    timeoutMs: 2000,
  };

  return healer.resolve("#checkout", fallbacks, options);
}
```

### Advisory AI recovery

AI recovery runs only after every trusted fallback has failed. The outcome is recorded, and `resolve()` still throws.

```ts
import { test, expect } from "@playwright/test";
import { createSelfHealingRuntime } from "autoheal-qa";
import type { HealingOptions } from "autoheal-qa";

test("AI recovery is advisory only", async ({ page }) => {
  // AI recovery needs an http(s) page. Serve one locally, without a server.
  await page.route("https://app.example.test/", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<button data-testid="save">Save</button>',
    })
  );
  await page.goto("https://app.example.test/");

  // The built-in mock makes no network calls.
  const { locator, config } = createSelfHealingRuntime(page, {
    AI_PROVIDER: "mock",
    AI_RECOVERY_ENABLED: "true",
  });

  expect(config.provider).toBe("mock");

  const options: HealingOptions = {
    enabled: true,
    timeoutMs: 500,
    aiRecovery: {
      enabled: true,
      minimumConfidence: 0.9,
      providerTimeoutMs: 2000,
      maxCandidates: 3,
    },
  };

  // No fallback matches, so the AI step runs. The built-in mock returns no
  // candidates, so AI_RECOVERY_EVALUATED records NO_CANDIDATE. Even a
  // SUGGESTED result is never clicked or returned.
  await expect(locator.resolve("#save-button", [], options)).rejects.toThrow(
    "Self-healing failed for locator: #save-button"
  );
});
```

To use OpenAI or Gemini instead, set `AI_PROVIDER`, `AI_ALLOW_EXTERNAL_REQUESTS=true`, a `TEST_ENV` of `development` or `staging`, and the provider's API key. The behaviour stays the same: the suggestion is validated against the page and recorded, never executed.

### Explicit policy without environment variables

```ts
import type { Page } from "@playwright/test";
import { PolicyEnforcedSelfHealingLocator } from "autoheal-qa";
import type { AIRuntimeConfig } from "autoheal-qa";

export function createDeterministicLocator(
  page: Page
): PolicyEnforcedSelfHealingLocator {
  const policy: AIRuntimeConfig = {
    provider: "disabled",
    testEnvironment: "development",
    recoveryEnabled: false,
    allowExternalRequests: false,
    allowProductionEnvironment: false,
  };

  return new PolicyEnforcedSelfHealingLocator(page, null, policy);
}
```

## AI recovery results

Each AI recovery attempt produces one result:

| Status | Meaning | Reasons |
| --- | --- | --- |
| `SUGGESTED` | A candidate passed validation: it matched exactly one visible, safe element and met `minimumConfidence`. | none |
| `NO_CANDIDATE` | No usable candidate was found. | `NO_CANDIDATES_RETURNED`, `NO_VALID_CANDIDATE` |
| `DISABLED` | AI recovery did not run. | none (turned off), `PROVIDER_NOT_ALLOWED` |
| `FAILED` | The attempt stopped. | `RECOVERY_CANCELLED`, `INVALID_PROVIDER_RESPONSE`, `VALIDATION_TIMEOUT`, `RECOVERY_PIPELINE_FAILED` |

The result is recorded in three places:

- a log line `AI_RECOVERY_EVALUATED` with status, provider, reason, confidence, candidate counts and timing;
- a test attachment `autoheal-ai-recovery-event` (inside a Playwright test);
- the `aiRecovery` section of `reports/autoheal/summary.json`.

In V1, none of these includes the suggested selector itself. They show whether a suggestion was found and with what confidence, so a person can investigate and update the test.

## Logs

The framework writes one JSON object per line to the console:

```json
{"timestamp":"2026-12-05T10:15:00.000Z","level":"WARN","message":"LOCATOR_HEALED","primarySelector":"sel:3f1c2a9b7d10","recoveredSelector":"sel:8e4b0c6d2f71","strategy":"test-id","confidence":0.95}
```

Selectors can contain user data (attribute values, visible text), so log lines never include them. Instead they carry a fingerprint: `sel:` followed by the first 12 hexadecimal characters of the selector's SHA-256 hash. The same selector always gives the same fingerprint, so log lines can be matched to each other.

Thrown error messages and the report keep the full selector, so the test that failed can be fixed. Treat test output and `reports/` as test artifacts that may contain selectors.

## Reporter

Register the reporter in the Playwright configuration:

```javascript
// playwright.config.cjs
const { defineConfig } = require("@playwright/test");

module.exports = defineConfig({
  reporter: [
    ["list"],
    ["autoheal-qa/reporter"],
  ],
});
```

The same reporter string works in ESM and TypeScript configurations. `autoheal-qa/reporter` provides both CommonJS and native ESM builds.

At the end of a run, the reporter writes `reports/autoheal/summary.json`, relative to the directory Playwright runs from. It writes a temporary file and then renames it, so a crash cannot leave a half-written summary. If no test attempt was recorded, the existing summary is left unchanged.

| Field | Description |
| --- | --- |
| `framework` | `"AutoHeal QA"` |
| `startedAt`, `finishedAt` | ISO 8601 timestamps. |
| `overallStatus` | Playwright's overall result status. |
| `totalAttempts` | Test attempts recorded, retries included. |
| `passedAttempts`, `failedAttempts`, `skippedAttempts`, `timedOutAttempts`, `interruptedAttempts` | Attempt counts by status. |
| `healing` | `totalEvents`, `healedAttempts`, `averageConfidence` and the `events` list (full selectors). |
| `aiRecovery` | `totalEvaluations`, `suggested`, `noCandidate`, `disabled`, `failed`, `evaluatedCandidates`, `averageConfidence`, `events` and `decisionAnalytics` (accepted, rejected and not-evaluated candidate counts, validation time, rejection reason counts). |
| `tests` | One record per attempt: `title`, `project`, `status`, `durationMs`, `retry`, `error`, `healingEvents`, `aiRecoveryEvents`. |

`npx --no-install autoheal doctor` checks that the reporter is registered. See the [CLI reference](CLI.md).

## Errors

Errors thrown to the caller:

| Message | Thrown by | Cause |
| --- | --- | --- |
| `Primary locator unavailable and self-healing disabled: <selector>` | `resolve()` | The primary selector failed and self-healing is off. |
| `Self-healing failed for locator: <selector>` | `resolve()` | The primary selector and every fallback failed. AI recovery, if it ran, does not change this. |
| `timeoutMs must be a positive number` | `resolve()` | Invalid `HealingOptions.timeoutMs`. |
| `minimumConfidence must be between 0 and 1` | `resolve()` | Invalid `HealingOptions.minimumConfidence`. |
| `INVALID_AI_PROVIDER`, `INVALID_TEST_ENV` | `loadAIRuntimeConfig`, `createSelfHealingRuntime` | Unsupported value. |
| `INVALID_AI_RECOVERY_ENABLED`, `INVALID_AI_ALLOW_EXTERNAL_REQUESTS`, `INVALID_AI_ALLOW_PRODUCTION_ENVIRONMENT` | `loadAIRuntimeConfig`, `createSelfHealingRuntime` | Boolean variable is not `true` or `false`. |
| `INVALID_AI_RUNTIME_CONFIG` | `PolicyEnforcedSelfHealingLocator` | The policy object is missing a field, has an unsupported value or has a non-boolean flag. |
| `EXTERNAL_AI_NOT_AUTHORIZED`, `PRODUCTION_AI_NOT_AUTHORIZED`, `AI_ENVIRONMENT_NOT_ALLOWED` | `createSelfHealingRuntime`, `PolicyEnforcedSelfHealingLocator` | See [AI recovery policy](#ai-recovery-policy). |
| `OPENAI_API_KEY is required`, `Invalid OPENAI_API_KEY`, `Invalid OPENAI_MODEL`, `Invalid OPENAI_TIMEOUT_MS`, `Invalid OPENAI_MAX_OUTPUT_TOKENS` | `createSelfHealingRuntime` | Missing or invalid OpenAI settings. |
| `INVALID_GEMINI_API_KEY`, `INVALID_GEMINI_MODEL`, `INVALID_GEMINI_TIMEOUT_MS`, `INVALID_GEMINI_MAX_OUTPUT_TOKENS` | `createSelfHealingRuntime` | Missing or invalid Gemini settings. |
| `Invalid environment variable: SELF_HEALING_ENABLED. Use true or false.` | `resolve()` | `SELF_HEALING_ENABLED` is invalid and `HealingOptions.enabled` was not passed. |

Problems inside AI recovery (provider errors, timeouts, invalid `AIRecoveryOptions`) are never thrown to the caller. They are recorded as `FAILED` results or as an `AI_RECOVERY_PIPELINE_ERROR` warning.
