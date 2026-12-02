import { idParam, methodNotAllowed, revalidateBlog, withAdmin } from "@/lib/cms/auth";
import { deletePost, getAdminPost, savePost } from "@/lib/cms/posts";

export const config = { api: { bodyParser: { sizeLimit: "4mb" } } };

export default withAdmin(async (req, res) => {
  const id = idParam(req.query.id);
  if (req.method === "GET") return res.status(200).json({ post: await getAdminPost(id) });
  if (req.method === "PUT") return res.status(200).json({ post: await savePost(id, req.body) });
  if (req.method === "DELETE") {
    const { slugs, wasPublished } = await deletePost(id);
    if (wasPublished) await revalidateBlog(res, slugs);
    return res.status(200).json({ ok: true });
  }
  return methodNotAllowed(res, ["GET", "PUT", "DELETE"]);
});
