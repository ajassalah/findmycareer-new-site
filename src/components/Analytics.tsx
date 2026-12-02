import { useEffect } from "react";
import { CONSENT_EVENT, GA_ID, hasAnalyticsConsent, trackEvent } from "@/lib/analytics";

/**
 * Loads GA4 only after cookie consent. Page views on client-side navigation are collected by GA4
 * enhanced measurement ("page changes based on browser history events"), so none are sent manually
 * here — sending both would double count.
 *
 * Also tracks contact intent clicks (phone / WhatsApp / email) via one delegated listener.
 */
export function Analytics() {
  useEffect(() => {
    if (!GA_ID) return;

    let loaded = false;
    const load = () => {
      if (loaded || !hasAnalyticsConsent()) return;
      loaded = true;
      const w = window as unknown as { dataLayer: unknown[]; gtag: (...args: unknown[]) => void };
      w.dataLayer = w.dataLayer || [];
      w.gtag = function gtag() {
        // eslint-disable-next-line prefer-rest-params
        w.dataLayer.push(arguments);
      };
      w.gtag("js", new Date());
      w.gtag("config", GA_ID, { anonymize_ip: true });
      const s = document.createElement("script");
      s.async = true;
      s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`;
      document.head.appendChild(s);
    };

    load();
    window.addEventListener(CONSENT_EVENT, load);

    const onClick = (event: MouseEvent) => {
      const link = (event.target as HTMLElement | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link) return;
      const href = link.getAttribute("href") || "";
      const location = link.closest("footer") ? "footer" : link.closest("nav") ? "navbar" : "content";
      if (href.startsWith("tel:")) trackEvent("phone_click", { link_location: location });
      else if (href.startsWith("mailto:")) trackEvent("email_click", { link_location: location });
      else if (/^https:\/\/(wa\.me|api\.whatsapp\.com)\//.test(href)) trackEvent("whatsapp_click", { link_location: location });
    };
    document.addEventListener("click", onClick, { capture: true });

    return () => {
      window.removeEventListener(CONSENT_EVENT, load);
      document.removeEventListener("click", onClick, { capture: true });
    };
  }, []);

  return null;
}
