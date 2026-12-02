import type { RowDataPacket } from "mysql2/promise";
import { z } from "zod";
import { clean, readTimeMinutes } from "@/lib/sanitize";
import { execute, query, transaction } from "./db";
import { HttpError } from "./auth";

// ─── Field schema (shared by the studio editor and the API) ───

const imageUrl = z
  .string()
  .trim()
  .max(512)
  .refine((v) => v === "" || v.startsWith("/") || /^https:\/\//i.test(v), "Image must be a site path (/...) or an https:// URL");

export const postFieldsSchema = z.object({
  title: z.string().trim().max(255).default(""),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .max(191)
    .refine((v) => v === "" || /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v), "Slug may only contain lowercase letters, numbers and hyphens")
    .default(""),
  excerpt: z.string().trim().max(1000).default(""),
  content: z.string().max(2_000_000).default(""),
  category: z.string().trim().max(100).default(""),
  coverImage: imageUrl.default(""),
  coverImageAlt: z.string().trim().max(255).default(""),
  metaTitle: z.string().trim().max(255).default(""),
  metaDescription: z.string().trim().max(320).default(""),
  primaryKeyword: z.string().trim().max(191).default(""),
  /** Comma-separated focus keywords (meta keywords, schema keywords and the "Keywords:" line on the post). */
  keywords: z.string().trim().max(500).default(""),
  authorId: z.number().int().positive().nullable().default(null),
  reviewerId: z.number().int().positive().nullable().default(null),
  noindex: z.boolean().default(false),
  /** ISO date; when empty, set automatically on first publish. */
  publishedAt: z
    .string()
    .trim()
    .refine((v) => v === "" || !Number.isNaN(Date.parse(v)), "Invalid date")
    .nullable()
    .default(null),
});

export type PostFields = z.infer<typeof postFieldsSchema>;

export type PostStatus = "draft" | "published";

export type AdminPost = {
  id: number;
  status: PostStatus;
  hasDraft: boolean;
  /** What the editor shows: the draft if one exists, otherwise the stored fields. */
  fields: PostFields;
  createdAt: string;
  draftUpdatedAt: string | null;
  modifiedAt: string | null;
  publishedAt: string | null;
};

type PostRow = RowDataPacket & {
  id: number;
  slug: string;
  title: string;
  excerpt: string | null;
  content: string | null;
  category: string | null;
  cover_image: string | null;
  cover_image_alt: string | null;
  meta_title: string | null;
  meta_description: string | null;
  primary_keyword: string | null;
  keywords: string | null;
  author_id: number | null;
  reviewer_id: number | null;
  read_time: number;
  noindex: number;
  status: PostStatus;
  draft: string | null;
  published_at: Date | null;
  modified_at: Date | null;
  created_at: Date;
  draft_updated_at: Date | null;
};

const iso = (d: Date | null | undefined) => (d ? new Date(d).toISOString() : null);

function rowToFields(row: PostRow): PostFields {
  return {
    title: row.title ?? "",
    slug: row.slug ?? "",
    excerpt: row.excerpt ?? "",
    content: row.content ?? "",
    category: row.category ?? "",
    coverImage: row.cover_image ?? "",
    coverImageAlt: row.cover_image_alt ?? "",
    metaTitle: row.meta_title ?? "",
    metaDescription: row.meta_description ?? "",
    primaryKeyword: row.primary_keyword ?? "",
    keywords: row.keywords ?? "",
    authorId: row.author_id,
    reviewerId: row.reviewer_id,
    noindex: Boolean(row.noindex),
    publishedAt: iso(row.published_at),
  };
}

function parseDraft(row: PostRow): PostFields | null {
  if (!row.draft) return null;
  try {
    return postFieldsSchema.parse(JSON.parse(row.draft));
  } catch {
    return null;
  }
}

function toAdmin(row: PostRow): AdminPost {
  const draft = parseDraft(row);
  return {
    id: row.id,
    status: row.status,
    hasDraft: Boolean(draft),
    fields: draft ?? rowToFields(row),
    createdAt: iso(row.created_at)!,
    draftUpdatedAt: iso(row.draft_updated_at),
    modifiedAt: iso(row.modified_at),
    publishedAt: iso(row.published_at),
  };
}

/** Stored slugs must be unique even for empty drafts, so give untitled drafts a placeholder slug. */
const placeholderSlug = () => `untitled-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** "a, b ,, a" → "a, b" */
export function normalizeKeywords(value: string) {
  const seen = new Set<string>();
  return value
    .split(",")
    .map((k) => k.trim())
    .filter((k) => k && !seen.has(k.toLowerCase()) && seen.add(k.toLowerCase()))
    .join(", ");
}

function columnsFromFields(f: PostFields) {
  const content = clean(f.content);
  return {
    slug: f.slug || placeholderSlug(),
    title: f.title,
    excerpt: f.excerpt || null,
    content,
    category: f.category || null,
    cover_image: f.coverImage || null,
    cover_image_alt: f.coverImageAlt || null,
    meta_title: f.metaTitle || null,
    meta_description: f.metaDescription || null,
    primary_keyword: f.primaryKeyword || null,
    keywords: normalizeKeywords(f.keywords) || null,
    author_id: f.authorId,
    reviewer_id: f.reviewerId,
    read_time: readTimeMinutes(content),
    noindex: f.noindex ? 1 : 0,
  };
}

function updateSql(cols: Record<string, unknown>) {
  const keys = Object.keys(cols);
  return { set: keys.map((k) => `${k} = ?`).join(", "), values: keys.map((k) => cols[k]) };
}

// ─── Admin operations ───

export async function listAdminPosts(search = ""): Promise<AdminPost[]> {
  const like = `%${search.replace(/[%_]/g, "\\$&")}%`;
  const rows = await query<PostRow>(
    `SELECT * FROM cms_posts ${search ? "WHERE title LIKE ? OR slug LIKE ? OR draft LIKE ?" : ""}
      ORDER BY COALESCE(draft_updated_at, modified_at, created_at) DESC LIMIT 500`,
    search ? [like, like, like] : [],
  );
  return rows.map(toAdmin);
}

async function getRow(id: number) {
  const rows = await query<PostRow>("SELECT * FROM cms_posts WHERE id = ?", [id]);
  if (!rows[0]) throw new HttpError(404, "Post not found");
  return rows[0];
}

export async function getAdminPost(id: number) {
  return toAdmin(await getRow(id));
}

export async function createPost(input: unknown): Promise<AdminPost> {
  const fields = postFieldsSchema.parse(input ?? {});
  const cols = columnsFromFields(fields);
  const keys = Object.keys(cols);
  const result = await execute(
    `INSERT INTO cms_posts (${keys.join(", ")}, status, draft_updated_at) VALUES (${keys.map(() => "?").join(", ")}, 'draft', UTC_TIMESTAMP())`,
    Object.values(cols),
  );
  return getAdminPost(result.insertId);
}

/** Saves editor changes. Unpublished posts are edited in place; published posts get a draft overlay. */
export async function savePost(id: number, input: unknown): Promise<AdminPost> {
  const fields = postFieldsSchema.parse(input);
  const row = await getRow(id);
  if (row.status === "published") {
    await execute("UPDATE cms_posts SET draft = ?, draft_updated_at = UTC_TIMESTAMP() WHERE id = ?", [JSON.stringify(fields), id]);
  } else {
    const { set, values } = updateSql({ ...columnsFromFields(fields), draft: null });
    await execute(`UPDATE cms_posts SET ${set}, draft_updated_at = UTC_TIMESTAMP() WHERE id = ?`, [...values, id]);
  }
  return getAdminPost(id);
}

export function publishProblems(f: PostFields): string[] {
  const problems: string[] = [];
  if (!f.title) problems.push("Title is required");
  if (!f.slug || f.slug.startsWith("untitled-")) problems.push("Set a descriptive slug");
  if (!f.excerpt) problems.push("Excerpt is required");
  if (!f.content || f.content.replace(/<[^>]*>/g, "").trim().length < 50) problems.push("Content is too short");
  if (f.coverImage && !f.coverImageAlt) problems.push("Cover image needs alt text");
  return problems;
}

/** Publishes the current draft (or the stored fields). Returns the slugs whose pages must be revalidated. */
export async function publishPost(id: number, userId: number | null): Promise<{ post: AdminPost; slugs: string[] }> {
  return transaction(async (conn) => {
    const [rows] = await conn.query<PostRow[]>("SELECT * FROM cms_posts WHERE id = ? FOR UPDATE", [id]);
    const row = rows[0];
    if (!row) throw new HttpError(404, "Post not found");
    const fields = parseDraft(row) ?? rowToFields(row);
    const problems = publishProblems(fields);
    if (problems.length) throw new HttpError(422, problems.join(". "));

    const publishedAt = fields.publishedAt ? new Date(fields.publishedAt) : row.published_at ?? new Date();
    const { set, values } = updateSql({ ...columnsFromFields(fields), status: "published", draft: null, published_at: publishedAt });
    await conn.query(`UPDATE cms_posts SET ${set}, modified_at = UTC_TIMESTAMP() WHERE id = ?`, [...values, id]);
    await conn.query("INSERT INTO cms_post_revisions (post_id, snapshot, action, created_by) VALUES (?, ?, 'publish', ?)", [
      id,
      JSON.stringify({ ...fields, publishedAt: publishedAt.toISOString() }),
      userId,
    ]);
    const [after] = await conn.query<PostRow[]>("SELECT * FROM cms_posts WHERE id = ?", [id]);
    return { post: toAdmin(after[0]), slugs: [...new Set([row.slug, fields.slug])] };
  });
}

export async function unpublishPost(id: number): Promise<{ post: AdminPost; slugs: string[] }> {
  const row = await getRow(id);
  const draft = parseDraft(row);
  const cols = draft ? columnsFromFields(draft) : {};
  const { set, values } = updateSql({ ...cols, status: "draft", draft: null });
  await execute(`UPDATE cms_posts SET ${set} WHERE id = ?`, [...values, id]);
  return { post: await getAdminPost(id), slugs: [row.slug] };
}

export async function discardDraft(id: number) {
  await execute("UPDATE cms_posts SET draft = NULL WHERE id = ? AND status = 'published'", [id]);
  return getAdminPost(id);
}

export async function deletePost(id: number) {
  const row = await getRow(id);
  await execute("DELETE FROM cms_posts WHERE id = ?", [id]);
  return { slugs: [row.slug], wasPublished: row.status === "published" };
}

export async function listRevisions(postId: number) {
  const rows = await query<RowDataPacket & { id: number; action: string; created_at: Date; user_name: string | null }>(
    `SELECT r.id, r.action, r.created_at, u.name AS user_name
       FROM cms_post_revisions r LEFT JOIN cms_users u ON u.id = r.created_by
      WHERE r.post_id = ? ORDER BY r.created_at DESC LIMIT 50`,
    [postId],
  );
  return rows.map((r) => ({ id: r.id, action: r.action, createdAt: iso(r.created_at), userName: r.user_name }));
}

/** Loads a revision into the editor (as a draft for published posts). Nothing goes live until Publish. */
export async function restoreRevision(postId: number, revisionId: number) {
  const rows = await query<RowDataPacket & { snapshot: string }>("SELECT snapshot FROM cms_post_revisions WHERE id = ? AND post_id = ?", [
    revisionId,
    postId,
  ]);
  if (!rows[0]) throw new HttpError(404, "Revision not found");
  return savePost(postId, postFieldsSchema.parse(JSON.parse(rows[0].snapshot)));
}

// ─── Public (website) queries ───

export type PublicAuthor = { name: string; slug: string; jobTitle: string | null; credentials: string | null; bio: string | null; avatarUrl: string | null; profileUrl: string | null };

export type PublicPostSummary = {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  coverImage: string | null;
  coverImageAlt: string | null;
  readTime: number;
  publishedAt: string | null;
  modifiedAt: string | null;
};

export type PublicPost = PublicPostSummary & {
  content: string;
  metaTitle: string;
  metaDescription: string;
  keywords: string;
  noindex: boolean;
  author: PublicAuthor | null;
  reviewer: PublicAuthor | null;
};

function toSummary(r: PostRow): PublicPostSummary {
  return {
    slug: r.slug,
    title: r.title,
    excerpt: r.excerpt ?? "",
    category: r.category ?? "",
    coverImage: r.cover_image,
    coverImageAlt: r.cover_image_alt,
    readTime: r.read_time,
    publishedAt: iso(r.published_at),
    modifiedAt: iso(r.modified_at),
  };
}

export async function getPublishedPostSummaries(): Promise<PublicPostSummary[]> {
  const rows = await query<PostRow>(
    "SELECT * FROM cms_posts WHERE status = 'published' AND published_at <= UTC_TIMESTAMP() ORDER BY published_at DESC",
  );
  return rows.map(toSummary);
}

type AuthorRow = RowDataPacket & { name: string; slug: string; job_title: string | null; credentials: string | null; bio: string | null; avatar_url: string | null; profile_url: string | null };
const toAuthor = (a?: AuthorRow): PublicAuthor | null =>
  a ? { name: a.name, slug: a.slug, jobTitle: a.job_title, credentials: a.credentials, bio: a.bio, avatarUrl: a.avatar_url, profileUrl: a.profile_url } : null;

export async function getPublishedPost(slug: string): Promise<PublicPost | null> {
  const rows = await query<PostRow>(
    "SELECT * FROM cms_posts WHERE slug = ? AND status = 'published' AND published_at <= UTC_TIMESTAMP()",
    [slug],
  );
  const r = rows[0];
  if (!r) return null;
  const ids = [r.author_id, r.reviewer_id].filter((v): v is number => Boolean(v));
  const authors = ids.length ? await query<AuthorRow & { id: number }>(`SELECT * FROM cms_authors WHERE id IN (${ids.map(() => "?").join(",")})`, ids) : [];
  return {
    ...toSummary(r),
    content: r.content ?? "",
    metaTitle: r.meta_title || r.title,
    metaDescription: r.meta_description || r.excerpt || "",
    keywords: r.keywords || r.primary_keyword || "",
    noindex: Boolean(r.noindex),
    author: toAuthor(authors.find((a) => a.id === r.author_id)),
    reviewer: toAuthor(authors.find((a) => a.id === r.reviewer_id)),
  };
}

/** Indexable published posts for the XML sitemap. */
export async function getSitemapPosts(): Promise<{ slug: string; lastmod: string | null }[]> {
  const rows = await query<PostRow>(
    "SELECT slug, modified_at, published_at FROM cms_posts WHERE status = 'published' AND noindex = 0 AND published_at <= UTC_TIMESTAMP()",
  );
  return rows.map((r) => ({ slug: r.slug, lastmod: iso(r.modified_at ?? r.published_at) }));
}
