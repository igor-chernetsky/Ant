import type { Metadata } from 'next';
import Link from 'next/link';
import { JsonLd } from '@/components/JsonLd';
import { SeoPageShell } from '@/components/SeoPageShell';
import { breadcrumbJsonLd } from '@/lib/seo-jsonld';
import { breadcrumbTrail, ogLocaleFor, openGraphImage } from '@/lib/seo';
import { resolveAppBaseUrl } from '@/lib/app-base-url';
import { resolveServerLocale } from '@/lib/server-locale';
import { SEO_AREA_HUB, SEO_AREA_SLUGS, SEO_AREA_UI, SEO_AREAS } from '@/lib/seo/areas';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await resolveServerLocale();
  const lang = locale === 'th' ? 'th' : 'en';
  const { title, description } = SEO_AREA_HUB[lang];

  const base = resolveAppBaseUrl();
  const enUrl = `${base}/areas`;
  const thUrl = `${base}/th/areas`;
  const canonical = locale === 'th' ? thUrl : enUrl;
  const alternateLocale = locale === 'th' ? 'en_US' : 'th_TH';

  return {
    title,
    description,
    alternates: {
      canonical,
      languages: { en: enUrl, th: thUrl },
    },
    openGraph: {
      title,
      description,
      url: canonical,
      type: 'website',
      images: [openGraphImage()],
      locale: ogLocaleFor(locale),
      alternateLocale: [alternateLocale],
    },
    twitter: {
      title,
      description,
      images: [`${base}/og.png`],
    },
  };
}

export default async function AreasHubPage() {
  const locale = await resolveServerLocale();
  const lang = locale === 'th' ? 'th' : 'en';
  const hub = SEO_AREA_HUB[lang];

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd(
          breadcrumbTrail(locale, { name: hub.h1, path: '/areas' }),
        )}
      />
      <SeoPageShell>
      <main className="seo-area">
        <header className="seo-area-hero">
          <h1>{hub.h1}</h1>
          <p className="seo-area-lead">{hub.description}</p>
          <Link href="/prices/construction-cost-per-sqm" className="text-link">
            {SEO_AREA_UI[lang].costGuide}
          </Link>
        </header>
        <nav className="seo-area-section" aria-label={hub.h1}>
          <ul className="seo-area-links seo-area-links--hub">
            {SEO_AREA_SLUGS.map((slug) => (
              <li key={slug}>
                <Link href={`/areas/${slug}`}>{SEO_AREAS[slug].name[lang]}</Link>
              </li>
            ))}
          </ul>
        </nav>
      </main>
      </SeoPageShell>
    </>
  );
}
