'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useEffect } from 'react';
import Script from 'next/script';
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
   * Google Ads shares the same gtag.js loader: one script tags every destination,
   * both ids are then registered with `gtag('config', …)`. Loading the loader twice
   * would double every hit.
   */
  const adsTagId = getAdsTagId();
  const loaderId = measurementId ?? adsTagId;
  if (!loaderId) return null;

  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${loaderId}`}
        strategy="afterInteractive"
      />
      <Script id="ga4-init" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          window.gtag = gtag;
          gtag('js', new Date());
          ${measurementId ? `gtag('config', '${measurementId}', { send_page_view: false });` : ''}
          ${adsTagId ? `gtag('config', '${adsTagId}');` : ''}
        `}
      </Script>
      {measurementId ? (
        <Suspense fallback={null}>
          <GaPageViews measurementId={measurementId} />
        </Suspense>
      ) : null}
    </>
  );
}
