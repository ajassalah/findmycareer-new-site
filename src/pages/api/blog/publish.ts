import type { NextApiRequest, NextApiResponse } from "next";
import type { RowDataPacket } from "mysql2/promise";
import { HttpError, revalidateBlog } from "@/lib/cms/auth";
import { validApiKey } from "@/lib/cms/apiKey";
import { query } from "@/lib/cms/db";
import { publishPost } from "@/lib/cms/posts";

/** Automation endpoint (x-api-key: BLOG_API_KEY). Body: { slug } — publishes that post. */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  if (!validApiKey(req)) return res.status(401).json({ error: "Unauthorized" });

  const slug = typeof req.body?.slug === "string" ? req.body.slug.toLowerCase() : "";
  if (!slug) return res.status(400).json({ error: "Missing slug" });

  try {
    const rows = await query<RowDataPacket & { id: number }>("SELECT id FROM cms_posts WHERE slug = ?", [slug]);
    if (!rows[0]) return res.status(404).json({ error: "Post not found" });
    const { post, slugs } = await publishPost(rows[0].id, null);
    await revalidateBlog(res, slugs);
    return res.status(200).json({ ok: true, slug: post.fields.slug });
  } catch (error) {
    if (error instanceof HttpError) return res.status(error.status).json({ error: error.message });
    console.error("[cms] blog publish failed", error);
    return res.status(500).json({ error: "Internal server error" });
  }
}
