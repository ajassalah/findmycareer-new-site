import { withAdmin } from "@/lib/cms/auth";

export default withAdmin(async (_req, res, user) => res.status(200).json({ user }));
