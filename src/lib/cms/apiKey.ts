import { createHash, timingSafeEqual } from "node:crypto";
import type { NextApiRequest } from "next";

/** Constant-time check of the x-api-key header against BLOG_API_KEY (used by automation, not the studio). */
export function validApiKey(req: NextApiRequest) {
  const expected = process.env.BLOG_API_KEY;
  const given = req.headers["x-api-key"];
  if (!expected || expected.length < 24 || typeof given !== "string") return false;
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}
