import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import type { NextApiRequest, NextApiResponse } from "next";
import { uploadRoot } from "@/lib/cms/media";

/** Serves CMS media uploaded at runtime (public/ is only read at build time). Reached via the /uploads/* rewrite. */
const TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
};

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "GET" && req.method !== "HEAD") return res.status(405).end();
  const parts = Array.isArray(req.query.path) ? req.query.path : [String(req.query.path || "")];
  if (parts.some((p) => !p || p === "." || p === ".." || p.includes("\\") || p.includes("\0"))) return res.status(404).end();

  const root = uploadRoot();
  const file = path.resolve(root, ...parts);
  const type = TYPES[path.extname(file).toLowerCase()];
  if (!type || !file.startsWith(root + path.sep)) return res.status(404).end();

  try {
    const info = await stat(file);
    if (!info.isFile()) return res.status(404).end();
    res.setHeader("Content-Type", type);
    res.setHeader("Content-Length", info.size);
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (req.method === "HEAD") return res.status(200).end();
    createReadStream(file).pipe(res);
  } catch {
    return res.status(404).end();
  }
}

export const config = { api: { responseLimit: false } };
