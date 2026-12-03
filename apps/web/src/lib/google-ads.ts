/** Google Ads tag and the account-registration conversion. */

/**
 * Values from Google Ads (Tools → Conversions). They live in code so the tag works
 * without an extra deploy step; env vars override them per environment (and an
 * `off` value disables the tag on preview builds).
 */
const DEFAULT_ADS_TAG_ID = 'AW-18608164231';
/**
 * Label of the "Sign-up" conversion action created in Google Ads on 3 Dec 2026.
 * It replaced the earlier "Регистрация" action (label EjJ0CLit1cMdEIebiKlF), so a
 * conversion now reports to the action the account actually optimises.
 */
const DEFAULT_SIGNUP_LABEL = 'e9O-COWBqMQdEIebiKlF';

const ADS_TAG_PATTERN = /^AW-\d+$/;
const ADS_LABEL_PATTERN = /^[A-Za-z0-9_-]+$/;
const DISABLED_VALUES = new Set(['off', 'none', 'disabled', 'false', '0']);

function readSetting(
  value: string | undefined,
  fallback: string,
  pattern: RegExp,
): string | null {
  const configured = value?.trim();
  if (configured && DISABLED_VALUES.has(configured.toLowerCase())) {
    return null;
  }
  const candidate = configured || fallback;
  return pattern.test(candidate) ? candidate : null;
}

/** Base Google tag id (`AW-…`), or null when Ads measurement is disabled. */
export function getAdsTagId(): string | null {
  return readSetting(
    process.env.NEXT_PUBLIC_GOOGLE_ADS_ID,
    DEFAULT_ADS_TAG_ID,
    ADS_TAG_PATTERN,
  );
}

/**
 * Base Google tag id used only to bootstrap `gtag.js`.
 *
 * The loader is the same for every Google product, so one `<script>` is enough —
 * the destinations are then registered with `gtag('config', …)`.
 */
export function googleTagLoaderId(): string | null {
  return getAdsTagId();
}

/** Conversion label of the "Регистрация" action (`AW-…/<label>`). */
export function getAdsSignupLabel(): string | null {
  return readSetting(
    process.env.NEXT_PUBLIC_GOOGLE_ADS_SIGNUP_LABEL,
    DEFAULT_SIGNUP_LABEL,
    ADS_LABEL_PATTERN,
  );
}

/**
 * Report the registration conversion.
 *
 * Fired from the signup success path — never from a page in `layout`, because the
 * event snippet Google hands out for a "conversion page" would otherwise count
 * every page view as a registration.
 */
export function trackAdsSignupConversion(): void {
  if (typeof window === 'undefined') {
    return;
  }
  const tagId = getAdsTagId();
  const label = getAdsSignupLabel();
  if (!tagId || !label) {
    return;
  }
  const sendTo = `${tagId}/${label}`;

  if (typeof window.gtag === 'function') {
    window.gtag('event', 'conversion', {
      send_to: sendTo,
      value: 1.0,
      currency: 'THB',
    });
    return;
  }

  // gtag.js may still be loading: queue the conversion instead of losing it.
  window.dataLayer?.push({
    event: 'conversion',
    send_to: sendTo,
    value: 1.0,
    currency: 'THB',
  });
}
