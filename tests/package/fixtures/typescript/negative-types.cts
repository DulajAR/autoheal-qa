import type { Page } from "@playwright/test";

import {
  SelfHealingLocator,
  createSelfHealingRuntime,
} from "autoheal-qa";

import type {
  AIRuntimeEnvironment,
  HealingOptions,
  LocatorStrategy,
  AIRecoveryOptions,
  AIProvider,
  AILocatorRequest,
  AILocatorCandidate,
} from "autoheal-qa";

export function verifyNegativeTypes(page: Page): void {
  const locator = new SelfHealingLocator(page);

  // Invalid environment
  // @ts-expect-error Unsupported runtime environment
  const environment: AIRuntimeEnvironment = "invalid";

  // Invalid healing configuration
  const healingOptions: HealingOptions = {
    // @ts-expect-error Timeout must be a number
    timeoutMs: "500",
  };

  // Invalid fallback strategy
  const strategy: LocatorStrategy = {
    name: "invalid-fallback",
    selector: "#submit-button",

    // @ts-expect-error Confidence must be a number
    confidence: "high",
  };

  // Invalid recovery configuration
  const recoveryOptions: AIRecoveryOptions = {
    // @ts-expect-error Enabled must be a boolean
    enabled: "true",
  };

  // Invalid AI request
  // @ts-expect-error domSnapshot is required
  const request: AILocatorRequest = {
    primarySelector: "#missing-button",
  };

  // Invalid AI candidate
  const candidate: AILocatorCandidate = {
    selector: "#submit-button",

    // @ts-expect-error Confidence must be a number
    confidence: "0.95",
  };

  // Invalid AI provider
  const provider: AIProvider = {
    name: "invalid-provider",

    // @ts-expect-error Provider must return a Promise
    suggestLocators: () => [],
  };

  // Invalid primary selector
  // @ts-expect-error Primary selector must be a string
  void locator.resolve(123);

  // Invalid runtime page
  // @ts-expect-error Runtime requires a Playwright Page
  createSelfHealingRuntime("invalid-page");

  // Invalid cancellation signal
  const cancellationOptions: AIRecoveryOptions = {
    // @ts-expect-error Signal must be an AbortSignal
    signal: "invalid-signal",
  };

  void environment;
  void healingOptions;
  void strategy;
  void recoveryOptions;
  void request;
  void candidate;
  void provider;
  void cancellationOptions;
}