import { ensureDb } from "./lib/cms/db";

/** Node.js-only startup work (imported from instrumentation.ts). Never import this from Edge code. */
export async function registerNode() {
  if (!process.env.DATABASE_URL || process.env.NEXT_PHASE === "phase-production-build") return;
  try {
    await ensureDb();
    console.info("[cms] database ready");
  } catch (error) {
    console.error("[cms] database not ready at startup:", (error as Error).message);
  }
}
