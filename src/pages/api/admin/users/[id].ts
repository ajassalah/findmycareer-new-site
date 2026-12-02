import type { RowDataPacket } from "mysql2/promise";
import { z } from "zod";
import { HttpError, idParam, methodNotAllowed, withAdmin } from "@/lib/cms/auth";
import { execute, query } from "@/lib/cms/db";
import { hashPassword } from "@/lib/cms/password";

const updateSchema = z.object({
  name: z.string().trim().min(1).max(191).optional(),
  role: z.enum(["admin", "editor"]).optional(),
  password: z.string().min(12, "Password must be at least 12 characters").max(1024).optional(),
});

async function adminCount() {
  const rows = await query<RowDataPacket & { n: number }>("SELECT COUNT(*) AS n FROM cms_users WHERE role = 'admin'");
  return Number(rows[0].n);
}

export default withAdmin(
  async (req, res, me) => {
    const id = idParam(req.query.id);
    const rows = await query<RowDataPacket & { role: string }>("SELECT role FROM cms_users WHERE id = ?", [id]);
    if (!rows[0]) throw new HttpError(404, "User not found");

    if (req.method === "PUT") {
      const u = updateSchema.parse(req.body);
      if (u.role === "editor" && rows[0].role === "admin" && (await adminCount()) <= 1) throw new HttpError(409, "At least one admin is required");
      if (u.name) await execute("UPDATE cms_users SET name = ? WHERE id = ?", [u.name, id]);
      if (u.role) await execute("UPDATE cms_users SET role = ? WHERE id = ?", [u.role, id]);
      if (u.password) {
        await execute("UPDATE cms_users SET password_hash = ? WHERE id = ?", [await hashPassword(u.password), id]);
        // Sign the user out everywhere else after a password change.
        if (id !== me.id) await execute("DELETE FROM cms_sessions WHERE user_id = ?", [id]);
      }
      return res.status(200).json({ ok: true });
    }
    if (req.method === "DELETE") {
      if (id === me.id) throw new HttpError(409, "You cannot delete your own account");
      if (rows[0].role === "admin" && (await adminCount()) <= 1) throw new HttpError(409, "At least one admin is required");
      await execute("DELETE FROM cms_users WHERE id = ?", [id]);
      return res.status(200).json({ ok: true });
    }
    return methodNotAllowed(res, ["PUT", "DELETE"]);
  },
  { role: "admin" },
);
