'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useEffect } from 'react';
import { getGaMeasurementId, trackPageView } from '@/lib/analytics';
import { getAdsTagId } from '@/lib/google-ads';

function GaPageViews({ measurementId }: { measurementId: string }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    const search = searchParams?.toString();
    const path = search ? `${pathname}?${search}` : pathname || '/';
    trackPageView(path, measurementId);
  }, [measurementId, pathname, searchParams]);

  return null;
}

/**
 * Loads gtag.js when NEXT_PUBLIC_GA_MEASUREMENT_ID is set.
 * Place once in the root layout — do not paste the GA snippet elsewhere.
 */
export function GoogleAnalytics() {
  const measurementId = getGaMeasurementId();
  /**
   * Google Ads shares the same gtag.js loader, and its id must be the one in the
   * `<script src>`: Google's "is the tag on the site?" check reads the HTML source of
   * the page, and a client-injected `next/script` tag (afterInteractive) is invisible
   * to it. That is why the tag looked missing even though it shipped with the build.
   */
  const adsTagId = getAdsTagId();
  const loaderId = adsTagId ?? measurementId;
  if (!loaderId) return null;

  const initScript = [
    'window.dataLayer=window.dataLayer||[];',
    'function gtag(){dataLayer.push(arguments);}',
    'window.gtag=gtag;',
    "gtag('js',new Date());",
    measurementId
      ? `gtag('config','${measurementId}',{send_page_view:false});`
      : '',
    adsTagId ? `gtag('config','${adsTagId}');` : '',
  ].join('');

  return (
    <>
      {/* Server-rendered on purpose: these must exist in the HTML Google fetches. */}
      <script
        id="gtag-loader"
        async
        src={`https://www.googletagmanager.com/gtag/js?id=${loaderId}`}
      />
      <script
        id="gtag-init"
        // eslint-disable-next-line react/no-danger -- Google's bootstrap snippet
        dangerouslySetInnerHTML={{ __html: initScript }}
      />
      {measurementId ? (
        <Suspense fallback={null}>
          <GaPageViews measurementId={measurementId} />
        </Suspense>
      ) : null}
    </>
  );
}
