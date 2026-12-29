import type { MetadataRoute } from 'next';
import { resolveAppBaseUrl } from '@/lib/app-base-url';
import {
  fetchPublicProjectServer,
  fetchPublicProjectsServer,
} from '@/lib/public-projects-server';
import {
  shouldListProjectInSitemap,
  sitemapProjectPriority,
} from '@/lib/sitemap-crawl-policy';
import { SITEMAP_PATHS } from '@/lib/seo';
import { SEO_AREA_SLUGS } from '@/lib/seo/areas';
import { SERVICE_SLUGS } from '@/lib/seo/services';
import { SUPPORTED_LOCALES } from '@/lib/i18n/locales';
import { localeAlternates, localizePath } from '@/lib/locale-path';

/** Regenerate hourly so new projects and API changes reach crawlers. */
export const revalidate = 3600;

/**
 * The API clamps `limit` to DISCOVER_PAGE_SIZE_MAX (50), so a single request for
 * 200 projects silently returns 50. Page through instead.
 */
const SITEMAP_PAGE_SIZE = 50;
/** Safety valve so a broken `hasMore` flag cannot loop forever. */
const SITEMAP_MAX_PROJECTS = 2000;

function sitemapPriority(path: (typeof SITEMAP_PATHS)[number]): number {
  if (path === '/') return 1;
  if (path.startsWith('/for-')) return 0.9;
  return 0.7;
}

function sitemapChangeFrequency(
  path: (typeof SITEMAP_PATHS)[number],
): MetadataRoute.Sitemap[number]['changeFrequency'] {
  return path === '/' ? 'daily' : 'monthly';
}

/**
 * Absolute `hreflang` URLs for a path, so every locale variant is discoverable
 * from any entry.
 */
function absoluteAlternates(
  base: string,
  path: string,
): Record<string, string> {
  const languages = localeAlternates(path);
  const absolute: Record<string, string> = {};
  for (const [locale, value] of Object.entries(languages)) {
    absolute[locale] = `${base}${value === '/' ? '' : value}`;
  }
  return absolute;
}

/**
 * One sitemap entry per locale variant of a path, each annotated with all three
 * `hreflang` URLs. English keeps the unprefixed URL, Thai and Russian get `/th`
 * and `/ru` (see `lib/locale-path.ts`).
 */
function localizedEntries(
  base: string,
  entry: {
    path: string;
    lastModified: Date;
    changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'];
    priority: number;
  },
): MetadataRoute.Sitemap {
  const languages = absoluteAlternates(base, entry.path);
  return SUPPORTED_LOCALES.map((locale) => {
    const localized = localizePath(entry.path, locale);
    return {
      url: `${base}${localized === '/' ? '' : localized}`,
      lastModified: entry.lastModified,
      changeFrequency: entry.changeFrequency,
      priority: entry.priority,
      alternates: { languages },
    };
  });
}

/**
 * Whether `/projects/:id` is reachable by an anonymous visitor.
 *
 * Older API deployments answered 404 to guests for every discoverable project,
 * so advertising project URLs then would fill Search Console with 404s. Only an
 * explicit 404 disables them: `fetchPublicProjectServer` returns `null` solely
 * for 404, so a thrown error (network, 5xx) is treated as "assume reachable"
 * rather than silently emptying the sitemap for an hour.
 */
async function anonymousProjectDetailIsReachable(
  projectId: string,
): Promise<boolean> {
  try {
    return (await fetchPublicProjectServer(projectId)) !== null;
  } catch {
    return true;
  }
}

/**
 * SEO landing pages (service areas + pricing guide) with en/th `hreflang` only —
 * Russian is not authored for these pages, so it is not advertised to crawlers.
 */
function collectSeoLandingEntries(base: string): MetadataRoute.Sitemap {
  const entries: MetadataRoute.Sitemap = [];
  const paths = [
    '/areas',
    '/prices/construction-cost-per-sqm',
    '/services',
    ...SEO_AREA_SLUGS.map((slug) => `/areas/${slug}`),
    ...SERVICE_SLUGS.map((slug) => `/services/${slug}`),
  ];
  const lastModified = new Date();

  for (const path of paths) {
    const en = `${base}${localizePath(path, 'en')}`;
    const th = `${base}${localizePath(path, 'th')}`;
    for (const url of [en, th]) {
      entries.push({
        url,
        lastModified,
        changeFrequency: 'monthly',
        priority: 0.7,
        alternates: { languages: { en, th } },
      });
    }
  }
  return entries;
}

async function collectProjectEntries(
  base: string,
  lastModified: Date,
): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [];
  const seen = new Set<string>();
  let lockedViewsAvailable: boolean | null = null;

  for (
    let offset = 0;
    offset < SITEMAP_MAX_PROJECTS;
    offset += SITEMAP_PAGE_SIZE
  ) {
    let page;
    try {
      page = await fetchPublicProjectsServer({
        limit: SITEMAP_PAGE_SIZE,
        offset,
      });
    } catch {
      break;
    }

    if (page.items.length === 0) {
      break;
    }

    for (const project of page.items) {
      if (seen.has(project.id)) continue;
      // Archived, hidden and text-less projects are exactly what Search Console
      // files under "Discovered — currently not indexed"; do not promise them.
      if (!shouldListProjectInSitemap(project)) continue;

      if (lockedViewsAvailable === null) {
        lockedViewsAvailable = await anonymousProjectDetailIsReachable(
          project.id,
        );
        if (!lockedViewsAvailable) {
          return entries;
        }
      }

      seen.add(project.id);
      entries.push(
        ...localizedEntries(base, {
          path: `/projects/${project.id}`,
          lastModified: project.updatedAt
            ? new Date(project.updatedAt)
            : lastModified,
          changeFrequency: 'weekly',
          priority: sitemapProjectPriority(project),
        }),
      );
    }

    if (!page.hasMore) {
      break;
    }
  }

  return entries;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = resolveAppBaseUrl();
  const lastModified = new Date();

  const staticEntries: MetadataRoute.Sitemap = SITEMAP_PATHS.flatMap((path) =>
    localizedEntries(base, {
      path,
      lastModified,
      changeFrequency: sitemapChangeFrequency(path),
      priority: sitemapPriority(path),
    }),
  );

  const projectEntries = await collectProjectEntries(base, lastModified);

  return [...staticEntries, ...collectSeoLandingEntries(base), ...projectEntries];
}
