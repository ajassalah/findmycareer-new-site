import type { NextApiRequest, NextApiResponse } from "next";
import type { RowDataPacket } from "mysql2/promise";
import { query } from "@/lib/cms/db";
import { verifyPassword } from "@/lib/cms/password";
import { clearFailedLogins, clientIp, createSession, CSRF_HEADER, loginRateLimited, recordFailedLogin } from "@/lib/cms/auth";

// A real hash so unknown emails take as long as wrong passwords (no user enumeration by timing).
const DUMMY_HASH = "scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  if (req.headers[CSRF_HEADER] !== "1") return res.status(403).json({ error: "Missing studio request header" });

  const ip = clientIp(req);
  if (loginRateLimited(ip)) return res.status(429).json({ error: "Too many attempts. Try again in 15 minutes." });

  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  if (!email || !password || password.length > 1024) return res.status(400).json({ error: "Email and password are required" });

  try {
    const rows = await query<RowDataPacket & { id: number; password_hash: string }>("SELECT id, password_hash FROM cms_users WHERE email = ?", [email]);
    const ok = await verifyPassword(password, rows[0]?.password_hash ?? DUMMY_HASH);
    if (!rows[0] || !ok) {
      recordFailedLogin(ip);
      return res.status(401).json({ error: "Incorrect email or password" });
    }
    clearFailedLogins(ip);
    await createSession(res, rows[0].id);
    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error("[cms] login failed", error);
    // Only the driver's error code is exposed (e.g. ENOTFOUND, ECONNREFUSED, ER_ACCESS_DENIED_ERROR), never the message.
    const code = (error as { code?: unknown }).code;
    const hint = !process.env.DATABASE_URL ? "DATABASE_URL is not set" : typeof code === "string" && /^[A-Z_]+$/.test(code) ? code : "";
    return res.status(503).json({ error: `The CMS database is unavailable${hint ? ` (${hint})` : ""}` });
  }
}
