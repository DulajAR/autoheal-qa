
import type {
  AIProvider,
} from "./AIProvider";

import {
  createAIProvider,
} from "./AIProviderFactory";

import {
  assertAIRuntimeAuthorized,
} from "./AIRuntimeConfig";

import type {
  AIRuntimeConfig,
} from "./AIRuntimeConfig";

import type {
  ProductionAIConfig,
} from "./ProductionAIConfig";

import type {
  GeminiAIConfig,
} from "./GeminiAIConfig";

import type {
  AIProviderDiagnostics,
} from "./AIProviderDiagnostics";

import type {
  AIProviderRetryPolicy,
} from "./AIProviderRetryPolicy";

/**
 * AutoHeal QA
 * Phase 4.0.8 - AI Runtime Factory
 *
 * Security:
 * - Recovery must be enabled
 * - External requests require authorization
 * - Production requires additional approval
 * - Environment restrictions enforced
 * - Optional retry configuration
 * - No API calls during construction
 */

export type AIRuntimeFactoryOptions = {
  productionConfig?: ProductionAIConfig;
  geminiConfig?: GeminiAIConfig;
  fetchImpl?: typeof fetch;
  diagnostics?: AIProviderDiagnostics;
  retryPolicy?: AIProviderRetryPolicy;
};

export function createRuntimeAIProvider(
  runtime: AIRuntimeConfig,
  options: AIRuntimeFactoryOptions = {}
): AIProvider | null {
  if (
    !runtime.recoveryEnabled ||
    runtime.provider === "disabled"
  ) {
    return null;
  }

  // Shared with PolicyEnforcedSelfHealingLocator.
  assertAIRuntimeAuthorized(runtime);

  if (runtime.provider === "mock") {
    return createAIProvider("mock");
  }

  if (runtime.provider === "openai") {
    return createAIProvider("openai", {
      allowExternalRequests: true,
      config: options.productionConfig,
      fetchImpl: options.fetchImpl,
      diagnostics: options.diagnostics,
      retryPolicy: options.retryPolicy,
    });
  }

  return createAIProvider("gemini", {
    allowExternalRequests: true,
    geminiConfig: options.geminiConfig,
    fetchImpl: options.fetchImpl,
    diagnostics: options.diagnostics,
    retryPolicy: options.retryPolicy,
  });
}
