import type { RowDataPacket } from "mysql2/promise";
import { createHash } from "node:crypto";
import { HttpError, methodNotAllowed, SESSION_COOKIE, withAdmin } from "@/lib/cms/auth";
import { execute, query } from "@/lib/cms/db";
import { hashPassword, verifyPassword } from "@/lib/cms/password";

/** Lets any signed-in user change their own password (requires the current one). */
export default withAdmin(async (req, res, user) => {
  if (req.method !== "PUT") return methodNotAllowed(res, ["PUT"]);
  const current = typeof req.body?.currentPassword === "string" ? req.body.currentPassword : "";
  const next = typeof req.body?.newPassword === "string" ? req.body.newPassword : "";
  if (next.length < 12 || next.length > 1024) throw new HttpError(400, "New password must be at least 12 characters");

  const rows = await query<RowDataPacket & { password_hash: string }>("SELECT password_hash FROM cms_users WHERE id = ?", [user.id]);
  if (!rows[0] || !(await verifyPassword(current, rows[0].password_hash))) throw new HttpError(403, "Current password is incorrect");

  await execute("UPDATE cms_users SET password_hash = ? WHERE id = ?", [await hashPassword(next), user.id]);
  // Keep this session, sign out all others.
  const token = req.cookies[SESSION_COOKIE] ?? "";
  const thisSession = createHash("sha256").update(token).digest("hex");
  await execute("DELETE FROM cms_sessions WHERE user_id = ? AND id <> ?", [user.id, thisSession]);
  return res.status(200).json({ ok: true });
});
