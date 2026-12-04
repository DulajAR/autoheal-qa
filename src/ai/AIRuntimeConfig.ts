
import type {
  AIProviderType,
} from "./AIProviderFactory";

/**
 * AutoHeal QA
 * Phase 4.0.6D - AI Runtime Configuration
 *
 * Supported AI providers:
 * - disabled
 * - mock
 * - openai
 * - gemini
 *
 * Security:
 * - AI is disabled by default
 * - External requests are disabled by default
 * - Production AI access requires explicit authorization
 * - Invalid environment variables are rejected
 * - Supplied runtime configurations are strictly validated
 * - No API requests are performed here
 */

export type AIRuntimeEnvironment =
  | "demo"
  | "development"
  | "staging"
  | "production";

export type AIRuntimeConfig = {
  provider: AIProviderType;

  testEnvironment: AIRuntimeEnvironment;

  recoveryEnabled: boolean;

  allowExternalRequests: boolean;

  allowProductionEnvironment: boolean;
};

const SUPPORTED_PROVIDERS: readonly string[] = [
  "disabled",
  "mock",
  "openai",
  "gemini",
];

const SUPPORTED_ENVIRONMENTS: readonly string[] = [
  "demo",
  "development",
  "staging",
  "production",
];

/**
 * Missing and empty environment values are treated
 * as unset, so the secure default applies.
 */
function readString(
  value: string | undefined,
  fallback: string
): string {
  if (
    value === undefined ||
    value === ""
  ) {
    return fallback;
  }

  return value;
}

/**
 * Strictly parse boolean environment variables.
 *
 * Only "true" and "false" are accepted.
 * Missing values default to false.
 */
function readBoolean(
  value: string | undefined,
  name: string
): boolean {
  if (
    value === undefined ||
    value === ""
  ) {
    return false;
  }

  if (value === "true") {
    return true;
  }

  if (value === "false") {
    return false;
  }

  throw new Error(`INVALID_${name}`);
}

/**
 * Load and validate AI runtime configuration.
 *
 * Defaults (also applied to empty values):
 * AI_PROVIDER=disabled
 * AI_RECOVERY_ENABLED=false
 * AI_ALLOW_EXTERNAL_REQUESTS=false
 * AI_ALLOW_PRODUCTION_ENVIRONMENT=false
 * TEST_ENV=demo
 */
export function loadAIRuntimeConfig(
  env: NodeJS.ProcessEnv = process.env
): AIRuntimeConfig {
  const provider = readString(
    env.AI_PROVIDER,
    "disabled"
  );

  if (
    provider !== "disabled" &&
    provider !== "mock" &&
    provider !== "openai" &&
    provider !== "gemini"
  ) {
    throw new Error(
      "INVALID_AI_PROVIDER"
    );
  }

  const testEnvironment = readString(
    env.TEST_ENV,
    "demo"
  );

  if (
    testEnvironment !== "demo" &&
    testEnvironment !== "development" &&
    testEnvironment !== "staging" &&
    testEnvironment !== "production"
  ) {
    throw new Error(
      "INVALID_TEST_ENV"
    );
  }

  return {
    provider,
    testEnvironment,

    recoveryEnabled: readBoolean(
      env.AI_RECOVERY_ENABLED,
      "AI_RECOVERY_ENABLED"
    ),

    allowExternalRequests: readBoolean(
      env.AI_ALLOW_EXTERNAL_REQUESTS,
      "AI_ALLOW_EXTERNAL_REQUESTS"
    ),

    allowProductionEnvironment: readBoolean(
      env.AI_ALLOW_PRODUCTION_ENVIRONMENT,
      "AI_ALLOW_PRODUCTION_ENVIRONMENT"
    ),
  };
}

/**
 * Validate a runtime configuration supplied in code
 * and return an independent copy.
 *
 * Policy flags must be real booleans: a truthy value
 * such as the string "false" must never enable AI.
 */
export function validateAIRuntimeConfig(
  config: unknown
): AIRuntimeConfig {
  if (
    typeof config !== "object" ||
    config === null
  ) {
    throw new Error(
      "INVALID_AI_RUNTIME_CONFIG"
    );
  }

  const candidate =
    config as Record<string, unknown>;

  const {
    provider,
    testEnvironment,
    recoveryEnabled,
    allowExternalRequests,
    allowProductionEnvironment,
  } = candidate;

  if (
    typeof provider !== "string" ||
    !SUPPORTED_PROVIDERS.includes(provider) ||
    typeof testEnvironment !== "string" ||
    !SUPPORTED_ENVIRONMENTS.includes(testEnvironment) ||
    typeof recoveryEnabled !== "boolean" ||
    typeof allowExternalRequests !== "boolean" ||
    typeof allowProductionEnvironment !== "boolean"
  ) {
    throw new Error(
      "INVALID_AI_RUNTIME_CONFIG"
    );
  }

  return {
    provider: provider as AIProviderType,
    testEnvironment:
      testEnvironment as AIRuntimeEnvironment,
    recoveryEnabled,
    allowExternalRequests,
    allowProductionEnvironment,
  };
}

/**
 * Enforce external and production AI authorization.
 *
 * Passes when AI recovery is disabled, the provider
 * is disabled, or the provider is the local mock.
 * Throws when an external provider is not authorized
 * for the configured environment.
 */
export function assertAIRuntimeAuthorized(
  runtime: AIRuntimeConfig
): void {
  if (
    !runtime.recoveryEnabled ||
    runtime.provider === "disabled" ||
    runtime.provider === "mock"
  ) {
    return;
  }

  if (
    runtime.provider !== "openai" &&
    runtime.provider !== "gemini"
  ) {
    throw new Error(
      "UNSUPPORTED_AI_PROVIDER"
    );
  }

  if (!runtime.allowExternalRequests) {
    throw new Error(
      "EXTERNAL_AI_NOT_AUTHORIZED"
    );
  }

  if (
    runtime.testEnvironment === "production" &&
    !runtime.allowProductionEnvironment
  ) {
    throw new Error(
      "PRODUCTION_AI_NOT_AUTHORIZED"
    );
  }

  if (
    runtime.testEnvironment !== "development" &&
    runtime.testEnvironment !== "staging" &&
    runtime.testEnvironment !== "production"
  ) {
    throw new Error(
      "AI_ENVIRONMENT_NOT_ALLOWED"
    );
  }
}
