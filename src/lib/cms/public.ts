import { isDbConfigured } from "./db";
import { getPublishedPost, getPublishedPostSummaries, getSitemapPosts } from "./posts";
import type { PublicPost, PublicPostSummary } from "./posts";

/**
 * Website-facing reads with graceful degradation: when DATABASE_URL is missing (e.g. a Docker build
 * without DB access) or MySQL is unreachable, these return null and pages fall back to bundled content.
 */
async function safe<T>(label: string, fn: () => Promise<T>): Promise<T | null> {
  if (!isDbConfigured()) return null;
  try {
    return await fn();
  } catch (error) {
    console.warn(`[cms] ${label} unavailable, using fallback:`, (error as Error).message);
    return null;
  }
}

export const cmsPostSummaries = () => safe<PublicPostSummary[]>("post list", getPublishedPostSummaries);
export const cmsPost = (slug: string) => safe<PublicPost | null>("post", () => getPublishedPost(slug));
export const cmsSitemapPosts = () => safe("sitemap posts", getSitemapPosts);
export type { PublicPost, PublicPostSummary };
