import { HttpError, idParam, methodNotAllowed, revalidateBlog, withAdmin } from "@/lib/cms/auth";
import { discardDraft, listRevisions, publishPost, restoreRevision, unpublishPost } from "@/lib/cms/posts";

/**
 * Document actions, Sanity-style:
 *   GET                         → revision history
 *   POST { action: "publish" }  → publish the current draft
 *   POST { action: "unpublish" }
 *   POST { action: "discard" }  → drop unpublished changes on a published post
 *   POST { action: "restore", revisionId }
 */
export default withAdmin(async (req, res, user) => {
  const id = idParam(req.query.id);
  if (req.method === "GET") return res.status(200).json({ revisions: await listRevisions(id) });
  if (req.method !== "POST") return methodNotAllowed(res, ["GET", "POST"]);

  const action = req.body?.action;
  switch (action) {
    case "publish": {
      const { post, slugs } = await publishPost(id, user.id);
      await revalidateBlog(res, slugs);
      return res.status(200).json({ post });
    }
    case "unpublish": {
      const { post, slugs } = await unpublishPost(id);
      await revalidateBlog(res, slugs);
      return res.status(200).json({ post });
    }
    case "discard":
      return res.status(200).json({ post: await discardDraft(id) });
    case "restore":
      return res.status(200).json({ post: await restoreRevision(id, idParam(String(req.body?.revisionId))) });
    default:
      throw new HttpError(400, "Unknown action");
  }
});
