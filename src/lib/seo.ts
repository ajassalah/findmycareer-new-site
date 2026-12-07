import { SITE } from "@/lib/data";

/** Canonical production origin. Used for canonical URLs, sitemap, Open Graph and JSON-LD. Never derived from request headers. */
export const SITE_URL = "https://findmycareer.org.uk";
export const SITE_NAME = "Find My Career";
export const DEFAULT_OG_IMAGE = `${SITE_URL}/fmc-logo.png`;
export const DEFAULT_OG_IMAGE_ALT = "Find My Career logo";
export const DEFAULT_OG_IMAGE_WIDTH = 4681;
export const DEFAULT_OG_IMAGE_HEIGHT = 2445;

/** Site-wide target keywords (Sri Lanka + international). Blog posts replace these with their own. */
export const SITE_KEYWORDS = [
  "study abroad consultants Sri Lanka",
  "education consultants Sri Lanka",
  "international education",
  "study abroad Sri Lanka",
  "study abroad agencies Sri Lanka",
  "overseas education consultants",
  "university application support Sri Lanka",
  "student visa services Sri Lanka",
  "apply now study abroad",
  "book free consultation",
  "contact education consultant",
].join(", ");
export const ORG_ID = `${SITE_URL}/#organization`;
export const WEBSITE_ID = `${SITE_URL}/#website`;

export type PageSeo = {
  title: string;
  description: string;
  /** Short label used in BreadcrumbList. */
  label: string;
  noindex?: boolean;
};

const defaultDescription =
  "Find My Career helps Sri Lankan students plan international education with university application support, student visa guidance, scholarship assistance and IELTS preparation.";

/**
 * Per-route metadata (keyword mapping from the SEO audit). Keep titles unique and under ~60 characters,
 * descriptions under ~160. Year-specific titles are deliberately avoided until content is reviewed for that year.
 */
const PAGE_SEO: Record<string, PageSeo> = {
  "/": {
    title: "Study Abroad Consultants in Sri Lanka | Find My Career",
    description:
      "Plan your international education with Find My Career. Get university admission, student visa, IELTS and scholarship guidance. Book a free consultation.",
    label: "Home",
  },
  "/about": {
    title: "About Find My Career | Study Abroad Consultancy",
    description: "Learn about Find My Career, an international education consultancy with offices in Colombo and Leicester helping students study abroad.",
    label: "About Us",
  },
  "/why-choose-us": {
    title: "Why Choose Find My Career | Study Abroad Guidance",
    description: "See how Find My Career supports students from first consultation to university offer, student visa and arrival overseas.",
    label: "Why Choose Us",
  },
  "/mission-vision": {
    title: "Our Mission & Vision | Find My Career",
    description: "The mission and values behind Find My Career's study abroad guidance for students in Sri Lanka and the UK.",
    label: "Mission & Vision",
  },
  "/success-stories": {
    title: "Student Success Stories | Find My Career",
    description: "Hear from students who planned their study abroad journey with Find My Career's university and visa guidance.",
    label: "Success Stories",
  },
  "/services": {
    title: "Study Abroad Consultancy Services | Find My Career",
    description: "University applications, student visa assistance, IELTS preparation, scholarship guidance, pre-departure briefings and post-arrival support.",
    label: "Services",
  },
  "/university-applications": {
    title: "Overseas University Application Assistance | Find My Career",
    description: "Get help shortlisting courses, preparing your statement of purpose and submitting overseas university applications on time.",
    label: "University Applications",
  },
  "/visa-assistance": {
    title: "Student Visa Consultants in Sri Lanka | Find My Career",
    description: "Student visa guidance from Sri Lanka: document checklists, financial evidence, application preparation and interview practice.",
    label: "Visa Assistance",
  },
  "/ielts-preparation": {
    title: "IELTS Preparation and Guidance in Sri Lanka | Find My Career",
    description: "IELTS preparation and English test guidance for students planning to study abroad, with advice on university score requirements.",
    label: "IELTS Preparation",
  },
  "/scholarship-guidance": {
    title: "Study Abroad Scholarships for Sri Lankan Students",
    description: "Find and apply for study abroad scholarships and bursaries with guidance on eligibility, deadlines and strong applications.",
    label: "Scholarship Guidance",
  },
  "/pre-departure-briefing": {
    title: "Pre-Departure Briefing for International Students | Find My Career",
    description: "Prepare for travel, accommodation, banking and student life abroad with a pre-departure briefing from Find My Career.",
    label: "Pre-Departure Briefing",
  },
  "/post-arrival-support": {
    title: "Post-Arrival Support for International Students | Find My Career",
    description: "Settle in after you land with post-arrival guidance on accommodation, registration, banking and student life.",
    label: "Post-Arrival Support",
  },
  "/destinations": {
    title: "Study Abroad Destinations for Sri Lankan Students | Find My Career",
    description: "Compare study destinations including the UK, Australia, Canada, New Zealand, Germany, France, Ireland and the USA.",
    label: "Destinations",
  },
  "/study-in-uk": {
    title: "Study in the UK from Sri Lanka | Find My Career",
    description: "Plan your UK study journey from Sri Lanka: universities, courses, intakes, student visa guidance and application support.",
    label: "Study in the UK",
  },
  "/study-in-australia": {
    title: "Study in Australia from Sri Lanka | Find My Career",
    description: "Plan your Australian study journey from Sri Lanka with university selection, application and student visa guidance.",
    label: "Study in Australia",
  },
  "/study-in-canada": {
    title: "Study in Canada from Sri Lanka | Find My Career",
    description: "Explore Canadian universities and colleges and get support with applications, scholarships and Canadian study permits.",
    label: "Study in Canada",
  },
  "/study-in-germany": {
    title: "Study in Germany for Sri Lankan Students | Find My Career",
    description: "Explore German universities and programmes taught in English, with guidance on admission requirements and the student visa.",
    label: "Study in Germany",
  },
  "/study-in-new-zealand": {
    title: "Study in New Zealand from Sri Lanka | Find My Career",
    description: "Discover New Zealand universities and get guidance on applications, student visas and life as an international student.",
    label: "Study in New Zealand",
  },
  "/study-in-france": {
    title: "Study in France from Sri Lanka | Find My Career",
    description: "Explore French universities and business schools with guidance on applications, programmes in English and student visas.",
    label: "Study in France",
  },
  "/study-in-ireland": {
    title: "Study in Ireland from Sri Lanka | Find My Career",
    description: "Explore Irish universities with guidance on courses, applications and the Irish student visa process.",
    label: "Study in Ireland",
  },
  "/study-in-usa": {
    title: "Study in the USA from Sri Lanka | Find My Career",
    description: "Plan your US study journey with guidance on universities, applications and the F-1 student visa process.",
    label: "Study in the USA",
  },
  "/universities": {
    title: "Universities Our Students Apply To | Find My Career",
    description: "Explore universities in the UK, Australia, Canada, Europe and beyond that Find My Career students apply to.",
    label: "Universities",
  },
  "/innovator-founder-visa": {
    title: "UK Innovator Founder Visa Support | Find My Career",
    description: "Guidance on the UK Innovator Founder visa, including business plan preparation and the endorsement process.",
    label: "Innovator Founder Visa",
  },
  "/blog": {
    title: "Study Abroad Blog, Student Visa & Education Guides",
    description: "Practical study abroad, university application, scholarship and student visa guides from Find My Career advisors.",
    label: "Blog",
  },
  "/faq": {
    title: "Study Abroad FAQs | Find My Career",
    description: "Answers to common questions about studying abroad, university applications, IELTS, scholarships and student visas.",
    label: "FAQ",
  },
  "/contact": {
    title: "Contact Find My Career | Study Abroad Consultation",
    description: "Contact Find My Career in Colombo or Leicester to book a free study abroad consultation about universities, visas and scholarships.",
    label: "Contact",
  },
  "/apply-now": {
    title: "Start Your Study Abroad Application | Find My Career",
    description: "Tell us about your study plans and an advisor will contact you with next steps for your university application.",
    label: "Apply Now",
  },
  "/privacy-policy": {
    title: "Privacy Policy | Find My Career",
    description: "How Find My Career collects, uses and protects personal information submitted through this website.",
    label: "Privacy Policy",
  },
};

export function normalizePath(pathname: string) {
  const path = pathname === "/index" ? "/" : pathname.replace(/\/+$/, "") || "/";
  return path;
}

export function getSeo(pathname: string): PageSeo {
  const path = normalizePath(pathname);
  const known = PAGE_SEO[path];
  if (known) return known;
  // Dynamic routes ([param]) supply their own <Seo>; never show "[param]" in a title.
  const last = path.split("/").filter((s) => s && !s.startsWith("[")).pop() || "";
  const label = last.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) || "Study Abroad Consultancy";
  return { title: `${label} | ${SITE_NAME}`, description: defaultDescription, label };
}

export function absoluteUrl(pathOrUrl: string | null | undefined) {
  if (!pathOrUrl) return undefined;
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  return `${SITE_URL}${pathOrUrl.startsWith("/") ? "" : "/"}${pathOrUrl}`;
}

export function canonicalUrl(path: string) {
  const p = normalizePath(path.split("?")[0].split("#")[0]);
  return p === "/" ? `${SITE_URL}/` : `${SITE_URL}${p}`;
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: canonicalUrl(item.path),
    })),
  };
}

const SOCIAL_PROFILES = [
  "https://www.facebook.com/findmycareer.org.uk",
  "https://www.instagram.com/findmycareer/",
  "https://www.tiktok.com/@_findmycareer_",
  "https://www.linkedin.com/company/find-my-career/",
];

/**
 * Site-wide Organization + WebSite entities. Only details already published on the site are used
 * (offices, phones, email, social profiles). Do not add ratings, years or statistics here unless verified.
 */
export function siteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "EducationalOrganization",
        "@id": ORG_ID,
        name: SITE_NAME,
        url: `${SITE_URL}/`,
        logo: { "@type": "ImageObject", url: DEFAULT_OG_IMAGE },
        description: "International education consultancy providing university application, student visa, IELTS and scholarship guidance.",
        email: SITE.email,
        telephone: SITE.phone.replace(/\s/g, ""),
        sameAs: SOCIAL_PROFILES,
        address: [
          { "@type": "PostalAddress", streetAddress: "No. 18, Beltona Lane", addressLocality: "Colombo 04", addressCountry: "LK" },
          { "@type": "PostalAddress", streetAddress: "2nd Floor, 4 De Montfort St", addressLocality: "Leicester", postalCode: "LE1 7GA", addressCountry: "GB" },
        ],
        contactPoint: [
          { "@type": "ContactPoint", telephone: SITE.phone.replace(/\s/g, ""), contactType: "customer service", areaServed: "LK", availableLanguage: ["en", "si", "ta"] },
          { "@type": "ContactPoint", telephone: SITE.ukPhone.replace(/\s/g, ""), contactType: "customer service", areaServed: "GB", availableLanguage: ["en"] },
        ],
      },
      {
        "@type": "WebSite",
        "@id": WEBSITE_ID,
        url: `${SITE_URL}/`,
        name: SITE_NAME,
        inLanguage: "en",
        publisher: { "@id": ORG_ID },
      },
    ],
  };
}

/** Safe JSON for <script type="application/ld+json"> (prevents </script> injection from CMS content). */
export function jsonLdString(data: unknown) {
  return JSON.stringify(data).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
}
