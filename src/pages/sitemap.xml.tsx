import type { GetServerSideProps } from "next";
import { blogs as fallbackBlogs } from "@/lib/blogData";
import { cmsSitemapPosts } from "@/lib/cms/public";
import { canonicalUrl } from "@/lib/seo";

/**
 * Dynamic XML sitemap: canonical, indexable public routes plus published, indexable CMS posts.
 * `lastmod` is only emitted when a genuine modification date is known (CMS publish dates);
 * static pages omit it rather than claiming "now" on every request.
 * Excluded: /admin, /api, /apply-now (form), /privacy-policy (legal), error pages, drafts and noindex posts.
 */
const STATIC_ROUTES = [
  "/",
  "/about",
  "/why-choose-us",
  "/mission-vision",
  "/success-stories",
  "/services",
  "/university-applications",
  "/visa-assistance",
  "/visa-assistance/student-visa",
  "/visa-assistance/work-permit",
  "/visa-assistance/visit-visa",
  "/visa-assistance/migration-visa",
  "/visa-assistance/innovator-founder-visa",
  "/ielts-preparation",
  "/scholarship-guidance",
  "/pre-departure-briefing",
  "/post-arrival-support",
  "/destinations",
  "/study-in-uk",
  "/study-in-australia",
  "/study-in-canada",
  "/study-in-germany",
  "/study-in-new-zealand",
  "/study-in-france",
  "/study-in-ireland",
  "/study-in-usa",
  "/universities",
  "/innovator-founder-visa",
  "/faq",
  "/contact",
  "/blog",
];

const xmlEscape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function urlEntry(path: string, lastmod?: string | null) {
  return `  <url>\n    <loc>${xmlEscape(canonicalUrl(path))}</loc>${lastmod ? `\n    <lastmod>${lastmod}</lastmod>` : ""}\n  </url>`;
}

export const getServerSideProps: GetServerSideProps = async ({ res }) => {
  const cmsPosts = await cmsSitemapPosts();
  const posts =
    cmsPosts && cmsPosts.length > 0
      ? cmsPosts
      : fallbackBlogs.map((b) => ({ slug: b.id, lastmod: null as string | null }));

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[...STATIC_ROUTES.map((p) => urlEntry(p)), ...posts.map((p) => urlEntry(`/blog/${p.slug}`, p.lastmod))].join("\n")}
</urlset>
`;

  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=600");
  res.write(xml);
  res.end();
  return { props: {} };
};

export default function Sitemap() {
  return null;
}
