import Link from "next/link";
import type { GetStaticPaths, GetStaticProps } from "next";
import { ArrowLeft, ArrowRight, Calendar, User, Clock, BookOpen } from "lucide-react";
import { cmsPost, cmsPostSummaries } from "@/lib/cms/public";
import type { PublicAuthor } from "@/lib/cms/posts";
import { Seo } from "@/components/Seo";
import { absoluteUrl, breadcrumbJsonLd, canonicalUrl, ORG_ID } from "@/lib/seo";
import { blogs as fallbackBlogs, type Blog, type ContentSection } from "@/lib/blogData";

interface PostDetail {
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  metaTitle: string;
  metaDescription: string;
  category: string;
  author: string;
  authorInfo: PublicAuthor | null;
  reviewerInfo: PublicAuthor | null;
  date: string;
  readTime: string;
  coverImage?: string | null;
  coverImageAlt: string;
  accentColor: string;
  publishedAt?: string | null;
  updatedAt: string | null;
  noindex: boolean;
  /** Comma-separated focus keywords. */
  keywords: string;
  sections?: ContentSection[];
}

interface BlogPostPageProps {
  post: PostDetail;
}

const CATEGORY_COLORS: Record<string, { accent: string }> = {
  "Innovator Founder Visa": { accent: "#3B82F6" },
  "Business Planning": { accent: "#F59E0B" },
  "Visa Endorsement": { accent: "#8B5CF6" },
  "Study Abroad": { accent: "#10B981" },
  "Student Visa": { accent: "#06B6D4" },
  Scholarships: { accent: "#F43F5E" },
};

/** Bundled posts carry their keywords as a "Keywords: …" text section. */
function fallbackKeywords(sections: ContentSection[]) {
  const line = sections.find((s) => s.type === "text" && /Keywords:/i.test(s.content ?? ""));
  return (line?.content ?? "").replace(/<[^>]*>/g, "").replace(/^.*?Keywords:s*/i, "").trim();
}

function renderFallbackSection(section: ContentSection, idx: number) {
  switch (section.type) {
    case "image":
      return (
        <div key={idx} className="my-8">
          <img
            src={section.src}
            alt={section.alt ?? ""}
            className="w-full max-h-[420px] object-cover rounded-2xl shadow-xl"
          />
        </div>
      );
    case "heading":
      if (section.level === 2) {
        return (
          <h2 key={idx} className="text-2xl sm:text-3xl font-black text-foreground mt-10 mb-4">
            {section.content}
          </h2>
        );
      }
      return (
        <h3 key={idx} className="text-xl font-bold text-foreground mt-8 mb-3">
          {section.content}
        </h3>
      );
    case "text":
      return (
        <p
          key={idx}
          className="text-muted-foreground leading-relaxed mb-5"
          dangerouslySetInnerHTML={{ __html: section.content ?? "" }}
        />
      );
    case "list":
      return (
        <ul key={idx} className="list-disc pl-6 mb-5 space-y-2">
          {section.items?.map((item, i) => (
            <li key={i} className="text-muted-foreground leading-relaxed" dangerouslySetInnerHTML={{ __html: item }} />
          ))}
        </ul>
      );
    case "orderedList":
      return (
        <ol key={idx} className="list-decimal pl-6 mb-5 space-y-2">
          {section.items?.map((item, i) => (
            <li key={i} className="text-muted-foreground leading-relaxed">{item}</li>
          ))}
        </ol>
      );
    default:
      return null;
  }
}

export const getStaticPaths: GetStaticPaths = async () => {
  // Pre-render bundled posts at build time; CMS posts are generated on first request (fallback: "blocking")
  // and refreshed on publish via on-demand revalidation.
  const dbPosts = await cmsPostSummaries();
  const slugs = dbPosts && dbPosts.length > 0 ? dbPosts.map((p) => p.slug) : fallbackBlogs.map((b) => b.id);
  return { paths: slugs.map((blogId) => ({ params: { blogId } })), fallback: "blocking" };
};

export const getStaticProps: GetStaticProps<BlogPostPageProps> = async ({ params }) => {
  const slug = typeof params?.blogId === "string" ? params.blogId : "";
  if (!slug) return { notFound: true };

  const post = await cmsPost(slug);
  if (post) {
    const fb = fallbackBlogs.find((b) => b.id === slug);
    const catConfig = CATEGORY_COLORS[post.category] || { accent: "#3B82F6" };
    return {
      props: {
        post: {
          slug: post.slug,
          title: post.title,
          excerpt: post.excerpt,
          content: post.content,
          metaTitle: post.metaTitle,
          metaDescription: post.metaDescription,
          category: post.category,
          author: post.author?.name || fb?.author || "Find My Career Experts",
          authorInfo: post.author,
          reviewerInfo: post.reviewer,
          date: post.publishedAt
            ? new Date(post.publishedAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })
            : "",
          readTime: `${post.readTime} min read`,
          coverImage: post.coverImage || fb?.image || null,
          coverImageAlt: post.coverImageAlt || post.title,
          accentColor: fb?.accentColor || catConfig.accent,
          publishedAt: post.publishedAt,
          updatedAt: post.modifiedAt || post.publishedAt,
          noindex: post.noindex,
          keywords: post.keywords || fallbackKeywords(fb?.contentSections ?? []),
        },
      },
      revalidate: 300,
    };
  }

  // Fallback to the bundled blog list if the post is not in the CMS (or the DB is unavailable).
  const fb = fallbackBlogs.find((item) => item.id === slug);
  if (!fb) return { notFound: true, revalidate: 60 };
  const iso = Number.isNaN(Date.parse(fb.date)) ? null : new Date(fb.date).toISOString();

  return {
    props: {
      post: {
        slug: fb.id,
        title: fb.title,
        excerpt: fb.excerpt,
        content: "",
        metaTitle: `${fb.title} | Find My Career`,
        metaDescription: fb.excerpt,
        category: fb.category,
        author: fb.author,
        authorInfo: null,
        reviewerInfo: null,
        date: fb.date,
        readTime: fb.readTime,
        coverImage: fb.image,
        coverImageAlt: fb.title,
        accentColor: fb.accentColor,
        publishedAt: iso,
        // No genuine modification date is known for bundled posts, so none is claimed.
        updatedAt: null,
        noindex: false,
        keywords: fallbackKeywords(fb.contentSections),
        sections: fb.contentSections,
      },
    },
    revalidate: 300,
  };
};

export default function BlogPostPage({ post }: BlogPostPageProps) {
  const path = `/blog/${post.slug}`;
  const url = canonicalUrl(path);
  const person = (a: PublicAuthor | null) =>
    a
      ? {
          "@type": "Person",
          name: a.name,
          ...(a.jobTitle ? { jobTitle: a.jobTitle } : {}),
          ...(a.profileUrl ? { url: absoluteUrl(a.profileUrl) } : {}),
          ...(a.avatarUrl ? { image: absoluteUrl(a.avatarUrl) } : {}),
          worksFor: { "@id": ORG_ID },
        }
      : null;

  const articleLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "@id": `${url}#article`,
    mainEntityOfPage: url,
    url,
    headline: post.title,
    description: post.metaDescription,
    ...(post.coverImage ? { image: absoluteUrl(post.coverImage) } : {}),
    ...(post.publishedAt ? { datePublished: post.publishedAt } : {}),
    ...(post.updatedAt ? { dateModified: post.updatedAt } : {}),
    ...(post.category ? { articleSection: post.category } : {}),
    ...(post.keywords ? { keywords: post.keywords } : {}),
    author: person(post.authorInfo) ?? { "@id": ORG_ID },
    ...(post.reviewerInfo ? { reviewedBy: person(post.reviewerInfo) } : {}),
    publisher: { "@id": ORG_ID },
    inLanguage: "en",
  };

  return (
    <>
      <Seo
        title={post.metaTitle}
        description={post.metaDescription}
        path={path}
        type="article"
        image={post.coverImage}
        imageAlt={post.coverImageAlt}
        noindex={post.noindex}
        publishedTime={post.publishedAt}
        modifiedTime={post.updatedAt}
        keywords={post.keywords}
        jsonLd={{
          article: articleLd,
          breadcrumb: breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Blog", path: "/blog" },
            { name: post.title, path },
          ]),
        }}
      />

      <div className="flex flex-col min-h-screen bg-background">
        <div className="relative pt-32 pb-20 lg:pt-40 lg:pb-28">
          {/* Ambient glow */}
          <div
            className="absolute top-0 right-0 w-[600px] h-[600px] rounded-full blur-[120px] pointer-events-none opacity-15"
            style={{ background: post.accentColor }}
          />

          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
            {/* Back link */}
            <Link
              href="/blog"
              className="inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-foreground transition-colors mb-10 group"
            >
              <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
              Back to all articles
            </Link>

            {/* Header */}
            <div className="mb-8">
              <span
                className="inline-block px-3 py-1 rounded-full text-xs font-bold text-white mb-5"
                style={{ background: post.accentColor }}
              >
                {post.category}
              </span>
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black mb-6 leading-tight text-foreground">
                {post.title}
              </h1>
              <div className="flex flex-wrap items-center gap-4 sm:gap-6 text-sm text-muted-foreground font-medium border-b border-border/50 pb-6">
                <span className="flex items-center gap-1.5">
                  <User className="w-4 h-4" /> {post.author}
                </span>
                <span className="flex items-center gap-1.5">
                  <Calendar className="w-4 h-4" /> {post.publishedAt ? <time dateTime={post.publishedAt}>{post.date}</time> : post.date}
                </span>
                <span className="flex items-center gap-1.5">
                  <Clock className="w-4 h-4" /> {post.readTime}
                </span>
              </div>
              {(post.authorInfo?.jobTitle || post.reviewerInfo) && (
                <p className="mt-4 text-sm text-muted-foreground">
                  {post.authorInfo?.jobTitle && (
                    <span>
                      {post.authorInfo.name}, {post.authorInfo.jobTitle}
                      {post.authorInfo.credentials ? ` (${post.authorInfo.credentials})` : ""}.{" "}
                    </span>
                  )}
                  {post.reviewerInfo && (
                    <span>
                      Reviewed by {post.reviewerInfo.name}
                      {post.reviewerInfo.jobTitle ? `, ${post.reviewerInfo.jobTitle}` : ""}
                      {post.reviewerInfo.credentials ? ` (${post.reviewerInfo.credentials})` : ""}.
                    </span>
                  )}
                </p>
              )}
            </div>

            {/* Hero image if available */}
            {post.coverImage ? (
              <div className="relative h-64 sm:h-96 lg:h-[480px] rounded-3xl overflow-hidden shadow-2xl mb-12">
                <img
                  src={post.coverImage}
                  alt={post.coverImageAlt}
                  fetchPriority="high"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0A1628]/50 to-transparent pointer-events-none" />
              </div>
            ) : null}

            {/* Excerpt */}
            <p className="text-xl font-medium text-foreground/80 mb-10 leading-relaxed border-b border-border/50 pb-10">
              {post.excerpt}
            </p>

            {/* Content: HTML from DB or Fallback structured sections */}
            <div className="blog-content prose prose-lg dark:prose-invert max-w-none">
              {post.content ? (
                <>
                  <div dangerouslySetInnerHTML={{ __html: post.content }} />
                  {post.keywords && !/Keywords:/i.test(post.content) && (
                    <p className="text-muted-foreground leading-relaxed mb-5">
                      <em style={{ opacity: 0.6, fontSize: "0.85rem" }}>Keywords: {post.keywords}</em>
                    </p>
                  )}
                </>
              ) : (
                post.sections?.map((section, idx) => renderFallbackSection(section, idx))
              )}
            </div>

            {/* CTA footer */}
            <div
              className="mt-16 p-8 rounded-3xl flex flex-col sm:flex-row items-center justify-between gap-6"
              style={{
                background: `linear-gradient(135deg, rgba(10,22,40,0.8), ${post.accentColor}22)`,
                border: `1px solid ${post.accentColor}33`,
              }}
            >
              <div>
                <h4 className="text-lg font-bold text-foreground mb-1">
                  Ready to start your journey?
                </h4>
                <p className="text-sm text-muted-foreground">
                  Book a consultation with our immigration experts today.
                </p>
              </div>
              <Link
                href="/contact"
                className="inline-flex justify-center items-center gap-2 px-8 py-3.5 rounded-full text-white font-semibold text-sm hover:scale-105 active:scale-95 transition-transform shadow-lg shrink-0"
                style={{
                  background: `linear-gradient(135deg, #0A1628, ${post.accentColor})`,
                }}
              >
                Contact Us <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
