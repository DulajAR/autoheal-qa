import type { Page, Locator } from "@playwright/test";

import {
  createSelfHealingRuntime,
  loadAIRuntimeConfig,
} from "autoheal-qa";

import type {
  SelfHealingRuntime,
  AIRuntimeConfig,
  AIRuntimeEnvironment,
  AIRuntimeFactoryOptions,
  HealingOptions,
  LocatorStrategy,
  AIProvider,
  AILocatorRequest,
  AILocatorCandidate,
  AIRecoveryOptions,
} from "autoheal-qa";

class ConsumerAIProvider implements AIProvider {
  readonly name = "consumer-mock";

  async suggestLocators(
    request: AILocatorRequest,
    signal?: AbortSignal
  ): Promise<AILocatorCandidate[]> {
    if (signal?.aborted) {
      return [];
    }

    const candidate: AILocatorCandidate = {
      selector: "#submit-button",
      confidence: 0.95,
      reasoning: `Alternative for ${request.primarySelector}`,
    };

    return [candidate];
  }
}

export async function verifyPublicTypes(
  page: Page
): Promise<Locator> {
  const environment: AIRuntimeEnvironment =
    "development";

  const config: AIRuntimeConfig =
    loadAIRuntimeConfig({
      TEST_ENV: environment,
    });

  const factoryOptions: AIRuntimeFactoryOptions = {};

  const runtime: SelfHealingRuntime =
    createSelfHealingRuntime(
      page,
      {
        TEST_ENV: environment,
      },
      factoryOptions
    );

  const controller = new AbortController();

  const provider: AIProvider =
    new ConsumerAIProvider();

  const request: AILocatorRequest = {
    primarySelector: "#missing-button",
    domSnapshot: '<button id="submit-button">Submit</button>',
  };

  const candidates: AILocatorCandidate[] =
    await provider.suggestLocators(
      request,
      controller.signal
    );

  const alternatives: LocatorStrategy[] =
    candidates.map((candidate) => ({
      name: "consumer-test-fallback",
      selector: candidate.selector,
      confidence: candidate.confidence,
    }));

  const recoveryOptions: AIRecoveryOptions = {
    enabled: false,
    minimumConfidence: 0.85,
    providerTimeoutMs: 3000,
    validationTimeoutMs: 3000,
    maxCandidates: 5,
    signal: controller.signal,
  };

  const options: HealingOptions = {
    enabled: true,
    timeoutMs: 500,
    minimumConfidence: 0.85,
    aiRecovery: recoveryOptions,
  };

  if (config.recoveryEnabled) {
    throw new Error(
      "AI recovery should be disabled by default"
    );
  }

  return runtime.locator.resolve(
    "#submit-button",
    alternatives,
    options
  );
}