import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { JsonLd } from '@/components/JsonLd';
import { SeoPageShell } from '@/components/SeoPageShell';
import { breadcrumbJsonLd, faqPageJsonLd } from '@/lib/seo-jsonld';
import { breadcrumbTrail, ogLocaleFor, openGraphImage } from '@/lib/seo';
import { resolveAppBaseUrl } from '@/lib/app-base-url';
import { resolveServerLocale } from '@/lib/server-locale';
import {
  SERVICE_SLUGS,
  SERVICE_UI,
  SERVICES,
  serviceFaq,
  servicePage,
} from '@/lib/seo/services';

type ServicePageProps = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return SERVICE_SLUGS.map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: ServicePageProps): Promise<Metadata> {
  const { slug } = await params;
  const service = servicePage(slug);
  if (!service) {
    return {};
  }
  const locale = await resolveServerLocale();
  const lang = locale === 'th' ? 'th' : 'en';
  const title = service.title[lang];
  const description = service.description[lang];

  const base = resolveAppBaseUrl();
  const enUrl = `${base}/services/${slug}`;
  const thUrl = `${base}/th/services/${slug}`;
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

export default async function ServicePage({ params }: ServicePageProps) {
  const { slug } = await params;
  const service = servicePage(slug);
  if (!service) {
    notFound();
  }
  const locale = await resolveServerLocale();
  const lang = locale === 'th' ? 'th' : 'en';
  const ui = SERVICE_UI[lang];
  const faq = serviceFaq(service, locale);
  const path = `/services/${slug}`;

  return (
    <>
      <JsonLd
        data={[
          faqPageJsonLd(faq),
          breadcrumbJsonLd(
            breadcrumbTrail(locale, { name: service.h1[lang], path }),
          ),
        ]}
      />
      <SeoPageShell>
      <main className="seo-area">
        <header className="seo-area-hero">
          <h1>{service.h1[lang]}</h1>
          <p className="seo-area-lead">{service.intro[lang]}</p>
          <Link
            href={`/?create=1&topic=${service.slug}`}
            className="primary seo-area-cta"
          >
            {ui.cta}
          </Link>
          <p className="muted">{ui.ctaSub}</p>
        </header>

        <section className="seo-area-section">
          <h2>{ui.faqHeading}</h2>
          {faq.map((item) => (
            <details key={item.question} className="seo-area-faq">
              <summary>{item.question}</summary>
              <p>{item.answer}</p>
            </details>
          ))}
        </section>

        <nav className="seo-area-section" aria-label={ui.otherServicesHeading}>
          <h2>{ui.otherServicesHeading}</h2>
          <ul className="seo-area-links">
            {SERVICE_SLUGS.filter((s) => s !== slug).map((s) => (
              <li key={s}>
                <Link href={`/services/${s}`}>{SERVICES[s].name[lang]}</Link>
              </li>
            ))}
          </ul>
        </nav>
      </main>
      </SeoPageShell>
    </>
  );
}
