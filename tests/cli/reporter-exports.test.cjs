
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const {
  reporterInstalled,
} = require("../../bin/autoheal.cjs");

// -----------------------------------
// 1. Temporary consumer fixture
// -----------------------------------

function createConsumer(
  t,
  reporterExport,
  options = {}
) {
  const root = fs.mkdtempSync(
    path.join(os.tmpdir(), "autoheal-reporter-")
  );

  t.after(() => {
    fs.rmSync(root, {
      recursive: true,
      force: true,
      maxRetries: 5,
      retryDelay: 200,
    });
  });

  const packageRoot = path.join(
    root,
    "node_modules",
    "autoheal-qa"
  );

  const distRoot = path.join(
    packageRoot,
    "dist",
    "src"
  );

  fs.mkdirSync(distRoot, {
    recursive: true,
  });

  fs.writeFileSync(
    path.join(root, "package.json"),
    JSON.stringify({
      name: "reporter-test-consumer",
      version: "1.0.0",
      private: true,
    }),
    "utf8"
  );

  fs.writeFileSync(
    path.join(packageRoot, "package.json"),
    JSON.stringify({
      name: options.packageName ?? "autoheal-qa",
      version: "1.0.0",
      type: "commonjs",
      exports: {
        "./reporter": reporterExport,
      },
    }),
    "utf8"
  );

  if (options.createReporter !== false) {
    fs.writeFileSync(
      path.join(distRoot, "reporter.js"),
      "module.exports = class AutoHealReporter {};",
      "utf8"
    );
  }

  fs.writeFileSync(
    path.join(distRoot, "reporter.mjs"),
    "export default class AutoHealReporter {};",
    "utf8"
  );

  return root;
}

// -----------------------------------
// 2. Reporter export compatibility
// -----------------------------------

test("REP-001: supports string reporter exports", (t) => {
  const root = createConsumer(
    t,
    "./dist/src/reporter.js"
  );

  assert.equal(reporterInstalled(root), true);
});

test("REP-002: supports flat conditional exports", (t) => {
  const root = createConsumer(t, {
    types: "./dist/src/reporter.d.ts",
    require: "./dist/src/reporter.js",
    default: "./dist/src/reporter.js",
  });

  assert.equal(reporterInstalled(root), true);
});

test("REP-003: supports nested CommonJS and ESM exports", (t) => {
  const root = createConsumer(t, {
    import: {
      types: "./dist/src/reporter.d.mts",
      default: "./dist/src/reporter.mjs",
    },
    require: {
      types: "./dist/src/reporter.d.ts",
      default: "./dist/src/reporter.js",
    },
    default: "./dist/src/reporter.js",
  });

  assert.equal(reporterInstalled(root), true);
});

test("REP-004: supports default-only reporter exports", (t) => {
  const root = createConsumer(t, {
    default: "./dist/src/reporter.js",
  });

  assert.equal(reporterInstalled(root), true);
});

// -----------------------------------
// 3. Invalid package configurations
// -----------------------------------

test("REP-005: rejects missing reporter files", (t) => {
  const root = createConsumer(
    t,
    "./dist/src/reporter.js",
    {
      createReporter: false,
    }
  );

  assert.equal(reporterInstalled(root), false);
});

test("REP-006: rejects an incorrect package name", (t) => {
  const root = createConsumer(
    t,
    "./dist/src/reporter.js",
    {
      packageName: "incorrect-package",
    }
  );

  assert.equal(reporterInstalled(root), false);
});

test("REP-007: rejects exports outside the package", (t) => {
  const root = createConsumer(
    t,
    "../outside-reporter.js"
  );

  fs.writeFileSync(
    path.join(
      root,
      "node_modules",
      "outside-reporter.js"
    ),
    "module.exports = class Reporter {};",
    "utf8"
  );

  assert.equal(reporterInstalled(root), false);
});

test("REP-008: rejects a disabled reporter export", (t) => {
  const root = createConsumer(t, null);

  assert.equal(reporterInstalled(root), false);
});

test("REP-009: rejects a missing nested require target", (t) => {
  const root = createConsumer(t, {
    import: {
      default: "./dist/src/reporter.mjs",
    },
    require: {
      default: "./dist/src/missing-reporter.js",
    },
    default: "./dist/src/reporter.js",
  });

  assert.equal(reporterInstalled(root), false);
});

test("REP-010: rejects a malformed package manifest", (t) => {
  const root = createConsumer(
    t,
    "./dist/src/reporter.js"
  );

  fs.writeFileSync(
    path.join(
      root,
      "node_modules",
      "autoheal-qa",
      "package.json"
    ),
    "{ invalid json",
    "utf8"
  );

  assert.equal(reporterInstalled(root), false);
});
