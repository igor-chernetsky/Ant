import type { Metadata } from 'next';
import Link from 'next/link';
import { JsonLd } from '@/components/JsonLd';
import { SeoPageShell } from '@/components/SeoPageShell';
import { breadcrumbJsonLd } from '@/lib/seo-jsonld';
import { breadcrumbTrail, ogLocaleFor, openGraphImage } from '@/lib/seo';
import { resolveAppBaseUrl } from '@/lib/app-base-url';
import { resolveServerLocale } from '@/lib/server-locale';
import {
  SERVICE_SLUGS,
  SERVICES,
  SERVICES_HUB,
} from '@/lib/seo/services';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await resolveServerLocale();
  const lang = locale === 'th' ? 'th' : 'en';
  const { title, description } = SERVICES_HUB[lang];

  const base = resolveAppBaseUrl();
  const enUrl = `${base}/services`;
  const thUrl = `${base}/th/services`;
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

export default async function ServicesHubPage() {
  const locale = await resolveServerLocale();
  const lang = locale === 'th' ? 'th' : 'en';
  const hub = SERVICES_HUB[lang];

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd(
          breadcrumbTrail(locale, { name: hub.h1, path: '/services' }),
        )}
      />
      <SeoPageShell>
      <main className="seo-area">
        <header className="seo-area-hero">
          <h1>{hub.h1}</h1>
          <p className="seo-area-lead">{hub.description}</p>
        </header>
        <nav className="seo-area-section" aria-label={hub.h1}>
          <ul className="seo-area-links seo-area-links--hub">
            {SERVICE_SLUGS.map((slug) => (
              <li key={slug}>
                <Link href={`/services/${slug}`}>{SERVICES[slug].name[lang]}</Link>
              </li>
            ))}
          </ul>
        </nav>
      </main>
      </SeoPageShell>
    </>
  );
}
