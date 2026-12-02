import Script from 'next/script';
import { getGtmContainerId } from '@/lib/gtm';

/**
 * Google Tag Manager container.
 *
 * Marketing runs the Google Ads conversion tags inside this container, so the
 * snippet has to be in the HTML of every page — including the ones an ad click
 * lands on. `afterInteractive` keeps it off the critical path; the `<noscript>`
 * fallback is required by Google and must sit as high in `<body>` as possible.
 */
export function GoogleTagManager() {
  const containerId = getGtmContainerId();
  if (!containerId) {
    return null;
  }

  return (
    <>
      <Script id="gtm-init" strategy="afterInteractive">
        {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${containerId}');`}
      </Script>
      <noscript>
        <iframe
          src={`https://www.googletagmanager.com/ns.html?id=${containerId}`}
          height="0"
          width="0"
          style={{ display: 'none', visibility: 'hidden' }}
          title="Google Tag Manager"
        />
      </noscript>
    </>
  );
}
