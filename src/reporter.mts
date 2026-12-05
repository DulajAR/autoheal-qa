
/**
 * AutoHeal QA
 * Native ESM Playwright reporter entry point
 *
 * Provides ESM consumers with the reporter constructor
 * while preserving the existing CommonJS implementation.
 */

import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

const reporterModule = require("./reporter.js") as
  typeof import("./reporter.js");

const AutoHealReporter = reporterModule.default;

export default AutoHealReporter;
