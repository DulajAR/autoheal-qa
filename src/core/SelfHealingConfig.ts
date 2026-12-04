
/**
 * AutoHeal QA
 * Standalone self-healing configuration.
 *
 * Independent of application-specific Playwright
 * and demo environment configuration.
 */

export function loadSelfHealingEnabled(
  env: NodeJS.ProcessEnv = process.env
): boolean {
  const raw = env.SELF_HEALING_ENABLED;

  if (raw === undefined || raw === "") {
    return false;
  }

  if (raw === "true") {
    return true;
  }

  if (raw === "false") {
    return false;
  }

  throw new Error(
    "Invalid environment variable: SELF_HEALING_ENABLED. Use true or false."
  );
}
