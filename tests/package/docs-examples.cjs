"use strict";

/**
 * Shared helpers for documentation tests.
 *
 * docs/API.md is the single source of its TypeScript
 * examples: every ```ts block is extracted and compiled
 * against the installed package (PKG-045), so examples
 * cannot drift from the public API.
 *
 * Snippets that are not meant to compile use another
 * fence language (javascript, json, text, powershell).
 */

const fs = require("node:fs");
const path = require("node:path");

const frameworkRoot = path.resolve(__dirname, "../..");

const apiDocumentPath = path.join(
  frameworkRoot,
  "docs",
  "API.md"
);

function readApiDocument() {
  if (!fs.existsSync(apiDocumentPath)) {
    throw new Error(
      `Missing API reference: ${apiDocumentPath}`
    );
  }

  return fs
    .readFileSync(apiDocumentPath, "utf8")
    .replace(/\r\n/g, "\n");
}

function extractTypeScriptExamples(markdown) {
  const normalized = markdown.replace(/\r\n/g, "\n");
  const pattern = /^```ts\n([\s\S]*?)^```[ \t]*$/gm;
  const examples = [];

  let match;

  while ((match = pattern.exec(normalized)) !== null) {
    examples.push(match[1]);
  }

  return examples;
}

module.exports = {
  apiDocumentPath,
  extractTypeScriptExamples,
  frameworkRoot,
  readApiDocument,
};
