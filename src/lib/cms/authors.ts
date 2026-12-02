import type { RowDataPacket } from "mysql2/promise";
import { z } from "zod";
import { execute, query } from "./db";
import { HttpError } from "./auth";

const optionalUrl = z
  .string()
  .trim()
  .max(512)
  .refine((v) => v === "" || v.startsWith("/") || /^https:\/\//i.test(v), "Must be a site path (/...) or an https:// URL")
  .default("");

export const authorSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(191),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, "Slug is required")
    .max(191)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug may only contain lowercase letters, numbers and hyphens"),
  jobTitle: z.string().trim().max(191).default(""),
  credentials: z.string().trim().max(255).default(""),
  bio: z.string().trim().max(5000).default(""),
  avatarUrl: optionalUrl,
  profileUrl: optionalUrl,
});

export type AuthorInput = z.infer<typeof authorSchema>;
export type Author = AuthorInput & { id: number; postCount: number };

type Row = RowDataPacket & {
  id: number;
  name: string;
  slug: string;
  job_title: string | null;
  credentials: string | null;
  bio: string | null;
  avatar_url: string | null;
  profile_url: string | null;
  post_count: number;
};

const toAuthor = (r: Row): Author => ({
  id: r.id,
  name: r.name,
  slug: r.slug,
  jobTitle: r.job_title ?? "",
  credentials: r.credentials ?? "",
  bio: r.bio ?? "",
  avatarUrl: r.avatar_url ?? "",
  profileUrl: r.profile_url ?? "",
  postCount: Number(r.post_count ?? 0),
});

const cols = (a: AuthorInput) => [a.name, a.slug, a.jobTitle || null, a.credentials || null, a.bio || null, a.avatarUrl || null, a.profileUrl || null];

export async function listAuthors(): Promise<Author[]> {
  const rows = await query<Row>(
    `SELECT a.*, (SELECT COUNT(*) FROM cms_posts p WHERE p.author_id = a.id) AS post_count
       FROM cms_authors a ORDER BY a.name`,
  );
  return rows.map(toAuthor);
}

export async function getAuthor(id: number): Promise<Author> {
  const rows = await query<Row>(
    "SELECT a.*, (SELECT COUNT(*) FROM cms_posts p WHERE p.author_id = a.id) AS post_count FROM cms_authors a WHERE a.id = ?",
    [id],
  );
  if (!rows[0]) throw new HttpError(404, "Author not found");
  return toAuthor(rows[0]);
}

export async function createAuthor(input: unknown) {
  const a = authorSchema.parse(input);
  const res = await execute(
    "INSERT INTO cms_authors (name, slug, job_title, credentials, bio, avatar_url, profile_url) VALUES (?, ?, ?, ?, ?, ?, ?)",
    cols(a),
  );
  return getAuthor(res.insertId);
}

export async function updateAuthor(id: number, input: unknown) {
  const a = authorSchema.parse(input);
  await execute(
    "UPDATE cms_authors SET name = ?, slug = ?, job_title = ?, credentials = ?, bio = ?, avatar_url = ?, profile_url = ? WHERE id = ?",
    [...cols(a), id],
  );
  return getAuthor(id);
}

export async function deleteAuthor(id: number) {
  await execute("DELETE FROM cms_authors WHERE id = ?", [id]);
}
