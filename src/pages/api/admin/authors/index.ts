import { methodNotAllowed, withAdmin } from "@/lib/cms/auth";
import { createAuthor, listAuthors } from "@/lib/cms/authors";

export default withAdmin(async (req, res) => {
  if (req.method === "GET") return res.status(200).json({ authors: await listAuthors() });
  if (req.method === "POST") return res.status(201).json({ author: await createAuthor(req.body) });
  return methodNotAllowed(res, ["GET", "POST"]);
});
