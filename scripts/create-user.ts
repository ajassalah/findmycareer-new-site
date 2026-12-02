/**
 * Creates or resets a studio user from the command line.
 *   npm run cms:user -- you@example.com "Your Name" admin
 * The password is read from the CMS_PASSWORD environment variable (never pass it as an argument).
 */
import { closePool, execute } from "../src/lib/cms/db";
import { hashPassword } from "../src/lib/cms/password";

async function main() {
  const [email, name = "Administrator", role = "admin"] = process.argv.slice(2);
  const password = process.env.CMS_PASSWORD || "";
  if (!email || !email.includes("@")) throw new Error('Usage: CMS_PASSWORD=... npm run cms:user -- email "Name" [admin|editor]');
  if (password.length < 12) throw new Error("Set CMS_PASSWORD to a password of at least 12 characters");
  if (role !== "admin" && role !== "editor") throw new Error("Role must be admin or editor");
  await execute(
    `INSERT INTO cms_users (email, name, role, password_hash) VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE name = VALUES(name), role = VALUES(role), password_hash = VALUES(password_hash)`,
    [email.trim().toLowerCase(), name, role, await hashPassword(password)],
  );
  console.log(`User ${email} saved as ${role}.`);
}

main()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(closePool);
