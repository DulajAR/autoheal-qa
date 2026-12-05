"use strict";

/**
 * Console logs must never contain raw selectors: a selector can embed
 * user data (attribute values, text). Logs carry a stable fingerprint
 * instead: "sel:" + the first 12 hex characters of SHA-256(selector).
 *
 * Thrown errors and report attachments keep the full selector
 * (owner decision: redact logs only).
 */

const { test } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");

const {
  SelfHealingLocator,
} = require("../../dist/src/index.js");

const {
  HealingAudit,
} = require("../../dist/src/core/HealingAudit.js");

const PRIMARY = 'input[value="jane.doe@example.com"]';
const FALLBACK = '[data-session="tok-9f8e7d6c5b4a"]';
const UNAVAILABLE = "text=Account 4111 1111 1111 1111";

const SENSITIVE_FRAGMENTS = [
  "jane.doe@example.com",
  "tok-9f8e7d6c5b4a",
  "4111 1111 1111 1111",
];

function fingerprint(selector) {
  return "sel:" + crypto
    .createHash("sha256")
    .update(selector, "utf8")
    .digest("hex")
    .slice(0, 12);
}

function captureConsole(t) {
  const lines = [];

  for (const method of ["log", "info", "warn", "error", "debug"]) {
    t.mock.method(console, method, (...args) => {
      lines.push(args.map(String).join(" "));
    });
  }

  return lines;
}

function assertRedacted(lines) {
  const output = lines.join("\n");

  assert.ok(lines.length > 0, "Expected log output");

  for (const fragment of SENSITIVE_FRAGMENTS) {
    assert.ok(
      !output.includes(fragment),
      `Log output contains a raw selector fragment: ${fragment}`
    );
  }

  return output;
}

function locatorFor(available) {
  return {
    first() {
      return this;
    },

    async waitFor() {
      if (!available) throw new Error("Element unavailable");
    },

    async count() {
      return available ? 1 : 0;
    },

    async isVisible() {
      return available;
    },
  };
}

function createPage() {
  return {
    locator(selector) {
      return locatorFor(selector === FALLBACK);
    },
  };
}

const fallback = [
  { name: "trusted-fallback", selector: FALLBACK, confidence: 0.95 },
];

test("LOG-001: successful healing logs selector fingerprints only", async (t) => {
  const lines = captureConsole(t);
  const healer = new SelfHealingLocator(createPage());

  await healer.resolve(PRIMARY, fallback, {
    enabled: true,
    timeoutMs: 50,
  });

  const output = assertRedacted(lines);

  assert.ok(output.includes(fingerprint(PRIMARY)));
  assert.ok(output.includes(fingerprint(FALLBACK)));

  const healed = lines
    .map((line) => JSON.parse(line))
    .find((entry) => entry.message === "LOCATOR_HEALED");

  assert.ok(healed, "Expected a LOCATOR_HEALED log entry");
  assert.equal(healed.primarySelector, fingerprint(PRIMARY));
  assert.equal(healed.recoveredSelector, fingerprint(FALLBACK));
  assert.equal(healed.strategy, "trusted-fallback");
  assert.equal(healed.confidence, 0.95);
});

test("LOG-002: disabled healing logs a fingerprint but throws the full selector", async (t) => {
  const lines = captureConsole(t);
  const healer = new SelfHealingLocator(createPage());

  await assert.rejects(
    healer.resolve(UNAVAILABLE, fallback, {
      enabled: false,
      timeoutMs: 50,
    }),
    {
      message:
        `Primary locator unavailable and self-healing disabled: ${UNAVAILABLE}`,
    }
  );

  const output = assertRedacted(lines);
  assert.ok(output.includes(fingerprint(UNAVAILABLE)));
});

test("LOG-003: failed healing logs a fingerprint but throws the full selector", async (t) => {
  const lines = captureConsole(t);
  const healer = new SelfHealingLocator(createPage());

  await assert.rejects(
    healer.resolve(UNAVAILABLE, [], {
      enabled: true,
      timeoutMs: 50,
    }),
    {
      message: `Self-healing failed for locator: ${UNAVAILABLE}`,
    }
  );

  const output = assertRedacted(lines);
  assert.ok(output.includes(fingerprint(UNAVAILABLE)));
});

test("LOG-004: HealingAudit logs fingerprints when recorded directly", (t) => {
  const lines = captureConsole(t);

  HealingAudit.record({
    primarySelector: PRIMARY,
    recoveredSelector: FALLBACK,
    strategy: "direct",
    confidence: 0.9,
  });

  assertRedacted(lines);

  const entry = JSON.parse(lines[0]);
  assert.equal(entry.message, "LOCATOR_HEALED");
  assert.equal(entry.primarySelector, fingerprint(PRIMARY));
  assert.equal(entry.recoveredSelector, fingerprint(FALLBACK));
});
