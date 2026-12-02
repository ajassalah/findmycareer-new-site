import "@/styles.css";

import Head from "next/head";
import type { AppProps } from "next/app";
import { useRouter } from "next/router";

import { Footer } from "@/components/footer/Footer";
import { Navbar } from "@/components/navbar/Navbar";
import { CookieConsent } from "@/components/CookieConsent";
import { Analytics } from "@/components/Analytics";
import { WhatsAppWidget } from "@/components/WhatsAppWidget";
import { Seo } from "@/components/Seo";
import { breadcrumbJsonLd, getSeo, normalizePath, SITE_KEYWORDS } from "@/lib/seo";

const ERROR_ROUTES = new Set(["/404", "/500", "/_error"]);

export default function App({ Component, pageProps }: AppProps) {
  const router = useRouter();
  // The CMS studio has its own chrome and must never be indexed.
  if (router.pathname.startsWith("/admin")) {
    return (
      <>
        <Head>
          <meta key="robots" name="robots" content="noindex, nofollow" />
          <title key="title">Find My Career Studio</title>
        </Head>
        <Component {...pageProps} />
      </>
    );
  }

  const isError = ERROR_ROUTES.has(router.pathname);
  const seo = getSeo(router.pathname);
  const path = normalizePath(router.asPath.split("?")[0].split("#")[0]);
  const isDynamic = router.pathname.includes("[");

  return (
    <>
      {/* Defaults; pages with dynamic data (blog posts, visa detail) render their own <Seo> which replaces these by key. */}
      <Seo
        title={isError ? "Page not found | Find My Career" : seo.title}
        description={seo.description}
        path={isError ? undefined : path}
        noindex={isError || seo.noindex}
        keywords={isError ? undefined : SITE_KEYWORDS}
        jsonLd={
          path !== "/" && !isError && !isDynamic
            ? { breadcrumb: breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: seo.label, path }]) }
            : undefined
        }
      />
      <Navbar />
      <main>
        <Component {...pageProps} />
      </main>
      <Footer />
      <WhatsAppWidget />
      <CookieConsent />
      <Analytics />
    </>
  );
}
