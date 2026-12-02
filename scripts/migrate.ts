/**
 * Applies pending CMS schema migrations (they also run automatically on server start).
 * Run: npm run db:migrate
 */
import { closePool, ensureDb } from "../src/lib/cms/db";

ensureDb()
  .then(() => console.log("Database schema is up to date."))
  .catch((e) => {
    console.error("Migration failed:", e);
    process.exitCode = 1;
  })
  .finally(closePool);
