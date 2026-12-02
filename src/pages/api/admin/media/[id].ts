import type { NextApiRequest } from "next";
import { idParam, methodNotAllowed, withAdmin } from "@/lib/cms/auth";
import { deleteMedia, updateMediaAlt } from "@/lib/cms/media";

// The collection route disables body parsing for uploads; this route keeps the JSON parser.
async function json(req: NextApiRequest) {
  return (req.body ?? {}) as { alt?: unknown };
}

export default withAdmin(async (req, res) => {
  const id = idParam(req.query.id);
  if (req.method === "PUT") {
    const body = await json(req);
    return res.status(200).json({ media: await updateMediaAlt(id, typeof body.alt === "string" ? body.alt : "") });
  }
  if (req.method === "DELETE") {
    await deleteMedia(id);
    return res.status(200).json({ ok: true });
  }
  return methodNotAllowed(res, ["PUT", "DELETE"]);
});
