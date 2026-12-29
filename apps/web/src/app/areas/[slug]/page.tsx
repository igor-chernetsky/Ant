import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { JsonLd } from '@/components/JsonLd';
import { SeoPageShell } from '@/components/SeoPageShell';
import { breadcrumbJsonLd, faqPageJsonLd } from '@/lib/seo-jsonld';
import {
  breadcrumbTrail,
  ogLocaleFor,
  openGraphImage,
} from '@/lib/seo';
import { resolveAppBaseUrl } from '@/lib/app-base-url';
import { resolveServerLocale } from '@/lib/server-locale';
import {
  SEO_AREA_SERVICES,
  SEO_AREA_SLUGS,
  SEO_AREA_UI,
  SEO_AREAS,
  seoArea,
  seoAreaFaq,
} from '@/lib/seo/areas';

type AreaPageProps = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return SEO_AREA_SLUGS.map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: AreaPageProps): Promise<Metadata> {
  const { slug } = await params;
  const area = seoArea(slug);
  if (!area) {
    return {};
  }
  const locale = await resolveServerLocale();
  const lang = locale === 'th' ? 'th' : 'en';
  const title = area.title[lang];
  const description = area.description[lang];

  const base = resolveAppBaseUrl();
  const enUrl = `${base}/areas/${slug}`;
  const thUrl = `${base}/th/areas/${slug}`;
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

export default async function AreaPage({ params }: AreaPageProps) {
  const { slug } = await params;
  const area = seoArea(slug);
  if (!area) {
    notFound();
  }
  const locale = await resolveServerLocale();
  const lang = locale === 'th' ? 'th' : 'en';
  const ui = SEO_AREA_UI[lang];
  const faq = seoAreaFaq(area, locale);
  const path = `/areas/${slug}`;

  return (
    <>
      <JsonLd
        data={[
          faqPageJsonLd(faq),
          breadcrumbJsonLd(
            breadcrumbTrail(locale, { name: area.h1[lang], path }),
          ),
        ]}
      />
      <SeoPageShell>
      <main className="seo-area">
        <header className="seo-area-hero">
          <h1>{area.h1[lang]}</h1>
          <p className="seo-area-lead">{area.intro[lang]}</p>
          <Link href="/start" className="primary seo-area-cta">
            {ui.cta}
          </Link>
          <p className="muted">{ui.ctaSub}</p>
          <Link href="/prices/construction-cost-per-sqm" className="text-link">
            {ui.costGuide}
          </Link>
        </header>

        <section className="seo-area-section">
          <h2>{ui.servicesHeading}</h2>
          <ul className="seo-area-pills">
            {SEO_AREA_SERVICES[lang].map((service) => (
              <li key={service}>{service}</li>
            ))}
          </ul>
        </section>

        <section className="seo-area-section">
          <h2>{ui.districtsHeading}</h2>
          <ul className="seo-area-pills">
            {area.districts.map((district) => (
              <li key={district.en}>{district[lang]}</li>
            ))}
          </ul>
        </section>

        <section className="seo-area-section">
          <h2>{ui.faqHeading}</h2>
          {faq.map((item) => (
            <details key={item.question} className="seo-area-faq">
              <summary>{item.question}</summary>
              <p>{item.answer}</p>
            </details>
          ))}
        </section>

        <nav className="seo-area-section" aria-label={ui.otherAreasHeading}>
          <h2>{ui.otherAreasHeading}</h2>
          <ul className="seo-area-links">
            {SEO_AREA_SLUGS.filter((s) => s !== slug).map((s) => (
              <li key={s}>
                <Link href={`/areas/${s}`}>{SEO_AREAS[s].name[lang]}</Link>
              </li>
            ))}
          </ul>
        </nav>
      </main>
      </SeoPageShell>
    </>
  );
}
