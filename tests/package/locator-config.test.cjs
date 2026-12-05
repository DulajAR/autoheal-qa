
"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");

const {
  SelfHealingLocator,
} = require("../../dist/src/index.js");

const {
  HealingAudit,
} = require("../../dist/src/core/HealingAudit.js");

const PRIMARY = "#missing";
const FALLBACK = "#valid";

const alternatives = [
  {
    name: "trusted-fallback",
    selector: FALLBACK,
    confidence: 0.95,
  },
];

function setEnvironment(t, value) {
  const previous = process.env.SELF_HEALING_ENABLED;

  t.after(() => {
    if (previous === undefined) {
      delete process.env.SELF_HEALING_ENABLED;
    } else {
      process.env.SELF_HEALING_ENABLED = previous;
    }
  });

  if (value === undefined) {
    delete process.env.SELF_HEALING_ENABLED;
  } else {
    process.env.SELF_HEALING_ENABLED = value;
  }
}

function createFixture(t) {
  const calls = [];
  const events = [];

  const validLocator = {
    first() {
      return this;
    },

    async waitFor() {},

    async count() {
      return 1;
    },

    async isVisible() {
      return true;
    },
  };

  const missingLocator = {
    first() {
      return this;
    },

    async waitFor() {
      throw new Error("Element unavailable");
    },

    async count() {
      return 0;
    },

    async isVisible() {
      return false;
    },
  };

  const page = {
    locator(selector) {
      calls.push(selector);

      return selector === FALLBACK
        ? validLocator
        : missingLocator;
    },
  };

  t.mock.method(
    HealingAudit,
    "record",
    (event) => {
      events.push(event);
    }
  );

  return {
    locator: new SelfHealingLocator(page),
    validLocator,
    calls,
    events,
  };
}

test(
  "LOC-001: self-healing is disabled by default",
  async (t) => {
    setEnvironment(t, undefined);

    const fixture = createFixture(t);

    await assert.rejects(
      fixture.locator.resolve(PRIMARY, alternatives),
      /self-healing disabled/
    );

    assert.deepEqual(fixture.calls, [PRIMARY]);
    assert.equal(fixture.events.length, 0);
  }
);

test(
  "LOC-002: environment configuration enables healing",
  async (t) => {
    setEnvironment(t, "true");

    const fixture = createFixture(t);

    const result = await fixture.locator.resolve(
      PRIMARY,
      alternatives
    );

    assert.equal(result, fixture.validLocator);
    assert.equal(fixture.events.length, 1);

    assert.deepEqual(fixture.calls, [
      PRIMARY,
      FALLBACK,
    ]);
  }
);

test(
  "LOC-003: environment configuration disables healing",
  async (t) => {
    setEnvironment(t, "false");

    const fixture = createFixture(t);

    await assert.rejects(
      fixture.locator.resolve(PRIMARY, alternatives),
      /self-healing disabled/
    );

    assert.equal(fixture.events.length, 0);
  }
);

test(
  "LOC-004: explicit true overrides disabled environment",
  async (t) => {
    setEnvironment(t, "false");

    const fixture = createFixture(t);

    const result = await fixture.locator.resolve(
      PRIMARY,
      alternatives,
      {
        enabled: true,
      }
    );

    assert.equal(result, fixture.validLocator);
    assert.equal(fixture.events.length, 1);
  }
);

test(
  "LOC-005: explicit false overrides enabled environment",
  async (t) => {
    setEnvironment(t, "true");

    const fixture = createFixture(t);

    await assert.rejects(
      fixture.locator.resolve(
        PRIMARY,
        alternatives,
        {
          enabled: false,
        }
      ),
      /self-healing disabled/
    );

    assert.deepEqual(fixture.calls, [PRIMARY]);
    assert.equal(fixture.events.length, 0);
  }
);

test(
  "LOC-006: invalid environment configuration fails safely",
  async (t) => {
    setEnvironment(t, "invalid");

    const fixture = createFixture(t);

    await assert.rejects(
      fixture.locator.resolve(PRIMARY, alternatives),
      /Invalid environment variable: SELF_HEALING_ENABLED/
    );

    assert.equal(fixture.calls.length, 0);
    assert.equal(fixture.events.length, 0);
  }
);

test(
  "LOC-007: explicit true bypasses invalid environment",
  async (t) => {
    setEnvironment(t, "invalid");

    const fixture = createFixture(t);

    const result = await fixture.locator.resolve(
      PRIMARY,
      alternatives,
      {
        enabled: true,
      }
    );

    assert.equal(result, fixture.validLocator);
    assert.equal(fixture.events.length, 1);
  }
);

test(
  "LOC-008: explicit false bypasses invalid environment",
  async (t) => {
    setEnvironment(t, "invalid");

    const fixture = createFixture(t);

    await assert.rejects(
      fixture.locator.resolve(
        PRIMARY,
        alternatives,
        {
          enabled: false,
        }
      ),
      /self-healing disabled/
    );

    assert.equal(fixture.events.length, 0);
  }
);

test(
  "LOC-009: environment is evaluated at resolution time",
  async (t) => {
    setEnvironment(t, "false");

    const fixture = createFixture(t);

    await assert.rejects(
      fixture.locator.resolve(PRIMARY, alternatives),
      /self-healing disabled/
    );

    process.env.SELF_HEALING_ENABLED = "true";

    const result = await fixture.locator.resolve(
      PRIMARY,
      alternatives
    );

    assert.equal(result, fixture.validLocator);
    assert.equal(fixture.events.length, 1);
  }
);

test(
  "LOC-010: available primary works when healing is disabled",
  async (t) => {
    setEnvironment(t, "false");

    const fixture = createFixture(t);

    const result = await fixture.locator.resolve(
      FALLBACK,
      []
    );

    assert.equal(result, fixture.validLocator);
    assert.equal(fixture.events.length, 0);
    assert.deepEqual(fixture.calls, [FALLBACK]);
  }
);
