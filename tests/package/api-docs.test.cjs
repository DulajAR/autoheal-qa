"use strict";

/**
 * docs/API.md must stay in step with the source:
 * - every TypeScript example imports the public package
 * - every environment variable the framework reads is
 *   documented, and nothing undocumented is listed
 * - every public export has its own reference heading
 *
 * The examples themselves are compiled against the
 * installed package in PKG-045 (consumer.test.cjs).
 */

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
  extractTypeScriptExamples,
  frameworkRoot,
  readApiDocument,
} = require("./docs-examples.cjs");

const MINIMUM_EXAMPLES = 4;

function listSourceFiles(directory) {
  const files = [];

  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);

    if (entry.isDirectory()) {
      files.push(...listSourceFiles(fullPath));
    } else if (/\.(ts|mts|cts)$/.test(entry.name)) {
      files.push(fullPath);
    }
  }

  return files;
}

function environmentVariablesReadBySource() {
  const names = new Set();

  for (const file of listSourceFiles(path.join(frameworkRoot, "src"))) {
    const source = fs.readFileSync(file, "utf8");

    for (const match of source.matchAll(/\benv\.([A-Z][A-Z0-9_]*)\b/g)) {
      names.add(match[1]);
    }
  }

  return names;
}

function section(markdown, heading) {
  const start = markdown.indexOf(`\n## ${heading}\n`);

  assert.notEqual(start, -1, `Missing section: ## ${heading}`);

  const rest = markdown.slice(start + 1);
  const next = rest.indexOf("\n## ", 1);

  return next === -1 ? rest : rest.slice(0, next);
}

function publicExportNames() {
  const index = fs.readFileSync(
    path.join(frameworkRoot, "src", "index.ts"),
    "utf8"
  );

  const names = new Set();

  for (const block of index.matchAll(/export\s+(?:type\s+)?\{([^}]*)\}/g)) {
    for (const raw of block[1].split(",")) {
      const name = raw.trim();

      if (name) {
        names.add(name);
      }
    }
  }

  return names;
}

test("DOC-001: API reference TypeScript examples target the public package", () => {
  const examples = extractTypeScriptExamples(readApiDocument());

  assert.ok(
    examples.length >= MINIMUM_EXAMPLES,
    `Expected at least ${MINIMUM_EXAMPLES} TypeScript examples, found ${examples.length}`
  );

  examples.forEach((example, index) => {
    assert.match(
      example,
      /from "autoheal-qa"/,
      `TypeScript example ${index + 1} must import from "autoheal-qa"`
    );

    assert.doesNotMatch(
      example,
      /from "\.{1,2}\//,
      `TypeScript example ${index + 1} must not use relative imports`
    );
  });
});

test("DOC-002: every environment variable read by the framework is documented", () => {
  const sourceNames = environmentVariablesReadBySource();

  assert.ok(sourceNames.size > 0, "No environment variables found in src");

  const table = section(readApiDocument(), "Environment variables");

  const documented = new Set(
    [...table.matchAll(/^\| `([A-Z][A-Z0-9_]*)`/gm)].map((match) => match[1])
  );

  for (const name of sourceNames) {
    assert.ok(documented.has(name), `Undocumented environment variable: ${name}`);
  }

  for (const name of documented) {
    assert.ok(
      sourceNames.has(name),
      `Documented environment variable is not read by src: ${name}`
    );
  }
});

test("DOC-003: every public export has a reference heading", () => {
  const document = readApiDocument();
  const names = publicExportNames();

  assert.ok(names.size > 0, "No public exports found in src/index.ts");

  for (const name of names) {
    assert.ok(
      document.includes(`\n### \`${name}\``),
      `Public export is missing a "### \`${name}\`" heading`
    );
  }
});
