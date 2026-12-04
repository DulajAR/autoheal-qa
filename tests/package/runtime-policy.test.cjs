
"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");

const {
  SelfHealingLocator,
  PolicyEnforcedSelfHealingLocator,
  createSelfHealingRuntime,
  loadAIRuntimeConfig,
} = require("../../dist/src/index.js");

function createConfig(overrides = {}) {
  return {
    provider: "mock",
    testEnvironment: "development",
    recoveryEnabled: true,
    allowExternalRequests: false,
    allowProductionEnvironment: false,
    ...overrides,
  };
}

function captureResolution(t) {
  const captured = [];

  t.mock.method(
    SelfHealingLocator.prototype,
    "resolve",
    async (primarySelector, alternatives, options) => {
      captured.push({
        primarySelector,
        alternatives,
        options,
      });

      return {};
    }
  );

  return captured;
}

const enabledOptions = {
  enabled: true,
  aiRecovery: {
    enabled: true,
  },
};

test(
  "POL-001: runtime and caller can enable AI recovery",
  async (t) => {
    const captured = captureResolution(t);

    const locator = new PolicyEnforcedSelfHealingLocator(
      {},
      null,
      createConfig()
    );

    await locator.resolve(
      "#missing",
      [],
      enabledOptions
    );

    assert.equal(captured.length, 1);

    assert.equal(
      captured[0].options.aiRecovery.enabled,
      true
    );
  }
);

test(
  "POL-002: caller can opt out of AI recovery",
  async (t) => {
    const captured = captureResolution(t);

    const locator = new PolicyEnforcedSelfHealingLocator(
      {},
      null,
      createConfig()
    );

    await locator.resolve("#missing", [], {
      enabled: true,
      aiRecovery: {
        enabled: false,
      },
    });

    assert.equal(
      captured[0].options.aiRecovery.enabled,
      false
    );
  }
);

test(
  "POL-003: disabled runtime overrides caller preference",
  async (t) => {
    const captured = captureResolution(t);

    const locator = new PolicyEnforcedSelfHealingLocator(
      {},
      null,
      createConfig({
        recoveryEnabled: false,
      })
    );

    await locator.resolve(
      "#missing",
      [],
      enabledOptions
    );

    assert.equal(
      captured[0].options.aiRecovery.enabled,
      false
    );
  }
);

test(
  "POL-004: disabled provider prevents AI recovery",
  async (t) => {
    const captured = captureResolution(t);

    const locator = new PolicyEnforcedSelfHealingLocator(
      {},
      null,
      createConfig({
        provider: "disabled",
      })
    );

    await locator.resolve(
      "#missing",
      [],
      enabledOptions
    );

    assert.equal(
      captured[0].options.aiRecovery.enabled,
      false
    );
  }
);

test(
  "POL-005: configuration mutation cannot enable disabled recovery",
  async (t) => {
    const captured = captureResolution(t);

    const config = createConfig({
      recoveryEnabled: false,
    });

    const locator = new PolicyEnforcedSelfHealingLocator(
      {},
      null,
      config
    );

    config.recoveryEnabled = true;

    await locator.resolve(
      "#missing",
      [],
      enabledOptions
    );

    assert.equal(
      captured[0].options.aiRecovery.enabled,
      false
    );
  }
);

test(
  "POL-006: provider mutation cannot change initialized policy",
  async (t) => {
    const captured = captureResolution(t);

    const config = createConfig({
      provider: "disabled",
    });

    const locator = new PolicyEnforcedSelfHealingLocator(
      {},
      null,
      config
    );

    config.provider = "mock";

    await locator.resolve(
      "#missing",
      [],
      enabledOptions
    );

    assert.equal(
      captured[0].options.aiRecovery.enabled,
      false
    );
  }
);

test(
  "POL-007: factory configuration mutation cannot enable recovery",
  async (t) => {
    const captured = captureResolution(t);

    const runtime = createSelfHealingRuntime({}, {
      AI_PROVIDER: "mock",
      AI_RECOVERY_ENABLED: "false",
      TEST_ENV: "development",
    });

    runtime.config.recoveryEnabled = true;

    await runtime.locator.resolve(
      "#missing",
      [],
      enabledOptions
    );

    assert.equal(
      captured[0].options.aiRecovery.enabled,
      false
    );
  }
);

test(
  "POL-008: preserves deterministic healing preference",
  async (t) => {
    const captured = captureResolution(t);

    const locator = new PolicyEnforcedSelfHealingLocator(
      {},
      null,
      createConfig()
    );

    await locator.resolve("#missing", [], {
      enabled: false,
      aiRecovery: {
        enabled: true,
      },
    });

    assert.equal(
      captured[0].options.enabled,
      false
    );
  }
);

test(
  "POL-009: AI recovery is disabled when caller does not opt in",
  async (t) => {
    const captured = captureResolution(t);

    const locator = new PolicyEnforcedSelfHealingLocator(
      {},
      null,
      createConfig()
    );

    await locator.resolve("#missing");

    assert.equal(
      captured[0].options.aiRecovery.enabled,
      false
    );
  }
);

test(
  "POL-010: runtime configuration is secure by default",
  () => {
    assert.deepEqual(loadAIRuntimeConfig({}), {
      provider: "disabled",
      testEnvironment: "demo",
      recoveryEnabled: false,
      allowExternalRequests: false,
      allowProductionEnvironment: false,
    });
  }
);

test(
  "POL-011: rejects unauthorized external AI",
  () => {
    assert.throws(
      () =>
        createSelfHealingRuntime({}, {
          AI_PROVIDER: "openai",
          AI_RECOVERY_ENABLED: "true",
          AI_ALLOW_EXTERNAL_REQUESTS: "false",
          TEST_ENV: "development",
        }),
      /EXTERNAL_AI_NOT_AUTHORIZED/
    );
  }
);

test(
  "POL-012: rejects unauthorized production AI",
  () => {
    assert.throws(
      () =>
        createSelfHealingRuntime({}, {
          AI_PROVIDER: "openai",
          AI_RECOVERY_ENABLED: "true",
          AI_ALLOW_EXTERNAL_REQUESTS: "true",
          AI_ALLOW_PRODUCTION_ENVIRONMENT: "false",
          TEST_ENV: "production",
        }),
      /PRODUCTION_AI_NOT_AUTHORIZED/
    );
  }
);

test(
  "POL-013: rejects external AI in demo environment",
  () => {
    assert.throws(
      () =>
        createSelfHealingRuntime({}, {
          AI_PROVIDER: "gemini",
          AI_RECOVERY_ENABLED: "true",
          AI_ALLOW_EXTERNAL_REQUESTS: "true",
          TEST_ENV: "demo",
        }),
      /AI_ENVIRONMENT_NOT_ALLOWED/
    );
  }
);
