import Head from "next/head";
import { absoluteUrl, canonicalUrl, DEFAULT_OG_IMAGE, jsonLdString, SITE_NAME } from "@/lib/seo";

export type SeoProps = {
  title: string;
  description: string;
  /** Path used for the canonical URL and og:url. Omit together with noindex for error pages. */
  path?: string;
  image?: string | null;
  imageAlt?: string | null;
  type?: "website" | "article";
  noindex?: boolean;
  publishedTime?: string | null;
  modifiedTime?: string | null;
  /** Comma-separated keywords for <meta name="keywords">. */
  keywords?: string | null;
  /** JSON-LD objects keyed by id so a page can replace a default (e.g. "breadcrumb"). */
  jsonLd?: Record<string, unknown>;
};

/**
 * All SEO tags carry a `key`, so a page-level <Seo> replaces the defaults rendered in _app
 * instead of duplicating them (Next.js only de-duplicates `name` metas on its own).
 */
export function Seo({ title, description, path, image, imageAlt, type = "website", noindex, publishedTime, modifiedTime, keywords, jsonLd }: SeoProps) {
  const url = path ? canonicalUrl(path) : undefined;
  const img = absoluteUrl(image) ?? DEFAULT_OG_IMAGE;
  return (
    <Head>
      <title key="title">{title}</title>
      <meta key="description" name="description" content={description} />
      {keywords && <meta key="keywords" name="keywords" content={keywords} />}
      <meta key="robots" name="robots" content={noindex ? "noindex, follow" : "index, follow, max-image-preview:large"} />
      {url && !noindex && <link key="canonical" rel="canonical" href={url} />}
      <meta key="og:site_name" property="og:site_name" content={SITE_NAME} />
      <meta key="og:locale" property="og:locale" content="en_GB" />
      <meta key="og:type" property="og:type" content={type} />
      <meta key="og:title" property="og:title" content={title} />
      <meta key="og:description" property="og:description" content={description} />
      {url && <meta key="og:url" property="og:url" content={url} />}
      <meta key="og:image" property="og:image" content={img} />
      {imageAlt && <meta key="og:image:alt" property="og:image:alt" content={imageAlt} />}
      {publishedTime && <meta key="article:published_time" property="article:published_time" content={publishedTime} />}
      {modifiedTime && <meta key="article:modified_time" property="article:modified_time" content={modifiedTime} />}
      <meta key="twitter:card" name="twitter:card" content="summary_large_image" />
      <meta key="twitter:title" name="twitter:title" content={title} />
      <meta key="twitter:description" name="twitter:description" content={description} />
      <meta key="twitter:image" name="twitter:image" content={img} />
      {jsonLd &&
        Object.entries(jsonLd).map(([id, data]) =>
          data ? <script key={`ld-${id}`} type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(data) }} /> : null,
        )}
    </Head>
  );
}
