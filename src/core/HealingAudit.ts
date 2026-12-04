import { test } from "@playwright/test";
import { Logger } from "./Logger";
import { selectorFingerprint } from "./SelectorRedaction";

export type HealingAuditEvent = {
  event: "LOCATOR_HEALED";
  timestamp: string;
  primarySelector: string;
  recoveredSelector: string;
  strategy: string;
  confidence: number;
};

export class HealingAudit {
  static record(
    event: Omit<
      HealingAuditEvent,
      "event" | "timestamp"
    >
  ): void {
    const auditEvent: HealingAuditEvent = {
      event: "LOCATOR_HEALED",
      timestamp: new Date().toISOString(),
      ...event,
    };

    // Console logs carry selector fingerprints only.
    Logger.warn("LOCATOR_HEALED", {
      primarySelector: selectorFingerprint(
        auditEvent.primarySelector
      ),
      recoveredSelector: selectorFingerprint(
        auditEvent.recoveredSelector
      ),
      strategy: auditEvent.strategy,
      confidence: auditEvent.confidence,
    });

    // The report attachment keeps the full selectors.
    try {
      const testInfo = test.info();

      testInfo.attachments.push({
        name: "autoheal-healing-event",
        contentType: "application/json",
        body: Buffer.from(
          JSON.stringify(auditEvent),
          "utf8"
        ),
      });
    } catch {
      // Allow logging outside Playwright test context.
    }
  }
}
