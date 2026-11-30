/**
 * Analytics Manager
 * Opt-in wrapper around Google Analytics gtag for NookPhone.
 * Never loads gtag.js or sends events until explicit user consent is granted
 * and Global Privacy Control (GPC) is not enabled.
 */

const MEASUREMENT_ID = 'G-EQR632KVT9';
const CONSENT_STORAGE_KEY = 'nook_analytics_consent';
const SCRIPT_ID = 'nook-google-tag-js';

// Define the global window object properties for gtag
declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

let isInitialized = false;

function hasGlobalPrivacyControl(): boolean {
  if (typeof navigator === 'undefined') return false;
  return (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
}

function readSharedConsentCookie(): boolean {
  if (typeof document === 'undefined') return false;
  const cookieText = document.cookie || '';
  const hasXophzConsent = cookieText.includes('xophz_consent=') && cookieText.includes('analytics');
  const hasYoumeConsent = cookieText.includes('youmeos_consent=') && cookieText.includes('analytics');
  return hasXophzConsent || hasYoumeConsent;
}

export function hasAnalyticsConsent(): boolean {
  if (typeof window === 'undefined') return false;
  if (hasGlobalPrivacyControl()) return false;

  try {
    const stored = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (stored === 'denied') return false;
    if (stored === 'granted') return true;
  } catch {
    // Ignore storage access restrictions and fall back to cookie check.
  }

  return readSharedConsentCookie();
}

export function initAnalytics(): boolean {
  if (typeof window === 'undefined') return false;
  if (!hasAnalyticsConsent()) return false;
  if (isInitialized) return true;

  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== 'function') {
    window.gtag = function gtag(...args: unknown[]) {
      window.dataLayer?.push(args);
    };
  }

  if (!document.getElementById(SCRIPT_ID)) {
    const script = document.createElement('script');
    script.id = SCRIPT_ID;
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(MEASUREMENT_ID)}`;
    document.head.appendChild(script);
  }

  window.gtag('consent', 'update', {
    analytics_storage: 'granted',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  });
  window.gtag('js', new Date());
  window.gtag('config', MEASUREMENT_ID, {
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });

  isInitialized = true;
  return true;
}

export function setAnalyticsConsent(granted: boolean): void {
  if (typeof window === 'undefined') return;
  const nextValue = granted && !hasGlobalPrivacyControl() ? 'granted' : 'denied';
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, nextValue);
  } catch {
    // Ignore storage access restrictions.
  }

  if (nextValue === 'granted') {
    initAnalytics();
    return;
  }

  (window as unknown as Record<string, unknown>)[`ga-disable-${MEASUREMENT_ID}`] = true;
}

export const analytics = {
  hasConsent: hasAnalyticsConsent,
  init: initAnalytics,
  setConsent: setAnalyticsConsent,

  /**
   * Tracks a pageview (or in our case, an app open)
   */
  trackAppOpen(appName: string) {
    if (!hasAnalyticsConsent()) return;
    if (!isInitialized) initAnalytics();
    if (typeof window.gtag !== 'function') return;

    window.gtag('event', 'app_open', {
      app_name: appName,
    });
  },

  /**
   * Track specific phone interactions (unlocking, locking, settings changes)
   */
  trackInteraction(action: string, category: string = 'engagement', label?: string) {
    if (!hasAnalyticsConsent()) return;
    if (!isInitialized) initAnalytics();
    if (typeof window.gtag !== 'function') return;

    const params: Record<string, string> = { event_category: category };
    if (label) params.event_label = label;

    window.gtag('event', action, params);
  },

  /**
   * Generic event tracker for any other custom metrics
   */
  trackEvent(eventName: string, params: Record<string, unknown> = {}) {
    if (!hasAnalyticsConsent()) return;
    if (!isInitialized) initAnalytics();
    if (typeof window.gtag !== 'function') return;

    window.gtag('event', eventName, params);
  }
};
