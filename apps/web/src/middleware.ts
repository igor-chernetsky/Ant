import { NextResponse, type NextRequest } from 'next/server';
import { CANONICAL_APP_ORIGIN, normalizeAppOrigin } from '@/lib/app-base-url';
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  SUPPORTED_LOCALES,
  type Locale,
} from '@/lib/i18n/locales';
import {
  NEGOTIATED_LOCALE_HEADER,
  negotiateLocaleFromAcceptLanguage,
  PATH_LOCALE_HEADER,
} from '@/lib/locale-negotiation';
import {
  localeFromPathname,
  localizePath,
  stripLocalePrefix,
} from '@/lib/locale-path';

/**
 * Two jobs, in order:
 *
 * 1. Keep every page on the canonical host. The app is reachable both on
 *    `www.builthai.com` and on its Vercel deployment host
 *    (`ant-eta-seven.vercel.app`), which serves identical HTML. Without a
 *    redirect Google can index the deployment host as a duplicate — and it used
 *    to be linked from the public offer documents.
 * 2. Pick the interface language for a first visit from `Accept-Language`.
 *    The app has no per-locale URLs: language lives in the `ant_locale` cookie,
 *    so without this step every guest — including Thai and Russian visitors —
 *    started in English until they found the switcher.
 *
 * Exemptions:
 * - Preview deployments (`VERCEL_ENV=preview`) must stay reachable on their own
 *   URL, otherwise they cannot be reviewed before promoting.
 * - Local development hosts.
 * - API routes, static files and the Sentry tunnel (see `config.matcher`).
 */
const LOCALE_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

function isLocalHost(host: string): boolean {
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '[::1]' ||
    host.endsWith('.localhost')
  );
}

/**
 * Host that should serve every page, or `null` when the request must not be
 * redirected (preview deployment or local development without a configured
 * production origin).
 */
function resolveCanonicalHost(): string | null {
  if (process.env.VERCEL_ENV === 'preview') {
    return null;
  }

  const configured =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.WEB_APP_URL?.trim();
  const isProduction =
    process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
  const origin = configured
    ? normalizeAppOrigin(configured)
    : isProduction
      ? CANONICAL_APP_ORIGIN
      : null;

  if (!origin) {
    return null;
  }

  try {
    return new URL(origin).host.toLowerCase();
  } catch {
    return null;
  }
}

/**
 * Serve `/th/...` and `/ru/...` as the same routes, rendered in that language.
 *
 * Search engines cannot switch a cookie, so the language has to exist in the URL
 * for Thai and Russian pages to be indexable. The prefix is rewritten away (not
 * redirected): one route tree serves all locales, `resolveServerLocale` gives the
 * URL locale priority, and the cookie is persisted so the visitor keeps the language
 * when they navigate to an unprefixed link.
 */
function withLocaleFromPath(request: NextRequest): NextResponse | null {
  const locale = localeFromPathname(request.nextUrl.pathname);
  if (!locale) {
    return null;
  }

  const url = request.nextUrl.clone();
  url.pathname = stripLocalePrefix(request.nextUrl.pathname);

  const headers = new Headers(request.headers);
  // The URL locale is authoritative — the cookie is only a fallback for unprefixed
  // links, so it must not override what the address bar says.
  headers.set(PATH_LOCALE_HEADER, locale);

  const response = NextResponse.rewrite(url, { request: { headers } });
  /**
   * Tell crawlers and browsers which language this HTML is in. `<html lang>` is
   * already localised, but the HTTP header is what several SEO audit tools and
   * translation pipelines read first.
   */
  response.headers.set('Content-Language', locale);
  response.cookies.set({
    name: LOCALE_COOKIE,
    value: locale,
    path: '/',
    sameSite: 'lax',
    maxAge: LOCALE_COOKIE_MAX_AGE_SECONDS,
    secure: request.nextUrl.protocol === 'https:',
  });
  return response;
}

/**
 * Keep one language per URL.
 *
 * The unprefixed URL used to render Thai or Russian HTML when the browser asked for
 * it, while its canonical stayed `/`: the same URL served two languages, and the Thai
 * response even canonicalised to `/th`. Google sees that as "hreflang conflicts with
 * canonical", distrusts the whole language cluster and may keep only the English URL
 * in the index — which is exactly why searching a Thai phrase found nothing.
 *
 * So a visitor without an explicit choice is redirected to the localised URL instead
 * (`/` → `/th`), and the prefixed page renders one language for everybody, crawlers
 * included. A plain browser navigation (GET) is redirected; crawlers keep seeing a
 * deterministic `/`.
 */
function withNegotiatedLocale(request: NextRequest): NextResponse {
  const cookieValue = request.cookies.get(LOCALE_COOKIE)?.value;
  /** Validate the cookie: a stale or hand-edited value must not pick the URL. */
  const cookieLocale: Locale | null =
    SUPPORTED_LOCALES.find((item) => item === cookieValue) ?? null;
  const locale =
    cookieLocale ??
    negotiateLocaleFromAcceptLanguage(request.headers.get('accept-language'));

  // Default language (or no preference): serve the unprefixed URL as English.
  if (!locale || locale === DEFAULT_LOCALE) {
    const response = NextResponse.next();
    response.headers.set('Content-Language', DEFAULT_LOCALE);
    return response;
  }

  if (request.method !== 'GET') {
    const response = NextResponse.next();
    response.headers.set('Content-Language', locale);
    return response;
  }

  const url = request.nextUrl.clone();
  url.pathname = localizePath(request.nextUrl.pathname, locale);

  const response = NextResponse.redirect(url, 307);
  response.headers.set('Content-Language', locale);
  // The target depends on the visitor's language, never cache it for everyone.
  response.headers.set('Vary', 'Accept-Language');
  response.headers.set('Cache-Control', 'private, no-store');
  response.cookies.set({
    name: LOCALE_COOKIE,
    value: locale,
    path: '/',
    sameSite: 'lax',
    maxAge: LOCALE_COOKIE_MAX_AGE_SECONDS,
    secure: request.nextUrl.protocol === 'https:',
  });

  return response;
}

export function middleware(request: NextRequest): NextResponse {
  const host = request.headers.get('host')?.split(':')[0]?.toLowerCase();
  if (host && !isLocalHost(host)) {
    const canonicalHost = resolveCanonicalHost();
    if (canonicalHost && host !== canonicalHost) {
      const url = request.nextUrl.clone();
      url.protocol = 'https:';
      url.host = canonicalHost;
      url.port = '';
      return NextResponse.redirect(url, 301);
    }
  }

  // API responses carry their own locale header from the caller.
  if (request.nextUrl.pathname.startsWith('/api/')) {
    return NextResponse.next();
  }

  const localized = withLocaleFromPath(request);
  if (localized) {
    return localized;
  }

  return withNegotiatedLocale(request);
}

export const config = {
  /**
   * HTML navigations only.
   *
   * Middleware runs per match and each run costs Active CPU on Vercel; on this
   * project it was the largest single CPU line item, larger than all functions
   * together, while the work it does is only needed for HTML pages:
   *
   * - `/api/**` carries its own locale header — the middleware just calls
   *   `next()` there, so those invocations were pure overhead on every one of
   *   the ~210 BFF routes;
   * - `/_next/**` is immutable build output and `/monitoring` is the Sentry
   *   tunnel;
   * - static files in `public/` (images, the 11.7 MB intro video and its range
   *   requests, fonts, robots/sitemap) do not need the canonical-host hop — the
   *   same reason `og.png` and `favicon.ico` were already exempt.
   *
   * MUST stay a literal array: Next reads matchers statically at build time and
   * silently falls back to `/:path*` (all paths) when it cannot — verified via
   * `.next/server/middleware-manifest.json`.
   */
  matcher: [
    '/((?!api|_next/static|_next/image|monitoring|.*\\.(?:png|jpe?g|webp|avif|gif|svg|ico|mp4|webm|mp3|txt|xml|json|webmanifest|woff2?|ttf|otf|css|js|map|pdf)$).*)',
  ],
};
