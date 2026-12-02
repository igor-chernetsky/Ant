/** Google Tag Manager container. */

/**
 * Container requested by marketing for Google Ads measurement.
 *
 * Kept in code so the container works without an extra deploy step, while
 * `NEXT_PUBLIC_GTM_ID` can point preview deployments at a separate container (or
 * disable GTM entirely with `off`, which keeps ad data out of test runs).
 */
const DEFAULT_GTM_CONTAINER_ID = 'GTM-M9KMWWXC';

const GTM_ID_PATTERN = /^GTM-[A-Z0-9]+$/i;

const DISABLED_VALUES = new Set(['off', 'none', 'disabled', 'false', '0']);

/**
 * Resolvable container id, or `null` when GTM should not load.
 *
 * The id ends up inside an inline script, so anything that is not a well-formed
 * `GTM-…` container is rejected rather than interpolated.
 */
export function getGtmContainerId(): string | null {
  const configured = process.env.NEXT_PUBLIC_GTM_ID?.trim();

  if (configured && DISABLED_VALUES.has(configured.toLowerCase())) {
    return null;
  }

  const candidate = configured || DEFAULT_GTM_CONTAINER_ID;
  return GTM_ID_PATTERN.test(candidate) ? candidate : null;
}
