import { idParam, methodNotAllowed, withAdmin } from "@/lib/cms/auth";
import { deleteAuthor, getAuthor, updateAuthor } from "@/lib/cms/authors";

export default withAdmin(async (req, res) => {
  const id = idParam(req.query.id);
  if (req.method === "GET") return res.status(200).json({ author: await getAuthor(id) });
  if (req.method === "PUT") return res.status(200).json({ author: await updateAuthor(id, req.body) });
  if (req.method === "DELETE") {
    await deleteAuthor(id);
    return res.status(200).json({ ok: true });
  }
  return methodNotAllowed(res, ["GET", "PUT", "DELETE"]);
});
