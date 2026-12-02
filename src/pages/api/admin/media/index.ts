import type { NextApiRequest } from "next";
import { HttpError, methodNotAllowed, withAdmin } from "@/lib/cms/auth";
import { listMedia, MAX_UPLOAD_BYTES, saveUpload } from "@/lib/cms/media";

// Uploads are sent as the raw request body (Content-Type: image/*), so Next's JSON parser is disabled.
export const config = { api: { bodyParser: false } };

async function readBody(req: NextApiRequest): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > MAX_UPLOAD_BYTES) throw new HttpError(413, "Image is larger than 8 MB");
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks);
}

export default withAdmin(async (req, res, user) => {
  if (req.method === "GET") return res.status(200).json({ media: await listMedia() });
  if (req.method === "POST") {
    const declared = Number(req.headers["content-length"] || 0);
    if (declared > MAX_UPLOAD_BYTES) throw new HttpError(413, "Image is larger than 8 MB");
    const name = decodeURIComponent(String(req.headers["x-file-name"] || "image")).slice(0, 255);
    const alt = decodeURIComponent(String(req.headers["x-alt-text"] || ""));
    const item = await saveUpload(await readBody(req), name, alt, user.id);
    return res.status(201).json({ media: item });
  }
  return methodNotAllowed(res, ["GET", "POST"]);
});
