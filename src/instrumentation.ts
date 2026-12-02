/**
 * Runs once when the Next.js server starts: applies pending CMS migrations and creates the first
 * admin from ADMIN_EMAIL/ADMIN_PASSWORD. Failures are logged, not fatal.
 *
 * The import MUST stay inside this exact `process.env.NEXT_RUNTIME === "nodejs"` check: webpack
 * also compiles this file for the Edge runtime and only drops the Node-only import (mysql2,
 * node:crypto, …) when the condition is written this way.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { registerNode } = await import("./instrumentation-node");
    await registerNode();
  }
}
