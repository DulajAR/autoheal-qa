"use strict";

/**
 * Release documentation must stay in step with the repository:
 * - CHANGELOG.md has a section for the package.json version
 * - every `npm run <script>` in the docs names a real script
 * - the release checklist lists exactly the CI jobs that the
 *   workflows define
 */

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const frameworkRoot = path.resolve(__dirname, "../..");

const packageJson = JSON.parse(
  fs.readFileSync(path.join(frameworkRoot, "package.json"), "utf8")
);

function readDocument(...segments) {
  const filePath = path.join(frameworkRoot, ...segments);

  assert.ok(fs.existsSync(filePath), `Missing document: ${segments.join("/")}`);

  return fs.readFileSync(filePath, "utf8").replace(/\r\n/g, "\n");
}

function documentationFiles() {
  const docs = fs
    .readdirSync(path.join(frameworkRoot, "docs"))
    .filter((name) => name.endsWith(".md"))
    .map((name) => ["docs", name]);

  return [["README.md"], ["CHANGELOG.md"], ...docs];
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Matrix values of one job: { os: ["ubuntu-latest", ...], ... }.
// Supports the plain list form the workflows use.
function readMatrix(jobSource, file) {
  const lines = jobSource.split("\n");
  const start = lines.findIndex((line) => /^ {6}matrix:\s*$/.test(line));
  const matrix = {};

  if (start === -1) {
    return matrix;
  }

  let key = null;

  for (const line of lines.slice(start + 1)) {
    if (/^\s*(#.*)?$/.test(line)) {
      continue;
    }

    if (!/^ {8}/.test(line)) {
      break;
    }

    const keyMatch = line.match(/^ {8}([A-Za-z0-9_-]+):\s*$/);
    const itemMatch = line.match(/^ {10}- (.+)$/);

    if (keyMatch) {
      key = keyMatch[1];
      matrix[key] = [];
    } else if (itemMatch && key) {
      matrix[key].push(itemMatch[1].trim().replace(/^["']|["']$/g, ""));
    } else {
      assert.fail(`${file}: unsupported matrix line: ${line.trim()}`);
    }
  }

  return matrix;
}

// Expand "${{ matrix.key }}" into every combination.
function expandJobName(template, matrix, file) {
  let names = [template];

  for (const [key, values] of Object.entries(matrix)) {
    const expression = new RegExp(
      "\\$\\{\\{\\s*matrix\\." + escapeRegExp(key) + "\\s*\\}\\}"
    );

    names = names.flatMap((name) => {
      const match = name.match(expression);

      return match
        ? values.map((value) => name.split(match[0]).join(value))
        : [name];
    });
  }

  for (const name of names) {
    assert.doesNotMatch(name, /\$\{\{/, `${file}: cannot expand job name "${template}"`);
  }

  return names;
}

// Concrete job names, as GitHub shows them, per workflow file.
function workflowJobNames() {
  const directory = path.join(frameworkRoot, ".github", "workflows");
  const jobs = new Map();

  for (const file of fs.readdirSync(directory).filter((name) => /\.ya?ml$/.test(name))) {
    const source = fs.readFileSync(path.join(directory, file), "utf8").replace(/\r\n/g, "\n");
    const jobsBlock = source.slice(source.search(/^jobs:\s*$/m));
    const jobSources = jobsBlock.split(/^(?= {2}[A-Za-z0-9_-]+:\s*$)/m).slice(1);
    const names = [];

    for (const jobSource of jobSources) {
      const nameMatch = jobSource.match(/^ {2}[A-Za-z0-9_-]+:\s*\n {4}name:\s*(.+)$/m);

      // A job without "name:" on its first line would be
      // skipped silently; fail instead so the parser is updated.
      assert.ok(nameMatch, `${file}: every job must declare "name:" as its first key`);

      const template = nameMatch[1].trim().replace(/^["']|["']$/g, "");

      names.push(...expandJobName(template, readMatrix(jobSource, file), file));
    }

    jobs.set(file, names);
  }

  return jobs;
}

// Rows of the checklist's CI table: | `Job name` | `workflow.yml` |
function checklistJobs() {
  const checklist = readDocument("docs", "RELEASE_CHECKLIST.md");

  return [...checklist.matchAll(/^\| `([^`]+)` \| `([^`]+\.ya?ml)` \|/gm)].map(
    (match) => ({ job: match[1], file: match[2] })
  );
}

test("DOC-004: CHANGELOG.md has a section for the package version", () => {
  const changelog = readDocument("CHANGELOG.md");
  const version = packageJson.version;

  assert.match(
    changelog,
    new RegExp(`^## \\[${escapeRegExp(version)}\\]`, "m"),
    `CHANGELOG.md has no "## [${version}]" section`
  );
});

test("DOC-005: every npm script named in the documentation exists", () => {
  const scripts = new Set(Object.keys(packageJson.scripts));

  for (const segments of documentationFiles()) {
    const document = readDocument(...segments);

    for (const match of document.matchAll(/\bnpm run ([A-Za-z0-9:_-]+)/g)) {
      assert.ok(
        scripts.has(match[1]),
        `${segments.join("/")} names a missing npm script: ${match[1]}`
      );
    }
  }
});

test("DOC-006: the release checklist lists exactly the CI jobs the workflows define", () => {
  const workflows = workflowJobNames();
  const rows = checklistJobs();

  assert.ok(rows.length > 0, "Release checklist has no CI job table rows");

  const expected = [...workflows]
    .flatMap(([file, names]) => names.map((name) => `${file} :: ${name}`))
    .sort();

  const listed = rows.map(({ file, job }) => `${file} :: ${job}`).sort();

  assert.deepEqual(listed, expected);
});
