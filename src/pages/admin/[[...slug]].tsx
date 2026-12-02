import type { GetServerSideProps } from "next";
import { getSessionUser } from "@/lib/cms/auth";
import type { CmsUser } from "@/lib/cms/auth";
import { Studio } from "@/components/admin/Studio";

/** Find My Career Studio — the content management system, served at /admin. */
export const getServerSideProps: GetServerSideProps<{ user: CmsUser }> = async ({ req, res, resolvedUrl }) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  let user: CmsUser | null = null;
  try {
    user = await getSessionUser(req);
  } catch (error) {
    console.error("[cms] session lookup failed", error);
  }
  if (!user) {
    return { redirect: { destination: `/admin/login?next=${encodeURIComponent(resolvedUrl)}`, permanent: false } };
  }
  return { props: { user } };
};

export default function AdminPage({ user }: { user: CmsUser }) {
  return <Studio user={user} />;
}
