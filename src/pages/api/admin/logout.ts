import { destroySession, withAdmin } from "@/lib/cms/auth";

export default withAdmin(async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  await destroySession(req, res);
  return res.status(200).json({ ok: true });
});
