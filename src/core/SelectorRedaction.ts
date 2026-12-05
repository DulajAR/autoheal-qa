
import { createHash } from "node:crypto";

/**
 * AutoHeal QA
 * Selector redaction for console logs.
 *
 * A selector can embed user or application data, for
 * example input[value="jane@example.com"]. Console logs
 * carry a stable fingerprint instead of the selector:
 *
 *   "sel:" + first 12 hex characters of SHA-256(selector)
 *
 * The same selector always yields the same fingerprint,
 * so log lines can be correlated with each other and with
 * report entries, which keep the full selector.
 */
export function selectorFingerprint(
  selector: string
): string {
  if (typeof selector !== "string") {
    return "sel:invalid";
  }

  return "sel:" + createHash("sha256")
    .update(selector, "utf8")
    .digest("hex")
    .slice(0, 12);
}
