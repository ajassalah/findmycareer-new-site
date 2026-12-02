/**
 * GA4 helpers. Nothing is sent unless NEXT_PUBLIC_GA_MEASUREMENT_ID is set AND the visitor accepted
 * optional cookies. Never pass names, emails, phone numbers or message text as event parameters.
 */
export const GA_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || "";
export const CONSENT_KEY = "findmycareer-cookie-consent";
export const CONSENT_EVENT = "fmc:consent";

type Gtag = (...args: unknown[]) => void;

export function hasAnalyticsConsent() {
  try {
    return window.localStorage.getItem(CONSENT_KEY) === "accepted";
  } catch {
    return false;
  }
}

export function trackEvent(name: string, params: Record<string, string | number | boolean> = {}) {
  if (typeof window === "undefined" || !GA_ID) return;
  const gtag = (window as unknown as { gtag?: Gtag }).gtag;
  if (gtag && hasAnalyticsConsent()) gtag("event", name, params);
}
