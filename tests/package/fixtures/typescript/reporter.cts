import type {
  Reporter,
  TestCase,
  TestResult,
  FullResult,
} from "@playwright/test/reporter";

import AutoHealReporter from "autoheal-qa/reporter";

export function createCommonJSReporter(): Reporter {
  const reporter: Reporter = new AutoHealReporter();

  return reporter;
}

export function verifyCommonJSReporterLifecycle(
  test: TestCase,
  result: TestResult,
  fullResult: FullResult
): void {
  const reporter = new AutoHealReporter();

  reporter.onBegin();

  reporter.onTestEnd(test, result);

  reporter.onEnd(fullResult);
}