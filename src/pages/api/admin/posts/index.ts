import { methodNotAllowed, withAdmin } from "@/lib/cms/auth";
import { createPost, listAdminPosts } from "@/lib/cms/posts";

export const config = { api: { bodyParser: { sizeLimit: "4mb" } } };

export default withAdmin(async (req, res) => {
  if (req.method === "GET") {
    const search = typeof req.query.q === "string" ? req.query.q.slice(0, 100) : "";
    return res.status(200).json({ posts: await listAdminPosts(search) });
  }
  if (req.method === "POST") return res.status(201).json({ post: await createPost(req.body) });
  return methodNotAllowed(res, ["GET", "POST"]);
});
