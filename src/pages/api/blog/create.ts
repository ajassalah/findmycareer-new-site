import type { NextApiRequest, NextApiResponse } from "next";
import type { RowDataPacket } from "mysql2/promise";
import { ZodError } from "zod";
import { HttpError, revalidateBlog } from "@/lib/cms/auth";
import { validApiKey } from "@/lib/cms/apiKey";
import { query } from "@/lib/cms/db";
import { createPost, publishPost } from "@/lib/cms/posts";

/**
 * Automation endpoint (x-api-key: BLOG_API_KEY). Creates a post; never overwrites an existing slug.
 * Body: { title, slug, excerpt, content, metaTitle, metaDescription, category, coverImage?, coverImageAlt?, status? }
 */
export const config = { api: { bodyParser: { sizeLimit: "4mb" } } };

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  if (!validApiKey(req)) return res.status(401).json({ error: "Unauthorized" });

  const b = req.body ?? {};
  for (const f of ["title", "slug", "excerpt", "content", "metaTitle", "metaDescription", "category"]) {
    if (!b[f] || typeof b[f] !== "string") return res.status(400).json({ error: `Missing ${f}` });
  }

  try {
    const existing = await query<RowDataPacket & { id: number; slug: string; status: string }>("SELECT id, slug, status FROM cms_posts WHERE slug = ?", [
      String(b.slug).toLowerCase(),
    ]);
    if (existing[0]) return res.status(200).json({ ok: true, id: existing[0].id, slug: existing[0].slug, status: existing[0].status, existed: true });

    const post = await createPost({
      title: b.title,
      slug: b.slug,
      excerpt: b.excerpt,
      content: b.content,
      metaTitle: b.metaTitle,
      metaDescription: b.metaDescription,
      category: b.category,
      coverImage: typeof b.coverImage === "string" ? b.coverImage : "",
      coverImageAlt: typeof b.coverImageAlt === "string" ? b.coverImageAlt : "",
    });

    if (b.status === "published") {
      const { post: published, slugs } = await publishPost(post.id, null);
      await revalidateBlog(res, slugs);
      return res.status(200).json({ ok: true, id: published.id, slug: published.fields.slug, status: published.status });
    }
    return res.status(200).json({ ok: true, id: post.id, slug: post.fields.slug, status: post.status });
  } catch (error) {
    if (error instanceof HttpError) return res.status(error.status).json({ error: error.message });
    if (error instanceof ZodError) return res.status(400).json({ error: error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") });
    console.error("[cms] blog create failed", error);
    return res.status(500).json({ error: "Internal server error" });
  }
}
