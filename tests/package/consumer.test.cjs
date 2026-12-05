"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const {
  extractTypeScriptExamples,
  readApiDocument,
} = require("./docs-examples.cjs");
// --------------------------------------------
// 1. Package integration configuration
// --------------------------------------------
const frameworkRoot = path.resolve(
  __dirname,
  "../.."
);
const frameworkPackage = JSON.parse(
  fs.readFileSync(
    path.join(frameworkRoot, "package.json"),
    "utf8"
  )
);
const playwrightVersion = JSON.parse(
  fs.readFileSync(
    path.join(
      frameworkRoot,
      "node_modules",
      "@playwright",
      "test",
      "package.json"
    ),
    "utf8"
  )
).version;
const typescriptVersion = JSON.parse(
  fs.readFileSync(path.join(frameworkRoot, "node_modules", "typescript", "package.json"), "utf8")
).version;
const nodeTypesVersion = JSON.parse(
  fs.readFileSync(path.join(frameworkRoot, "node_modules", "@types", "node", "package.json"), "utf8")
).version;
const COMMAND_TIMEOUT = 300000;
// --------------------------------------------
// 2. Process execution utilities
// --------------------------------------------
function runNode(args, cwd, env = process.env) {
  const result = spawnSync(
    process.execPath,
    args,
    {
      cwd,
      env,
      encoding: "utf8",
      shell: false,
      windowsHide: true,
      timeout: COMMAND_TIMEOUT,
      maxBuffer: 10 * 1024 * 1024,
    }
  );
  assert.ifError(result.error);
  assert.equal(
    result.signal,
    null,
    "Process terminated unexpectedly"
  );
  return result;
}
function createIsolatedEnvironment(overrides = {}) {
  const env = { ...process.env };
  const configurationKeys = new Set([
    "TEST_ENV", "BASE_URL", "WORKERS", "HEADLESS",
    "ACTION_TIMEOUT", "TEST_TIMEOUT", "SELF_HEALING_ENABLED",
    "NODE_OPTIONS", "NODE_PATH", "OPENAI_API_KEY",
    "GEMINI_API_KEY", "GOOGLE_API_KEY",
  ]);
  for (const key of Object.keys(env)) {
    const normalizedKey = key.toUpperCase();
    if (
      configurationKeys.has(normalizedKey) ||
      normalizedKey.startsWith("AI_") ||
      normalizedKey.startsWith("OPENAI_") ||
      normalizedKey.startsWith("GEMINI_") ||
      normalizedKey.startsWith("DOTENV_CONFIG_")
    ) {
      delete env[key];
    }
  }
  return { ...env, ...overrides };
}

function runNpm(args, cwd) {
  const npmCli = process.env.npm_execpath;
  assert.ok(
    npmCli && fs.existsSync(npmCli),
    "Run this suite using npm run test:package"
  );
  return runNode(
    [npmCli, ...args],
    cwd
  );
}
function assertSuccess(result, description) {
  assert.equal(
    result.status,
    0,
    [
      description,
      `Exit code: ${result.status}`,
      `STDOUT:\n${result.stdout}`,
      `STDERR:\n${result.stderr}`,
    ].join("\n")
  );
}
// --------------------------------------------
// 3. Temporary workspace management
// --------------------------------------------
function createWorkspace(t) {
  const root = fs.mkdtempSync(
    path.join(os.tmpdir(), "autoheal-package-")
  );
  t.after(() => {
    fs.rmSync(root, {
      recursive: true,
      force: true,
      maxRetries: 5,
      retryDelay: 200,
    });
  });
  const archiveDirectory = path.join(
    root,
    "archives"
  );
  const consumerDirectory = path.join(
    root,
    "consumer"
  );
  fs.mkdirSync(archiveDirectory);
  fs.mkdirSync(consumerDirectory);
  return {
    root,
    archiveDirectory,
    consumerDirectory,
  };
}
// --------------------------------------------
// 4. Build and package the framework
// --------------------------------------------
function createPackageArchive(archiveDirectory) {
  const result = runNpm(
    [
      "pack",
      "--ignore-scripts", // test:package already completed the build
      "--pack-destination",
      archiveDirectory,
    ],
    frameworkRoot
  );
  assertSuccess(
    result,
    "Unable to create npm package archive"
  );
  const archives = fs
    .readdirSync(archiveDirectory)
    .filter((filename) =>
      filename.endsWith(".tgz")
    );
  assert.equal(
    archives.length,
    1,
    "Expected exactly one npm archive"
  );
  const archivePath = path.join(
    archiveDirectory,
    archives[0]
  );
  assert.ok(
    fs.statSync(archivePath).size > 0,
    "Generated package archive is empty"
  );
  return archivePath;
}
// --------------------------------------------
// 5. Independent consumer installation
// --------------------------------------------
function installConsumer(
  consumerDirectory,
  archivePath
) {
  const packagePath = path.join(
    consumerDirectory,
    "package.json"
  );
  fs.writeFileSync(
    packagePath,
    JSON.stringify(
      {
        name: "autoheal-package-consumer",
        version: "1.0.0",
        private: true,
      },
      null,
      2
    ),
    "utf8"
  );
  const result = runNpm(
    [
      "install",
      "--save-dev",
      "--save-exact",
      "--no-audit",
      "--no-fund",
      `@playwright/test@${playwrightVersion}`,
      `typescript@${typescriptVersion}`,
      `@types/node@${nodeTypesVersion}`,
      archivePath,
    ],
    consumerDirectory
  );
  assertSuccess(
    result,
    "Consumer dependency installation failed"
  );
  const installedPackageRoot = path.join(
    consumerDirectory,
    "node_modules",
    "autoheal-qa"
  );
  assert.ok(
    fs.existsSync(installedPackageRoot),
    "AutoHeal-QA was not installed"
  );
  const installedPackage = JSON.parse(
    fs.readFileSync(
      path.join(
        installedPackageRoot,
        "package.json"
      ),
      "utf8"
    )
  );
  assert.equal(
    installedPackage.name,
    frameworkPackage.name
  );
  assert.equal(
    installedPackage.version,
    frameworkPackage.version
  );
  return installedPackageRoot;
}
// --------------------------------------------
// 6. Installed package CLI execution
// --------------------------------------------
function runInstalledCLI(
  installedPackageRoot,
  consumerDirectory,
  args
) {
  const cliPath = path.join(
    installedPackageRoot,
    "bin",
    "autoheal.cjs"
  );
  assert.ok(
    fs.existsSync(cliPath),
    "Installed CLI entry point is missing"
  );
  return runNode(
    [cliPath, ...args],
    consumerDirectory
  );
}
// --------------------------------------------
// Independent TypeScript compilation
// --------------------------------------------
function compileTypeScriptConsumer(consumerDirectory, fixtureName) {
  const fixtureDirectory = path.join(consumerDirectory, "typescript-consumer");
  fs.mkdirSync(fixtureDirectory, { recursive: true });
  const sourcePath = path.join(__dirname, "fixtures", "typescript", fixtureName);
  assert.ok(fs.existsSync(sourcePath), `Missing TypeScript fixture: ${fixtureName}`);
  fs.copyFileSync(sourcePath, path.join(fixtureDirectory, fixtureName));
  const configPath = path.join(fixtureDirectory, "tsconfig.json");
  fs.writeFileSync(configPath, JSON.stringify({
    compilerOptions: {
      target: "ES2022",
      module: "NodeNext",
      moduleResolution: "NodeNext",
      lib: ["ES2022", "DOM"],
      strict: true,
      skipLibCheck: false,
      esModuleInterop: true,
      noEmit: true,
      types: ["node"],
      forceConsistentCasingInFileNames: true,
    },
    files: [fixtureName],
  }, null, 2), "utf8");
  return runNpm([
    "exec", "--offline", "--", "tsc", "--project", configPath, "--pretty", "false",
  ], consumerDirectory);
}

// Every ```ts block in docs/API.md is compiled as its
// own module against the installed package.
function compileDocumentationExamples(consumerDirectory) {
  const examples = extractTypeScriptExamples(readApiDocument());
  assert.ok(examples.length > 0, "docs/API.md has no TypeScript examples");
  const exampleDirectory = path.join(consumerDirectory, "docs-examples");
  fs.rmSync(exampleDirectory, { recursive: true, force: true });
  fs.mkdirSync(exampleDirectory, { recursive: true });
  const files = examples.map((source, index) => {
    const fileName = `api-example-${String(index + 1).padStart(2, "0")}.cts`;
    fs.writeFileSync(path.join(exampleDirectory, fileName), source, "utf8");
    return fileName;
  });
  const configPath = path.join(exampleDirectory, "tsconfig.json");
  fs.writeFileSync(configPath, JSON.stringify({
    compilerOptions: {
      target: "ES2022",
      module: "NodeNext",
      moduleResolution: "NodeNext",
      lib: ["ES2022", "DOM"],
      strict: true,
      skipLibCheck: false,
      esModuleInterop: true,
      noEmit: true,
      types: ["node"],
      forceConsistentCasingInFileNames: true,
    },
    files,
  }, null, 2), "utf8");
  return runNpm([
    "exec", "--offline", "--", "tsc", "--project", configPath, "--pretty", "false",
  ], consumerDirectory);
}

// --------------------------------------------
// 7. End-to-end package integration
// --------------------------------------------
test(
  "PKG-001: installed npm package supports the complete consumer lifecycle",
  { timeout: 900000 },
  async (t) => {
    const workspace = createWorkspace(t);
    const consumer = workspace.consumerDirectory;
    let archivePath;
    let installedPackageRoot;
    // ----------------------------------------
    // 7.1 Generate npm package archive
    // ----------------------------------------
    await t.test(
      "PKG-002: builds a distributable npm archive",
      () => {
        archivePath = createPackageArchive(
          workspace.archiveDirectory
        );
        assert.ok(
          fs.existsSync(archivePath)
        );
      }
    );
    if (!archivePath) {
      return;
    }
    // ----------------------------------------
    // 7.2 Install into independent project
    // ----------------------------------------
    await t.test(
      "PKG-003: installs into an isolated consumer project",
      () => {
        installedPackageRoot = installConsumer(
          consumer,
          archivePath
        );
      }
    );
    if (!installedPackageRoot) {
      return;
    }
    // ----------------------------------------
    // 7.3 Verify public API exports
    // ----------------------------------------
    await t.test(
      "PKG-004: exposes the public framework API",
      () => {
        const result = runNode(
          [
            "-e",
            `
              const assert = require("node:assert/strict");
              const api = require("autoheal-qa");
              for (const name of [
                "createSelfHealingRuntime",
                "loadAIRuntimeConfig",
                "PolicyEnforcedSelfHealingLocator",
                "SelfHealingLocator"
              ]) {
                assert.equal(
                  typeof api[name],
                  "function",
                  "Missing public API: " + name
                );
              }
              assert.ok(
                require.resolve("autoheal-qa/reporter")
              );
              console.log("Public API verified");
            `,
          ],
          consumer
        );
        assertSuccess(
          result,
          "Public API verification failed"
        );
      }
    );
    // Installed CommonJS compatibility
    await t.test("PKG-021: CommonJS consumer can initialize the public runtime", () => {
      const result = runNode(["-e", `
        const assert = require("node:assert/strict");
        const { createSelfHealingRuntime, loadAIRuntimeConfig, SelfHealingLocator, PolicyEnforcedSelfHealingLocator } = require("autoheal-qa");
        const config = loadAIRuntimeConfig({});
        assert.equal(config.provider, "disabled");
        assert.equal(config.recoveryEnabled, false);
        assert.equal(config.allowExternalRequests, false);
        assert.equal(config.allowProductionEnvironment, false);
        const runtime = createSelfHealingRuntime({}, {});
        assert.ok(runtime.locator instanceof PolicyEnforcedSelfHealingLocator);
        assert.deepEqual(runtime.config, config);
        const locator = new SelfHealingLocator({});
        assert.equal(typeof locator.resolve, "function");
        assert.equal(typeof runtime.locator.resolve, "function");
        console.log("COMMONJS_RUNTIME_OK");
      `], consumer);
      assertSuccess(result, "CommonJS runtime initialization failed");
      assert.match(result.stdout, /COMMONJS_RUNTIME_OK/);
    });
    await t.test("PKG-022: CommonJS consumer can load the reporter constructor", () => {
      const result = runNode(["-e", `
        const assert = require("node:assert/strict");
        const reporterModule = require("autoheal-qa/reporter");
        const Reporter = reporterModule.default ?? reporterModule;
        assert.equal(typeof Reporter, "function");
        assert.equal(typeof Reporter.prototype.onBegin, "function");
        assert.equal(typeof Reporter.prototype.onTestEnd, "function");
        assert.equal(typeof Reporter.prototype.onEnd, "function");
        console.log("COMMONJS_REPORTER_OK");
      `], consumer);
      assertSuccess(result, "CommonJS reporter compatibility failed");
      assert.match(result.stdout, /COMMONJS_REPORTER_OK/);
    });
    await t.test("PKG-023: CommonJS consumer uses the installed package entry points", () => {
      const result = runNode(["-e", `
        const assert = require("node:assert/strict");
        const path = require("node:path");
        const fs = require("node:fs");
        const packageRoot = fs.realpathSync(path.join(process.cwd(), "node_modules", "autoheal-qa"));
        for (const name of ["autoheal-qa", "autoheal-qa/reporter"]) {
          const resolved = fs.realpathSync(require.resolve(name));
          const relative = path.relative(packageRoot, resolved);
          assert.ok(relative.length > 0);
          assert.ok(!path.isAbsolute(relative) && relative !== ".." && !relative.startsWith(".." + path.sep), "Entry point resolved outside installed package");
          assert.ok(fs.existsSync(resolved));
        }
        console.log("INSTALLED_ENTRY_POINTS_OK");
      `], consumer);
      assertSuccess(result, "Installed package entry point validation failed");
      assert.match(result.stdout, /INSTALLED_ENTRY_POINTS_OK/);
    });
    // Installed native ESM compatibility
    await t.test("PKG-024: native ESM consumer supports named imports", () => {
      const result = runNode(["--input-type=module", "-e", `
        import assert from "node:assert/strict";
        import { SelfHealingLocator, PolicyEnforcedSelfHealingLocator, createSelfHealingRuntime, loadAIRuntimeConfig } from "autoheal-qa";
        for (const exported of [SelfHealingLocator, PolicyEnforcedSelfHealingLocator, createSelfHealingRuntime, loadAIRuntimeConfig]) {
          assert.equal(typeof exported, "function");
        }
        console.log("ESM_NAMED_IMPORTS_OK");
      `], consumer);
      assertSuccess(result, "ESM named imports failed");
      assert.match(result.stdout, /ESM_NAMED_IMPORTS_OK/);
    });

    await t.test("PKG-025: native ESM supports default import interoperability", () => {
      const result = runNode(["--input-type=module", "-e", `
        import assert from "node:assert/strict";
        import api from "autoheal-qa";
        import * as namespace from "autoheal-qa";
        for (const name of ["SelfHealingLocator", "PolicyEnforcedSelfHealingLocator", "createSelfHealingRuntime", "loadAIRuntimeConfig"]) {
          assert.equal(typeof api[name], "function");
          assert.equal(api[name], namespace[name]);
        }
        console.log("ESM_DEFAULT_IMPORT_OK");
      `], consumer);
      assertSuccess(result, "ESM default import interoperability failed");
      assert.match(result.stdout, /ESM_DEFAULT_IMPORT_OK/);
    });

    await t.test("PKG-026: native ESM consumer can initialize the runtime", () => {
      const result = runNode(["--input-type=module", "-e", `
        import assert from "node:assert/strict";
        import { createSelfHealingRuntime, loadAIRuntimeConfig, PolicyEnforcedSelfHealingLocator } from "autoheal-qa";
        const config = loadAIRuntimeConfig({});
        const runtime = createSelfHealingRuntime({}, {});
        assert.equal(config.provider, "disabled");
        assert.equal(config.recoveryEnabled, false);
        assert.equal(config.allowExternalRequests, false);
        assert.equal(config.allowProductionEnvironment, false);
        assert.ok(runtime.locator instanceof PolicyEnforcedSelfHealingLocator);
        assert.deepEqual(runtime.config, config);
        assert.equal(typeof runtime.locator.resolve, "function");
        console.log("ESM_RUNTIME_OK");
      `], consumer);
      assertSuccess(result, "ESM runtime initialization failed");
      assert.match(result.stdout, /ESM_RUNTIME_OK/);
    });

    await t.test("PKG-027: native ESM reporter exposes a default constructor", () => {
      const result = runNode(["--input-type=module", "-e", `
        import assert from "node:assert/strict";
        import Reporter from "autoheal-qa/reporter";
        assert.equal(typeof Reporter, "function", "ESM reporter default must be a constructor");
        assert.equal(typeof Reporter.prototype.onBegin, "function");
        assert.equal(typeof Reporter.prototype.onTestEnd, "function");
        assert.equal(typeof Reporter.prototype.onEnd, "function");
        console.log("ESM_REPORTER_OK");
      `], consumer);
      assertSuccess(result, "ESM reporter compatibility failed");
      assert.match(result.stdout, /ESM_REPORTER_OK/);
    });

    await t.test("PKG-028: CommonJS TypeScript consumer compiles with strict types", () => {
      const result = compileTypeScriptConsumer(consumer, "commonjs.cts");
      assertSuccess(result, "CommonJS TypeScript consumer compilation failed");
    });

    await t.test("PKG-029: native ESM TypeScript consumer compiles with strict types", () => {
      const result = compileTypeScriptConsumer(consumer, "esm.mts");
      assertSuccess(result, "Native ESM TypeScript consumer compilation failed");
    });

    await t.test("PKG-030: all public TypeScript API types are accessible", () => {
      const result = compileTypeScriptConsumer(consumer, "public-types.cts");
      assertSuccess(result, "Public TypeScript API validation failed");
    });

    await t.test("PKG-031: CommonJS TypeScript reporter compiles with strict types", () => {
      const result = compileTypeScriptConsumer(consumer, "reporter.cts");
      assertSuccess(result, "CommonJS TypeScript reporter compilation failed");
    });

    await t.test("PKG-032: native ESM TypeScript reporter compiles with strict types", () => {
      const result = compileTypeScriptConsumer(consumer, "reporter.mts");
      assertSuccess(result, "Native ESM TypeScript reporter compilation failed");
    });

    await t.test("PKG-033: public TypeScript API rejects invalid consumer usage", () => {
      const result = compileTypeScriptConsumer(consumer, "negative-types.cts");
      assertSuccess(result, "Negative TypeScript API validation failed");
    });

    await t.test("PKG-045: docs/API.md TypeScript examples compile with strict types", () => {
      const result = compileDocumentationExamples(consumer);
      assertSuccess(result, "API reference examples failed to compile");
    });

    await t.test("PKG-034: installed package uses secure defaults in an isolated environment", () => {
      const env = createIsolatedEnvironment();
      const script = `
        const assert = require("node:assert/strict");
        const {
          loadAIRuntimeConfig,
          createSelfHealingRuntime,
          PolicyEnforcedSelfHealingLocator,
        } = require("autoheal-qa");
        const expected = {
          provider: "disabled",
          testEnvironment: "demo",
          recoveryEnabled: false,
          allowExternalRequests: false,
          allowProductionEnvironment: false,
        };
        assert.equal(process.env.SELF_HEALING_ENABLED, undefined);
        assert.deepEqual(loadAIRuntimeConfig(), expected);
        const runtime = createSelfHealingRuntime({});
        assert.deepEqual(runtime.config, expected);
        assert.ok(runtime.locator instanceof PolicyEnforcedSelfHealingLocator);
        console.log("ISOLATED_ENVIRONMENT_OK");
      `;
      const result = runNode(["-e", script], consumer, env);
      assertSuccess(result, "Isolated consumer environment validation failed");
      assert.match(result.stdout, /ISOLATED_ENVIRONMENT_OK/);
    });

    await t.test("PKG-035: installed package does not implicitly load consumer dotenv files", () => {
      const dotenvPath = path.join(consumer, ".env");
      const marker = "AUTOHEAL_DOTENV_TEST_MARKER";
      const env = createIsolatedEnvironment();
      for (const key of Object.keys(env)) {
        if (key.toUpperCase() === marker) delete env[key];
      }
      const dotenvContent = [
        `${marker}=unexpected-load`,
        "TEST_ENV=development",
        "AI_PROVIDER=mock",
        "AI_RECOVERY_ENABLED=true",
        "SELF_HEALING_ENABLED=true",
        "",
      ].join("\n");

      // Never overwrite an existing environment file.
      fs.writeFileSync(dotenvPath, dotenvContent, { encoding: "utf8", flag: "wx" });
      try {
        const script = `
          const assert = require("node:assert/strict");
          assert.equal(process.env.AUTOHEAL_DOTENV_TEST_MARKER, undefined);
          const { loadAIRuntimeConfig, createSelfHealingRuntime } = require("autoheal-qa");
          require("autoheal-qa/reporter");
          const expected = {
            provider: "disabled",
            testEnvironment: "demo",
            recoveryEnabled: false,
            allowExternalRequests: false,
            allowProductionEnvironment: false,
          };
          assert.deepEqual(loadAIRuntimeConfig(), expected);
          const runtime = createSelfHealingRuntime({});
          assert.deepEqual(runtime.config, expected);
          for (const key of [
            "AUTOHEAL_DOTENV_TEST_MARKER",
            "TEST_ENV",
            "AI_PROVIDER",
            "AI_RECOVERY_ENABLED",
            "SELF_HEALING_ENABLED",
          ]) {
            assert.equal(process.env[key], undefined, "Unexpected environment variable: " + key);
          }
          console.log("NO_IMPLICIT_DOTENV_OK");
        `;
        const result = runNode(["-e", script], consumer, env);
        assertSuccess(result, "Implicit dotenv isolation validation failed");
        assert.match(result.stdout, /NO_IMPLICIT_DOTENV_OK/);
        assert.equal(fs.readFileSync(dotenvPath, "utf8"), dotenvContent, "Consumer dotenv file was modified");
      } finally {
        fs.rmSync(dotenvPath, { force: true });
      }
    });

    await t.test("PKG-036: installed package does not mutate consumer environment", () => {
      const env = createIsolatedEnvironment({
        TEST_ENV: "staging",
        AI_PROVIDER: "disabled",
        AI_RECOVERY_ENABLED: "false",
        SELF_HEALING_ENABLED: "false",
        AUTOHEAL_ENV_TEST_MARKER: "preserve-me",
      });
      const script = `
        const assert = require("node:assert/strict");
        // Compare without printing potentially sensitive environment values.
        const originalEnvironment = { ...process.env };
        function assertEnvironmentUnchanged(stage) {
          const expectedKeys = Object.keys(originalEnvironment).sort();
          const actualKeys = Object.keys(process.env).sort();
          assert.ok(JSON.stringify(actualKeys) === JSON.stringify(expectedKeys), stage + ": environment keys changed");
          for (const key of expectedKeys) {
            assert.ok(process.env[key] === originalEnvironment[key], stage + ": environment value changed for " + key);
          }
        }
        const { loadAIRuntimeConfig, createSelfHealingRuntime } = require("autoheal-qa");
        assertEnvironmentUnchanged("Public API import");
        require("autoheal-qa/reporter");
        assertEnvironmentUnchanged("Reporter import");
        const defaultConfig = loadAIRuntimeConfig();
        assert.equal(defaultConfig.provider, "disabled");
        assert.equal(defaultConfig.testEnvironment, "staging");
        assert.equal(defaultConfig.recoveryEnabled, false);
        assertEnvironmentUnchanged("Default configuration");
        const explicitEnvironment = Object.freeze({
          TEST_ENV: "development",
          AI_PROVIDER: "mock",
          AI_RECOVERY_ENABLED: "true",
          AI_ALLOW_EXTERNAL_REQUESTS: "false",
          AI_ALLOW_PRODUCTION_ENVIRONMENT: "false",
        });
        const originalExplicitEnvironment = { ...explicitEnvironment };
        const explicitConfig = loadAIRuntimeConfig(explicitEnvironment);
        assert.equal(explicitConfig.provider, "mock");
        assert.equal(explicitConfig.recoveryEnabled, true);
        assert.equal(explicitConfig.allowExternalRequests, false);
        assertEnvironmentUnchanged("Explicit configuration");
        const mockRuntime = createSelfHealingRuntime({}, explicitEnvironment);
        assert.deepEqual(mockRuntime.config, explicitConfig);
        assert.deepEqual(explicitEnvironment, originalExplicitEnvironment);
        assertEnvironmentUnchanged("Mock runtime initialization");
        const disabledRuntime = createSelfHealingRuntime({});
        assert.deepEqual(disabledRuntime.config, defaultConfig);
        assertEnvironmentUnchanged("Disabled runtime initialization");
        assert.throws(() => loadAIRuntimeConfig({ AI_PROVIDER: "invalid" }), /INVALID_AI_PROVIDER/);
        assertEnvironmentUnchanged("Invalid configuration rejection");
        assert.equal(process.env.AUTOHEAL_ENV_TEST_MARKER, "preserve-me");
        console.log("ENVIRONMENT_MUTATION_PROTECTION_OK");
      `;
      const result = runNode(["-e", script], consumer, env);
      assertSuccess(result, "Consumer environment mutation protection failed");
      assert.match(result.stdout, /ENVIRONMENT_MUTATION_PROTECTION_OK/);
    });

    await t.test("PKG-037: explicit runtime configuration overrides inherited environment", () => {
      const env = createIsolatedEnvironment({
        TEST_ENV: "production",
        AI_PROVIDER: "mock",
        AI_RECOVERY_ENABLED: "true",
        AI_ALLOW_EXTERNAL_REQUESTS: "true",
        AI_ALLOW_PRODUCTION_ENVIRONMENT: "true",
      });
      const script = `
        const assert = require("node:assert/strict");
        const { loadAIRuntimeConfig, createSelfHealingRuntime } = require("autoheal-qa");
        const inherited = loadAIRuntimeConfig();
        assert.deepEqual(inherited, {
          provider: "mock", testEnvironment: "production", recoveryEnabled: true,
          allowExternalRequests: true, allowProductionEnvironment: true,
        });
        const explicit = Object.freeze({ TEST_ENV: "development" });
        const expected = {
          provider: "disabled", testEnvironment: "development", recoveryEnabled: false,
          allowExternalRequests: false, allowProductionEnvironment: false,
        };
        assert.deepEqual(loadAIRuntimeConfig(explicit), expected);
        assert.deepEqual(createSelfHealingRuntime({}, explicit).config, expected);
        assert.deepEqual(loadAIRuntimeConfig(), inherited);
        assert.equal(createSelfHealingRuntime({}, {}).config.provider, "disabled");
        console.log("EXPLICIT_RUNTIME_CONFIG_OK");
      `;
      const result = runNode(["-e", script], consumer, env);
      assertSuccess(result, "Explicit runtime configuration isolation failed");
      assert.match(result.stdout, /EXPLICIT_RUNTIME_CONFIG_OK/);
    });

    await t.test("PKG-038: multiple runtimes retain independent AI policies", () => {
      const env = createIsolatedEnvironment();
      const script = `
        const assert = require("node:assert/strict");
        const { SelfHealingLocator, createSelfHealingRuntime } = require("autoheal-qa");
        (async () => {
          const source = { TEST_ENV: "development", AI_PROVIDER: "mock", AI_RECOVERY_ENABLED: "true" };
          const enabled = createSelfHealingRuntime({}, source);
          source.AI_RECOVERY_ENABLED = "false";
          const disabled = createSelfHealingRuntime({}, source);
          assert.notEqual(enabled.config, disabled.config);
          assert.notEqual(enabled.locator, disabled.locator);
          assert.equal(enabled.config.recoveryEnabled, true);
          assert.equal(disabled.config.recoveryEnabled, false);
          const calls = [];
          const originalResolve = SelfHealingLocator.prototype.resolve;
          SelfHealingLocator.prototype.resolve = async function (selector, alternatives, options) {
            calls.push({ locator: this, enabled: options.aiRecovery.enabled });
            return {};
          };
          try {
            process.env.AI_RECOVERY_ENABLED = "true";
            const options = { enabled: true, aiRecovery: { enabled: true } };
            await disabled.locator.resolve("#missing", [], options);
            process.env.AI_RECOVERY_ENABLED = "false";
            await enabled.locator.resolve("#missing", [], options);
            await disabled.locator.resolve("#missing", [], options);
            assert.deepEqual(calls.map(call => call.enabled), [false, true, false]);
            assert.equal(calls[0].locator, disabled.locator);
            assert.equal(calls[1].locator, enabled.locator);
            assert.equal(calls[2].locator, disabled.locator);
            assert.equal(options.aiRecovery.enabled, true);
          } finally {
            SelfHealingLocator.prototype.resolve = originalResolve;
          }
          console.log("INDEPENDENT_RUNTIME_POLICIES_OK");
        })().catch(error => { console.error(error); process.exitCode = 1; });
      `;
      const result = runNode(["-e", script], consumer, env);
      assertSuccess(result, "Independent runtime policy validation failed");
      assert.match(result.stdout, /INDEPENDENT_RUNTIME_POLICIES_OK/);
    });

    await t.test("PKG-039: native ESM consumer ignores implicit dotenv and unrelated application settings", () => {
      const dotenvPath = path.join(consumer, ".env");
      const marker = "AUTOHEAL_DOTENV_TEST_MARKER";
      const env = createIsolatedEnvironment({
        BASE_URL: "not-a-url", WORKERS: "invalid", HEADLESS: "invalid",
        ACTION_TIMEOUT: "invalid", TEST_TIMEOUT: "invalid",
      });
      for (const key of Object.keys(env)) {
        if (key.toUpperCase() === marker) delete env[key];
      }
      const dotenvContent = [
        `${marker}=unexpected-load`, "TEST_ENV=development",
        "AI_PROVIDER=mock", "AI_RECOVERY_ENABLED=true",
        "SELF_HEALING_ENABLED=true", "",
      ].join("\n");
      fs.writeFileSync(dotenvPath, dotenvContent, { encoding: "utf8", flag: "wx" });
      try {
        const script = `
          import assert from "node:assert/strict";
          const before = { ...process.env };
          assert.equal(before.AUTOHEAL_DOTENV_TEST_MARKER, undefined);
          const { loadAIRuntimeConfig, createSelfHealingRuntime } = await import("autoheal-qa");
          const { default: Reporter } = await import("autoheal-qa/reporter");
          assert.equal(typeof Reporter, "function");
          const expected = {
            provider: "disabled", testEnvironment: "demo", recoveryEnabled: false,
            allowExternalRequests: false, allowProductionEnvironment: false,
          };
          assert.deepEqual(loadAIRuntimeConfig(), expected);
          assert.deepEqual(createSelfHealingRuntime({}).config, expected);
          assert.ok(JSON.stringify(Object.keys(process.env).sort()) === JSON.stringify(Object.keys(before).sort()), "Environment keys changed");
          for (const key of Object.keys(before)) {
            assert.ok(process.env[key] === before[key], "Environment value changed for " + key);
          }
          console.log("ESM_ENVIRONMENT_ISOLATION_OK");
        `;
        const result = runNode(["--input-type=module", "-e", script], consumer, env);
        assertSuccess(result, "Native ESM environment isolation failed");
        assert.match(result.stdout, /ESM_ENVIRONMENT_ISOLATION_OK/);
        assert.equal(fs.readFileSync(dotenvPath, "utf8"), dotenvContent);
      } finally {
        fs.rmSync(dotenvPath, { force: true });
      }
    });

    await t.test("PKG-040: invalid runtime environment fails safely without mutation", () => {
      const env = createIsolatedEnvironment({ AI_PROVIDER: "invalid" });
      const script = `
        const assert = require("node:assert/strict");
        const before = { ...process.env };
        const { loadAIRuntimeConfig, createSelfHealingRuntime } = require("autoheal-qa");
        function unchanged() {
          assert.ok(JSON.stringify(Object.keys(process.env).sort()) === JSON.stringify(Object.keys(before).sort()), "Environment keys changed");
          for (const key of Object.keys(before)) {
            assert.ok(process.env[key] === before[key], "Environment value changed for " + key);
          }
        }
        unchanged();
        assert.throws(() => loadAIRuntimeConfig(), /INVALID_AI_PROVIDER/);
        assert.throws(() => createSelfHealingRuntime({}), /INVALID_AI_PROVIDER/);
        unchanged();
        for (const [key, value] of [
          ["AI_PROVIDER", "invalid"], ["TEST_ENV", "invalid"],
          ["AI_RECOVERY_ENABLED", "yes"], ["AI_ALLOW_EXTERNAL_REQUESTS", "1"],
          ["AI_ALLOW_PRODUCTION_ENVIRONMENT", "TRUE"],
        ]) {
          const supplied = Object.freeze({ [key]: value });
          const expected = new RegExp("INVALID_" + key);
          assert.throws(() => loadAIRuntimeConfig(supplied), expected);
          assert.throws(() => createSelfHealingRuntime({}, supplied), expected);
          assert.deepEqual(supplied, { [key]: value });
          unchanged();
        }
        assert.deepEqual(createSelfHealingRuntime({}, {}).config, {
          provider: "disabled", testEnvironment: "demo", recoveryEnabled: false,
          allowExternalRequests: false, allowProductionEnvironment: false,
        });
        unchanged();
        console.log("INVALID_RUNTIME_ENVIRONMENT_OK");
      `;
      const result = runNode(["-e", script], consumer, env);
      assertSuccess(result, "Invalid runtime environment validation failed");
      assert.match(result.stdout, /INVALID_RUNTIME_ENVIRONMENT_OK/);
    });

    // ----------------------------------------
    // 7.4 Verify installed CLI version
    // ----------------------------------------
    await t.test(
      "PKG-005: installed CLI reports the correct version",
      () => {
        const result = runInstalledCLI(
          installedPackageRoot,
          consumer,
          ["--version"]
        );
        assertSuccess(
          result,
          "Installed CLI version check failed"
        );
        assert.ok(
          result.stdout.includes(
            frameworkPackage.version
          )
        );
      }
    );
    // ----------------------------------------
    // 7.5 Initialize consumer project
    // ----------------------------------------
    const configPath = path.join(
      consumer,
      "playwright.config.cjs"
    );
    const starterPath = path.join(
      consumer,
      "tests",
      "autoheal.example.spec.cjs"
    );
    await t.test(
      "PKG-006: installed CLI initializes Playwright",
      () => {
        const result = runInstalledCLI(
          installedPackageRoot,
          consumer,
          ["init"]
        );
        assertSuccess(
          result,
          "Consumer initialization failed"
        );
        assert.match(
          result.stdout,
          /Initialization complete/
        );
        assert.ok(fs.existsSync(configPath));
        assert.ok(fs.existsSync(starterPath));
        assert.match(
          fs.readFileSync(configPath, "utf8"),
          /autoheal-qa\/reporter/
        );
      }
    );
    // ----------------------------------------
    // 7.6 Validate environment
    // ----------------------------------------
    await t.test(
      "PKG-007: initialized consumer passes diagnostics",
      () => {
        const result = runInstalledCLI(
          installedPackageRoot,
          consumer,
          ["doctor"]
        );
        assertSuccess(
          result,
          "Consumer diagnostics failed"
        );
        assert.match(
          result.stdout,
          /Environment checks passed/
        );
        assert.match(
          result.stdout,
          /PASS AutoHeal reporter/
        );
      }
    );
    // ----------------------------------------
    // 7.7 Execute generated starter test
    // ----------------------------------------
    await t.test(
      "PKG-008: generated starter test passes in Chromium",
      () => {
        const playwrightCli = path.join(
          consumer,
          "node_modules",
          "@playwright",
          "test",
          "cli.js"
        );
        const result = runNode(
          [
            playwrightCli,
            "test",
            "--config=playwright.config.cjs",
            "--workers=1",
          ],
          consumer
        );
        assertSuccess(
          result,
          "Consumer Playwright execution failed"
        );
        assert.match(
          result.stdout,
          /1 passed/
        );
      }
    );
    // ----------------------------------------
    // 7.8 Validate generated report
    // ----------------------------------------
    await t.test(
      "PKG-009: installed reporter generates valid execution metrics",
      () => {
        const reportPath = path.join(
          consumer,
          "reports",
          "autoheal",
          "summary.json"
        );
        assert.ok(
          fs.existsSync(reportPath),
          "AutoHeal report was not generated"
        );
        const report = JSON.parse(
          fs.readFileSync(reportPath, "utf8")
        );
        assert.equal(report.totalAttempts, 1);
        assert.equal(report.passedAttempts, 1);
        assert.equal(report.failedAttempts, 0);
        assert.equal(
          report.healing?.totalEvents,
          0
        );
        assert.equal(
          report.aiRecovery?.totalEvaluations,
          0
        );
      }
    );
    // ----------------------------------------
    // 7.9 Verify non-destructive initialization
    // ----------------------------------------
    await t.test(
      "PKG-010: repeated initialization preserves generated files",
      () => {
        const originalConfig = fs.readFileSync(
          configPath
        );
        const originalStarter = fs.readFileSync(
          starterPath
        );
        const originalPackage = fs.readFileSync(
          path.join(consumer, "package.json")
        );
        const result = runInstalledCLI(
          installedPackageRoot,
          consumer,
          ["init"]
        );
        assertSuccess(
          result,
          "Repeated initialization failed"
        );
        assert.match(
          result.stdout,
          /No new files created/
        );
        assert.deepEqual(
          fs.readFileSync(configPath),
          originalConfig
        );
        assert.deepEqual(
          fs.readFileSync(starterPath),
          originalStarter
        );
        assert.deepEqual(
          fs.readFileSync(
            path.join(consumer, "package.json")
          ),
          originalPackage
        );
      }
    );
    // 7.10 Verify npm executable integration
    await t.test("PKG-011: npm executes the installed CLI", () => {
      const shimName = process.platform === "win32" ? "autoheal.cmd" : "autoheal";
      assert.ok(fs.existsSync(path.join(consumer, "node_modules", ".bin", shimName)));
      const result = runNpm(["exec", "--offline", "--", "autoheal", "--version"], consumer);
      assertSuccess(result, "Installed npm executable failed");
      assert.ok(result.stdout.includes(frameworkPackage.version));
    });
    // 7.11 Installed-package recovery scenarios
    const reportPath = path.join(consumer, "reports", "autoheal", "summary.json");
    await t.test("PKG-019: installed package passes recovery scenarios", () => {
      const fixtureName = "consumer-healing.spec.cjs";
      fs.copyFileSync(path.join(__dirname, "fixtures", fixtureName), path.join(consumer, "tests", fixtureName));
      // Remove the starter report so stale output cannot satisfy validation.
      fs.rmSync(reportPath, { force: true });
      const playwrightCli = path.join(consumer, "node_modules", "@playwright", "test", "cli.js");
      const result = runNode([playwrightCli, "test", fixtureName, "--config=playwright.config.cjs", "--workers=1", "--retries=0"], consumer);
      assertSuccess(result, "Installed-package recovery tests failed");
      assert.match(result.stdout, /\b7 passed\b/);
      console.log(result.stdout);
    });
    // 7.12 Validate recovery report
    await t.test("PKG-020: installed reporter records recovery accurately", () => {
      assert.ok(fs.existsSync(reportPath), "Recovery report is missing");
      const report = JSON.parse(fs.readFileSync(reportPath, "utf8"));
      const { validateReport } = require("../../scripts/validate-healing-report.cjs");
      validateReport(report);
      assert.equal(report.framework, "AutoHeal QA");
      assert.equal(report.totalAttempts, 7);
      assert.equal(report.passedAttempts, 7);
      for (const key of ["failedAttempts", "skippedAttempts", "timedOutAttempts", "interruptedAttempts"]) {
        assert.equal(report[key], 0, key);
      }
      assert.equal(report.tests.length, 7);
      assert.equal(report.healing.totalEvents, 1);
      assert.equal(report.healing.healedAttempts, 1);
      assert.equal(report.aiRecovery.totalEvaluations, 1);
      assert.equal(report.aiRecovery.suggested, 1);
      assert.equal(report.aiRecovery.failed, 0);
      const expectedIds = Array.from({ length: 7 }, (_, index) => `PKG-${String(index + 12).padStart(3, "0")}`);
      const testById = new Map();
      for (const entry of report.tests) {
        const matches = entry.title.match(/\bPKG-\d{3}\b/g);
        assert.ok(matches && matches.length === 1, `Invalid package test title: ${entry.title}`);
        const id = matches[0];
        assert.ok(!testById.has(id), `Duplicate package test ID: ${id}`);
        assert.equal(entry.status, "passed");
        assert.equal(entry.retry, 0);
        testById.set(id, entry);
      }
      assert.deepEqual([...testById.keys()].sort(), expectedIds);
      for (const [id, entry] of testById) {
        assert.equal(entry.healingEvents.length, id === "PKG-013" ? 1 : 0, `Unexpected healing events: ${id}`);
        assert.equal(entry.aiRecoveryEvents.length, id === "PKG-017" ? 1 : 0, `Unexpected AI recovery events: ${id}`);
      }
      const event = testById.get("PKG-013").healingEvents[0];
      assert.equal(event.event, "LOCATOR_HEALED");
      assert.equal(event.primarySelector, "#missing-button");
      assert.equal(event.recoveredSelector, "#submit-button");
      assert.equal(event.strategy, "trusted-submit-fallback");
      assert.equal(event.confidence, 0.95);
      assert.equal(testById.get("PKG-017").aiRecoveryEvents[0].status, "SUGGESTED");
      console.log("[AutoHeal QA] Installed-package recovery report validated");
      console.log("Recovery scenarios: 7/7");
      console.log("Healing events: 1");
      console.log("AI evaluations: 1");
      console.log("AI suggestions: 1");
      console.log("Automatic AI healing: 0");
    });
  }
);
