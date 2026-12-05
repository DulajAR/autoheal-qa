"use strict";

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const crypto = require("node:crypto");
const { spawnSync } = require("node:child_process");

const root = path.resolve(__dirname, "../..");
const manifest = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const requiredFiles = [
  "package.json", "README.md", "bin/autoheal.cjs", "bin/init-project.cjs",
  "docs/API.md", "docs/CLI.md", "docs/GETTING_STARTED.md",
  "dist/src/index.js", "dist/src/index.d.ts",
  "dist/src/reporter.js", "dist/src/reporter.d.ts",
  "dist/src/reporter.mjs", "dist/src/reporter.d.mts",
  "dist/src/core/SelfHealingConfig.js", "dist/src/core/SelfHealingConfig.d.ts",
  "dist/src/ai/AIRuntimeConfig.js", "dist/src/ai/AIRuntimeFactory.js",
];
const allowedFiles = new Set(requiredFiles.filter((file) => !file.startsWith("dist/")));
const forbiddenSegment = /^(?:\.env.*|\.git|\.github|node_modules|reports|test-results|tests|coverage|credentials.*|secrets.*|fixtures|test-data|pages)$/i;
const forbiddenName = /stale-(?:package|build)-test|environment-isolation-review/i;
const compiledPath = /^dist\/(?:src|config)\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.(?:js|mjs|d\.ts|d\.mts)(?:\.map)?$/;

let workspace;
let archive;
let metadata;
let archivePaths;
let extractedRoot;

function run(command, args, cwd) {
  const result = spawnSync(command, args, {
    cwd, encoding: "utf8", shell: false, windowsHide: true,
    timeout: 300000, maxBuffer: 10 * 1024 * 1024,
  });
  assert.ifError(result.error);
  assert.equal(result.signal, null, "Package command terminated unexpectedly");
  assert.equal(result.status, 0, `Package command failed: ${command}`);
  return result.stdout;
}

function assertAllowedPath(file) {
  assert.equal(typeof file, "string");
  assert.ok(!file.includes("\\"), "Unexpected path separator");
  assert.ok(!file.split("/").some((part) => !part || part === "." || part === ".."),
    "Invalid archive path");
  assert.ok(allowedFiles.has(file) || compiledPath.test(file), `Unexpected package file: ${file}`);
  assert.ok(!file.split("/").some((part) => forbiddenSegment.test(part)),
    `Forbidden package path: ${file}`);
  assert.ok(!forbiddenName.test(file), `Stale or temporary package file: ${file}`);
}

function listFiles(directory, prefix = "") {
  const files = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const relative = prefix + entry.name;
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...listFiles(absolute, relative + "/"));
    else {
      assert.ok(entry.isFile(), `Unexpected non-regular file: ${relative}`);
      files.push(relative);
    }
  }
  return files;
}

function collectTargets(value) {
  if (typeof value === "string") return [value];
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return Object.values(value).flatMap(collectTargets);
  }
  throw new Error("Unexpected package export target");
}

before(() => {
  const npmCli = process.env.npm_execpath;
  assert.ok(npmCli && fs.existsSync(npmCli), "Run using npm run test:package");
  workspace = fs.mkdtempSync(path.join(os.tmpdir(), "autoheal-integrity-"));
  // The parent npm test command has already built dist. Do not rebuild it here.
  const raw = run(process.execPath, [npmCli, "pack", "--ignore-scripts", "--json",
    "--pack-destination", workspace], root);
  const packages = JSON.parse(raw);
  assert.ok(Array.isArray(packages) && packages.length === 1, "Expected one package");
  metadata = packages[0];
  assert.equal(metadata.filename, `${manifest.name}-${manifest.version}.tgz`);
  archive = path.join(workspace, metadata.filename);
  assert.ok(fs.statSync(archive).isFile());

  // Inspect the real, locally generated archive before extracting it.
  // Pass tar a bare file name relative to the workspace (its cwd). GNU tar,
  // which Git for Windows can place first on PATH, reads "C:\..." as a
  // remote "host:path" archive; bsdtar and Linux tar accept relative names too.
  const archiveName = metadata.filename;
  const entries = run("tar", ["-tzf", archiveName], workspace).trim().split(/\r?\n/);
  archivePaths = entries.map((entry) => {
    assert.ok(entry.startsWith("package/"), "Unexpected archive root");
    const file = entry.slice("package/".length);
    assertAllowedPath(file);
    return file;
  });
  assert.equal(new Set(archivePaths).size, archivePaths.length, "Duplicate archive paths");
  extractedRoot = path.join(workspace, "package");
  run("tar", ["-xzf", archiveName], workspace);
  assert.ok(fs.lstatSync(extractedRoot).isDirectory());
});

after(() => {
  if (workspace) fs.rmSync(workspace, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
});

test("PKG-041: npm archive metadata matches the generated archive", () => {
  assert.equal(metadata.name, manifest.name);
  assert.equal(metadata.version, manifest.version);
  assert.ok(Array.isArray(metadata.files));
  assert.equal(metadata.entryCount, metadata.files.length);
  const bytes = fs.readFileSync(archive);
  assert.equal(metadata.size, bytes.length);
  assert.equal(metadata.integrity, "sha512-" + crypto.createHash("sha512").update(bytes).digest("base64"));
  assert.deepEqual([...archivePaths].sort(), metadata.files.map((file) => file.path).sort());
  assert.deepEqual(listFiles(extractedRoot).sort(), [...archivePaths].sort());
  for (const file of metadata.files) {
    assertAllowedPath(file.path);
    assert.equal(fs.statSync(path.join(extractedRoot, file.path)).size, file.size,
      `Archived file size mismatch: ${file.path}`);
  }
});

test("PKG-042: archive contains required files and excludes unwanted paths", () => {
  const files = new Set(archivePaths);
  for (const file of requiredFiles) assert.ok(files.has(file), `Missing package file: ${file}`);
  for (const file of archivePaths) assertAllowedPath(file);
});

test("PKG-043: packaged public entry points exist and match the manifest", () => {
  const packed = JSON.parse(fs.readFileSync(path.join(extractedRoot, "package.json"), "utf8"));
  for (const key of ["name", "version", "private", "type", "main", "types", "bin", "exports", "engines"]) {
    assert.deepEqual(packed[key], manifest[key], `Packaged manifest mismatch: ${key}`);
  }
  assert.equal(packed.private, true, "Package publication guard must remain enabled");
  assert.deepEqual(Object.keys(packed.exports).sort(), [".", "./reporter"]);
  const files = new Set(archivePaths);
  for (const target of [packed.main, packed.types, ...collectTargets(packed.bin), ...collectTargets(packed.exports)]) {
    const relative = target.replace(/^\.\//, "");
    assertAllowedPath(relative);
    assert.ok(files.has(relative), `Missing entry point: ${relative}`);
    assert.ok(fs.statSync(path.join(extractedRoot, relative)).size > 0, `Empty entry point: ${relative}`);
  }
});

test("PKG-044: archived text has no obvious embedded credential signatures", () => {
  // Heuristic checks only; never include matching credential values in output.
  const signatures = [
    ["private key block", /-----BEGIN (?:RSA |EC |OPENSSH |DSA |ENCRYPTED )?PRIVATE KEY-----\r?\n[A-Za-z0-9+/=]{32,}/],
    ["Google API key", /\bAIza[A-Za-z0-9_-]{35}\b/],
    ["OpenAI-style key", /\bsk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{40,}\b/],
    ["GitHub token", /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{60,})\b/],
  ];
  for (const file of archivePaths) {
    const text = fs.readFileSync(path.join(extractedRoot, file), "utf8");
    for (const [label, pattern] of signatures) {
      assert.ok(!pattern.test(text), `Potential ${label} in packaged file: ${file}`);
    }
  }
});

test("PKG-046: relative links in packaged docs resolve inside the archive", () => {
  // docs/*.md travel with the package, so a link from one of them must
  // reach a file that is also packaged. README.md is excluded: it is
  // written for the repository page and links to files kept out of the
  // package (CHANGELOG.md, the release checklist).
  const files = new Set(archivePaths);
  const documents = archivePaths.filter((file) => /^docs\/[^/]+\.md$/.test(file));
  assert.ok(documents.includes("docs/API.md"), "docs/API.md is not packaged");
  let checked = 0;
  for (const document of documents) {
    const text = fs.readFileSync(path.join(extractedRoot, document), "utf8");
    for (const match of text.matchAll(/\]\(([^)\s]+)\)/g)) {
      const target = match[1];
      if (/^(?:[a-z][a-z0-9+.-]*:|#)/i.test(target)) continue;
      const file = path.posix.normalize(path.posix.join(path.posix.dirname(document), target.split("#")[0]));
      assert.ok(files.has(file), `Packaged ${document} links to ${target}, which is not packaged`);
      checked += 1;
    }
  }
  assert.ok(checked > 0, "No relative documentation links were checked");
});
