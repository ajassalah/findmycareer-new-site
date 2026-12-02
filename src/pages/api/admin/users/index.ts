import type { RowDataPacket } from "mysql2/promise";
import { z } from "zod";
import { methodNotAllowed, withAdmin } from "@/lib/cms/auth";
import { execute, query } from "@/lib/cms/db";
import { hashPassword } from "@/lib/cms/password";

const userInputSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(191),
  name: z.string().trim().min(1).max(191),
  role: z.enum(["admin", "editor"]).default("editor"),
  password: z.string().min(12, "Password must be at least 12 characters").max(1024),
});

export default withAdmin(
  async (req, res) => {
    if (req.method === "GET") {
      const users = await query<RowDataPacket>("SELECT id, email, name, role, last_login_at AS lastLoginAt, created_at AS createdAt FROM cms_users ORDER BY name");
      return res.status(200).json({ users });
    }
    if (req.method === "POST") {
      const u = userInputSchema.parse(req.body);
      const result = await execute("INSERT INTO cms_users (email, name, role, password_hash) VALUES (?, ?, ?, ?)", [
        u.email,
        u.name,
        u.role,
        await hashPassword(u.password),
      ]);
      return res.status(201).json({ id: result.insertId });
    }
    return methodNotAllowed(res, ["GET", "POST"]);
  },
  { role: "admin" },
);
