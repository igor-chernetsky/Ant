import { getGtmContainerId } from '@/lib/gtm';

/**
 * Google Tag Manager container.
 *
 * Written as a plain server-rendered tag (not `next/script`): marketing's Ads tags
 * live inside the container, and the container snippet has to be visible in the HTML
 * that Google's checker fetches — an afterInteractive script only appears after
 * hydration. The loader itself is still async, so it does not block rendering.
 */
export function GoogleTagManager() {
  const containerId = getGtmContainerId();
  if (!containerId) {
    return null;
  }

  const snippet = `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${containerId}');`;

  return (
    <>
      <script
        id="gtm-init"
        // eslint-disable-next-line react/no-danger -- Google's container snippet
        dangerouslySetInnerHTML={{ __html: snippet }}
      />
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
