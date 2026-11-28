"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const frameworkRoot = path.resolve(__dirname, "../..");

const entry = path.join(
  frameworkRoot,
  "dist",
  "src",
  "index.js"
);

const environmentKeys = [
  "TEST_ENV",
  "BASE_URL",
  "WORKERS",
  "HEADLESS",
  "ACTION_TIMEOUT",
  "TEST_TIMEOUT",
  "SELF_HEALING_ENABLED",
];

function verifyPublicImport(t, overrides = {}) {
  const workspace = fs.mkdtempSync(
    path.join(os.tmpdir(), "autoheal-public-api-")
  );

  t.after(() => {
    fs.rmSync(workspace, {
      recursive: true,
      force: true,
      maxRetries: 5,
      retryDelay: 200,
    });
  });

  assert.ok(
    fs.existsSync(entry),
    "Compiled package missing. Run npm run build first."
  );

  const env = { ...process.env };

  for (const key of environmentKeys) {
    delete env[key];
  }

  Object.assign(env, overrides);

  const script = `
    const assert = require("node:assert/strict");
    const api = require(${JSON.stringify(entry)});

    const expectedExports = [
      "SelfHealingLocator",
      "PolicyEnforcedSelfHealingLocator",
      "createSelfHealingRuntime",
      "loadAIRuntimeConfig"
    ];

    for (const name of expectedExports) {
      assert.equal(
        typeof api[name],
        "function",
        "Missing public export: " + name
      );
    }

    console.log("PUBLIC_API_IMPORT_OK");
  `;

  const result = spawnSync(
    process.execPath,
    ["-e", script],
    {
      cwd: workspace,
      env,
      encoding: "utf8",
      timeout: 15000,
      windowsHide: true,
      shell: false,
    }
  );

  assert.ifError(result.error);
  assert.equal(result.signal, null);

  assert.equal(
    result.status,
    0,
    [
      "Public package import failed.",
      result.stdout,
      result.stderr,
    ].join("\n")
  );

  assert.match(
    result.stdout,
    /PUBLIC_API_IMPORT_OK/
  );
}

test(
  "API-001: imports with default consumer environment",
  (t) => {
    verifyPublicImport(t);
  }
);

test(
  "API-002: imports in staging without BASE_URL",
  (t) => {
    verifyPublicImport(t, {
      TEST_ENV: "staging",
    });
  }
);

test(
  "API-003: ignores unrelated WORKERS configuration",
  (t) => {
    verifyPublicImport(t, {
      WORKERS: "invalid",
    });
  }
);

test(
  "API-004: ignores unrelated BASE_URL configuration",
  (t) => {
    verifyPublicImport(t, {
      BASE_URL: "not-a-url",
    });
  }
);

test(
  "API-005: imports with self-healing enabled",
  (t) => {
    verifyPublicImport(t, {
      SELF_HEALING_ENABLED: "true",
    });
  }
);

test(
  "API-006: ignores unrelated HEADLESS configuration",
  (t) => {
    verifyPublicImport(t, {
      HEADLESS: "invalid",
    });
  }
);

test(
  "API-007: ignores unrelated test timeout configuration",
  (t) => {
    verifyPublicImport(t, {
      TEST_TIMEOUT: "invalid",
    });
  }
);

test(
  "API-008: imports with self-healing disabled",
  (t) => {
    verifyPublicImport(t, {
      SELF_HEALING_ENABLED: "false",
    });
  }
);