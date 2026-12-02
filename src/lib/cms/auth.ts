import { createHash, randomBytes } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { NextApiRequest, NextApiResponse } from "next";
import type { RowDataPacket } from "mysql2/promise";
import { ZodError } from "zod";
import { execute, query } from "./db";

/** Revalidates the blog index and the given post pages after a publish change. Failures are logged, not fatal. */
export async function revalidateBlog(res: NextApiResponse, slugs: string[]) {
  const paths = ["/blog", ...slugs.filter((s) => s && !s.startsWith("untitled-")).map((s) => `/blog/${s}`)];
  for (const p of paths) {
    try {
      await res.revalidate(p);
    } catch (error) {
      console.warn(`[cms] revalidate ${p} failed`, (error as Error).message);
    }
  }
}

export function idParam(value: string | string[] | undefined) {
  const id = Number(Array.isArray(value) ? value[0] : value);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, "Invalid id");
  return id;
}

export const SESSION_COOKIE = "fmc_studio";
const SESSION_DAYS = 7;
/** Mutating admin API calls must send this header. Browsers cannot add it cross-site without a CORS preflight, which we never allow. */
export const CSRF_HEADER = "x-fmc-studio";

export type CmsUser = { id: number; email: string; name: string; role: "admin" | "editor" };

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

function parseCookies(header: string | undefined) {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx < 0) continue;
    out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return out;
}

function cookieAttributes(maxAgeSeconds: number) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${secure}`;
}

export async function createSession(res: ServerResponse, userId: number) {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + SESSION_DAYS * 86400_000);
  await execute("INSERT INTO cms_sessions (id, user_id, expires_at) VALUES (?, ?, ?)", [sha256(token), userId, expires]);
  await execute("UPDATE cms_users SET last_login_at = UTC_TIMESTAMP() WHERE id = ?", [userId]);
  // Opportunistic cleanup of expired sessions.
  await execute("DELETE FROM cms_sessions WHERE expires_at < UTC_TIMESTAMP()");
  res.setHeader("Set-Cookie", `${SESSION_COOKIE}=${token}; ${cookieAttributes(SESSION_DAYS * 86400)}`);
}

export async function destroySession(req: IncomingMessage, res: ServerResponse) {
  const token = parseCookies(req.headers.cookie)[SESSION_COOKIE];
  if (token) await execute("DELETE FROM cms_sessions WHERE id = ?", [sha256(token)]);
  res.setHeader("Set-Cookie", `${SESSION_COOKIE}=; ${cookieAttributes(0)}`);
}

export async function getSessionUser(req: IncomingMessage): Promise<CmsUser | null> {
  const token = parseCookies(req.headers.cookie)[SESSION_COOKIE];
  if (!token || token.length > 128) return null;
  const rows = await query<RowDataPacket & CmsUser>(
    `SELECT u.id, u.email, u.name, u.role
       FROM cms_sessions s JOIN cms_users u ON u.id = s.user_id
      WHERE s.id = ? AND s.expires_at > UTC_TIMESTAMP()`,
    [sha256(token)],
  );
  return rows[0] ? { id: rows[0].id, email: rows[0].email, name: rows[0].name, role: rows[0].role } : null;
}

// ─── Login rate limiting (per IP, in-memory; good enough for a single Coolify container) ───
const attempts = new Map<string, { count: number; resetAt: number }>();
const WINDOW_MS = 15 * 60_000;
const MAX_ATTEMPTS = 10;

export function clientIp(req: IncomingMessage) {
  const fwd = req.headers["cf-connecting-ip"] || req.headers["x-forwarded-for"];
  const raw = Array.isArray(fwd) ? fwd[0] : fwd;
  return (raw?.split(",")[0].trim() || req.socket.remoteAddress || "unknown").slice(0, 64);
}

export function loginRateLimited(ip: string) {
  const now = Date.now();
  const entry = attempts.get(ip);
  if (!entry || entry.resetAt < now) return false;
  return entry.count >= MAX_ATTEMPTS;
}

export function recordFailedLogin(ip: string) {
  const now = Date.now();
  const entry = attempts.get(ip);
  if (!entry || entry.resetAt < now) attempts.set(ip, { count: 1, resetAt: now + WINDOW_MS });
  else entry.count += 1;
}

export function clearFailedLogins(ip: string) {
  attempts.delete(ip);
}

// ─── API wrapper ───
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

type AuthedHandler = (req: NextApiRequest, res: NextApiResponse, user: CmsUser) => Promise<unknown> | unknown;

/**
 * Wraps an admin API route: requires a valid session, enforces the CSRF header on
 * mutating methods, optionally requires the admin role, and converts thrown errors to JSON.
 */
export function withAdmin(handler: AuthedHandler, opts: { role?: "admin" } = {}) {
  return async (req: NextApiRequest, res: NextApiResponse) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    try {
      if (req.method !== "GET" && req.method !== "HEAD" && req.headers[CSRF_HEADER] !== "1") {
        throw new HttpError(403, "Missing studio request header");
      }
      const user = await getSessionUser(req);
      if (!user) throw new HttpError(401, "Not signed in");
      if (opts.role === "admin" && user.role !== "admin") throw new HttpError(403, "Admin role required");
      await handler(req, res, user);
    } catch (error) {
      if (error instanceof HttpError) return res.status(error.status).json({ error: error.message });
      if (error instanceof ZodError) {
        return res.status(400).json({ error: error.issues.map((i) => `${i.path.join(".") || "input"}: ${i.message}`).join("; ") });
      }
      const code = (error as { code?: string }).code;
      if (code === "ER_DUP_ENTRY") return res.status(409).json({ error: "That slug or email is already in use" });
      console.error("[cms] admin API error", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  };
}

export function methodNotAllowed(res: NextApiResponse, allowed: string[]) {
  res.setHeader("Allow", allowed.join(", "));
  return res.status(405).json({ error: "Method not allowed" });
}
