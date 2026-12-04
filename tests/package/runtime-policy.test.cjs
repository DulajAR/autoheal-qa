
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

test(
  "POL-014: rejects non-boolean policy flags in a supplied runtime configuration",
  () => {
    // A string "false" is truthy; accepting it would silently enable AI.
    for (const flag of [
      "recoveryEnabled",
      "allowExternalRequests",
      "allowProductionEnvironment",
    ]) {
      for (const value of ["false", "true", 0, 1, null, undefined]) {
        assert.throws(
          () =>
            new PolicyEnforcedSelfHealingLocator(
              {},
              null,
              createConfig({ [flag]: value })
            ),
          /INVALID_AI_RUNTIME_CONFIG/,
          `${flag}=${String(value)} must be rejected`
        );
      }
    }
  }
);

test(
  "POL-015: rejects unsupported provider and environment labels",
  () => {
    const invalid = [
      { provider: "OpenAI" },
      { provider: "disabled " },
      { provider: "" },
      { testEnvironment: "prod" },
      { testEnvironment: "" },
    ];

    for (const overrides of invalid) {
      assert.throws(
        () =>
          new PolicyEnforcedSelfHealingLocator(
            {},
            null,
            createConfig(overrides)
          ),
        /INVALID_AI_RUNTIME_CONFIG/,
        `${JSON.stringify(overrides)} must be rejected`
      );
    }

    for (const config of [null, undefined, "mock"]) {
      assert.throws(
        () =>
          new PolicyEnforcedSelfHealingLocator({}, null, config),
        /INVALID_AI_RUNTIME_CONFIG/
      );
    }
  }
);

test(
  "POL-016: direct construction enforces external and production authorization",
  () => {
    const cases = [
      [
        { provider: "openai", testEnvironment: "development" },
        /EXTERNAL_AI_NOT_AUTHORIZED/,
      ],
      [
        {
          provider: "gemini",
          testEnvironment: "production",
          allowExternalRequests: true,
        },
        /PRODUCTION_AI_NOT_AUTHORIZED/,
      ],
      [
        {
          provider: "openai",
          testEnvironment: "demo",
          allowExternalRequests: true,
        },
        /AI_ENVIRONMENT_NOT_ALLOWED/,
      ],
    ];

    for (const [overrides, expected] of cases) {
      assert.throws(
        () =>
          new PolicyEnforcedSelfHealingLocator(
            {},
            null,
            createConfig(overrides)
          ),
        expected
      );
    }
  }
);

test(
  "POL-017: direct construction accepts any provider label while recovery is disabled",
  () => {
    for (const provider of ["disabled", "mock", "openai", "gemini"]) {
      assert.doesNotThrow(
        () =>
          new PolicyEnforcedSelfHealingLocator(
            {},
            null,
            createConfig({
              provider,
              testEnvironment: "production",
              recoveryEnabled: false,
            })
          )
      );
    }
  }
);

test(
  "POL-018: empty AI_PROVIDER and TEST_ENV fall back to secure defaults",
  () => {
    const config = loadAIRuntimeConfig({
      AI_PROVIDER: "",
      TEST_ENV: "",
    });

    assert.equal(config.provider, "disabled");
    assert.equal(config.testEnvironment, "demo");
    assert.equal(config.recoveryEnabled, false);
  }
);
