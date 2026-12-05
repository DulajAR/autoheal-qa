import type { Page, Locator } from "@playwright/test";

import {
  createSelfHealingRuntime,
  loadAIRuntimeConfig,
  SelfHealingLocator,
  PolicyEnforcedSelfHealingLocator,
} from "autoheal-qa";

import type {
  AIRuntimeConfig,
  SelfHealingRuntime,
  HealingOptions,
  LocatorStrategy,
} from "autoheal-qa";

export async function verifyESMConsumer(page: Page): Promise<Locator> {
  const config: AIRuntimeConfig = loadAIRuntimeConfig({});
  const runtime: SelfHealingRuntime = createSelfHealingRuntime(page, {});
  const locator: SelfHealingLocator = new SelfHealingLocator(page);
  const policyLocator: PolicyEnforcedSelfHealingLocator = runtime.locator;

  const alternatives: LocatorStrategy[] = [
    {
      name: "esm-trusted-fallback",
      selector: "#submit-button",
      confidence: 0.95,
    },
  ];

  const options: HealingOptions = {
    enabled: true,
    timeoutMs: 500,
    minimumConfidence: 0.85,
    aiRecovery: { enabled: false },
  };

  if (config.recoveryEnabled) {
    return locator.resolve("#submit", alternatives, options);
  }

  return policyLocator.resolve("#submit", alternatives, options);
}
