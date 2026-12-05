
"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");

const {
  loadSelfHealingEnabled,
} = require("../../dist/src/core/SelfHealingConfig.js");

test("CFG-001: self-healing is disabled by default", () => {
  assert.equal(loadSelfHealingEnabled({}), false);
});

test("CFG-002: empty configuration defaults to false", () => {
  assert.equal(
    loadSelfHealingEnabled({
      SELF_HEALING_ENABLED: "",
    }),
    false
  );
});

test("CFG-003: true enables self-healing", () => {
  assert.equal(
    loadSelfHealingEnabled({
      SELF_HEALING_ENABLED: "true",
    }),
    true
  );
});

test("CFG-004: false disables self-healing", () => {
  assert.equal(
    loadSelfHealingEnabled({
      SELF_HEALING_ENABLED: "false",
    }),
    false
  );
});

test("CFG-005: rejects invalid boolean configuration", () => {
  assert.throws(
    () =>
      loadSelfHealingEnabled({
        SELF_HEALING_ENABLED: "invalid",
      }),
    /Invalid environment variable: SELF_HEALING_ENABLED/
  );
});

test("CFG-006: rejects numeric boolean aliases", () => {
  for (const value of ["0", "1"]) {
    assert.throws(
      () =>
        loadSelfHealingEnabled({
          SELF_HEALING_ENABLED: value,
        }),
      /Invalid environment variable: SELF_HEALING_ENABLED/
    );
  }
});

test("CFG-007: preserves strict case-sensitive validation", () => {
  for (const value of ["TRUE", "FALSE", "True", "False"]) {
    assert.throws(
      () =>
        loadSelfHealingEnabled({
          SELF_HEALING_ENABLED: value,
        }),
      /Invalid environment variable: SELF_HEALING_ENABLED/
    );
  }
});

test("CFG-008: ignores unrelated application configuration", () => {
  assert.equal(
    loadSelfHealingEnabled({
      TEST_ENV: "staging",
      BASE_URL: "invalid",
      WORKERS: "invalid",
      HEADLESS: "invalid",
      TEST_TIMEOUT: "invalid",
      SELF_HEALING_ENABLED: "true",
    }),
    true
  );
});

test("CFG-009: does not mutate the supplied environment", () => {
  const env = Object.freeze({
    SELF_HEALING_ENABLED: "true",
    TEST_ENV: "staging",
  });

  assert.equal(loadSelfHealingEnabled(env), true);

  assert.deepEqual(env, {
    SELF_HEALING_ENABLED: "true",
    TEST_ENV: "staging",
  });
});

test("CFG-010: evaluates the supplied configuration independently", () => {
  const env = {
    SELF_HEALING_ENABLED: "false",
  };

  assert.equal(loadSelfHealingEnabled(env), false);

  env.SELF_HEALING_ENABLED = "true";

  assert.equal(loadSelfHealingEnabled(env), true);
});
