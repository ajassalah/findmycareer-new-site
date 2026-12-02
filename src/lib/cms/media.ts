import { randomBytes } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import type { RowDataPacket } from "mysql2/promise";
import { imageSize } from "image-size";
import { execute, query } from "./db";
import { HttpError } from "./auth";

/**
 * Media library storage. Files are written to UPLOAD_DIR (mount a persistent volume
 * there on Coolify) and served from /uploads/* by src/pages/api/uploads/[...path].ts.
 */
export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

export function uploadRoot() {
  return path.resolve(process.env.UPLOAD_DIR || path.join(process.cwd(), "uploads"));
}

/** Detects the image type from magic bytes. SVG is deliberately not accepted (it can carry scripts). */
export function sniffImage(buf: Buffer): { mime: string; ext: string } | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { mime: "image/png", ext: "png" };
  if (buf.subarray(0, 4).toString("ascii") === "GIF8") return { mime: "image/gif", ext: "gif" };
  if (buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") return { mime: "image/webp", ext: "webp" };
  if (buf.subarray(4, 8).toString("ascii") === "ftyp" && /^avi[fs]/.test(buf.subarray(8, 12).toString("ascii"))) return { mime: "image/avif", ext: "avif" };
  return null;
}

export type MediaItem = {
  id: number;
  url: string;
  originalName: string;
  mime: string;
  size: number;
  width: number | null;
  height: number | null;
  alt: string;
  createdAt: string;
};

type Row = RowDataPacket & {
  id: number;
  url: string;
  storage_path: string;
  original_name: string;
  mime: string;
  size: number;
  width: number | null;
  height: number | null;
  alt: string | null;
  created_at: Date;
};

const toItem = (r: Row): MediaItem => ({
  id: r.id,
  url: r.url,
  originalName: r.original_name,
  mime: r.mime,
  size: r.size,
  width: r.width,
  height: r.height,
  alt: r.alt ?? "",
  createdAt: new Date(r.created_at).toISOString(),
});

export async function listMedia(): Promise<MediaItem[]> {
  const rows = await query<Row>("SELECT * FROM cms_media ORDER BY created_at DESC LIMIT 1000");
  return rows.map(toItem);
}

export async function saveUpload(buf: Buffer, originalName: string, alt: string, userId: number): Promise<MediaItem> {
  if (buf.length > MAX_UPLOAD_BYTES) throw new HttpError(413, "Image is larger than 8 MB");
  const type = sniffImage(buf);
  if (!type) throw new HttpError(415, "Only JPEG, PNG, WebP, AVIF and GIF images are allowed");

  let width: number | null = null;
  let height: number | null = null;
  try {
    const dim = imageSize(buf);
    width = dim.width ?? null;
    height = dim.height ?? null;
  } catch {
    // Dimensions are optional metadata.
  }

  const now = new Date();
  const folder = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  const base =
    path
      .parse(originalName)
      .name.toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "image";
  const fileName = `${base}-${randomBytes(4).toString("hex")}.${type.ext}`;
  const relative = `${folder}/${fileName}`;
  const absDir = path.join(uploadRoot(), folder);
  await mkdir(absDir, { recursive: true });
  await writeFile(path.join(absDir, fileName), buf, { flag: "wx" });

  const url = `/uploads/${relative}`;
  const res = await execute(
    "INSERT INTO cms_media (url, storage_path, original_name, mime, size, width, height, alt, uploaded_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [url, relative, originalName.slice(0, 255), type.mime, buf.length, width, height, alt.slice(0, 255) || null, userId],
  );
  const rows = await query<Row>("SELECT * FROM cms_media WHERE id = ?", [res.insertId]);
  return toItem(rows[0]);
}

export async function updateMediaAlt(id: number, alt: string) {
  await execute("UPDATE cms_media SET alt = ? WHERE id = ?", [alt.trim().slice(0, 255) || null, id]);
  const rows = await query<Row>("SELECT * FROM cms_media WHERE id = ?", [id]);
  if (!rows[0]) throw new HttpError(404, "Media not found");
  return toItem(rows[0]);
}

export async function deleteMedia(id: number) {
  const rows = await query<Row>("SELECT * FROM cms_media WHERE id = ?", [id]);
  const row = rows[0];
  if (!row) throw new HttpError(404, "Media not found");
  const usage = await query<RowDataPacket & { n: number }>(
    "SELECT COUNT(*) AS n FROM cms_posts WHERE cover_image = ? OR content LIKE ? OR draft LIKE ?",
    [row.url, `%${row.url}%`, `%${row.url}%`],
  );
  if (Number(usage[0].n) > 0) throw new HttpError(409, `This image is used in ${usage[0].n} post(s). Remove it from those posts first.`);
  await execute("DELETE FROM cms_media WHERE id = ?", [id]);
  const abs = path.join(uploadRoot(), row.storage_path);
  if (abs.startsWith(uploadRoot() + path.sep)) await unlink(abs).catch(() => undefined);
}
