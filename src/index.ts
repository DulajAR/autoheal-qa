
/**
 * AutoHeal QA
 * Public Framework API
 *
 * Standalone Framework V1
 */

// Runtime factory
export {
  createSelfHealingRuntime,
} from "./core/SelfHealingLocatorFactory";

export type {
  SelfHealingRuntime,
} from "./core/SelfHealingLocatorFactory";

// AI runtime configuration
export {
  loadAIRuntimeConfig,
} from "./ai/AIRuntimeConfig";

export type {
  AIRuntimeConfig,
  AIRuntimeEnvironment,
} from "./ai/AIRuntimeConfig";

export type {
  AIRuntimeFactoryOptions,
} from "./ai/AIRuntimeFactory";

// Policy-enforced locator
export {
  PolicyEnforcedSelfHealingLocator,
} from "./core/PolicyEnforcedSelfHealingLocator";

// Core self-healing locator
export {
  SelfHealingLocator,
} from "./core/SelfHealingLocator";

export type {
  HealingOptions,
  LocatorStrategy,
} from "./core/SelfHealingLocator";

// Public AI provider contracts
export type {
  AIProvider,
  AILocatorRequest,
  AILocatorCandidate,
} from "./ai/AIProvider";

// Public AI recovery configuration
export type {
  AIRecoveryOptions,
} from "./ai/AIRecoveryTypes";
