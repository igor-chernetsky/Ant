import type { Metadata } from 'next';
import Link from 'next/link';
import { JsonLd } from '@/components/JsonLd';
import { SeoPageShell } from '@/components/SeoPageShell';
import { breadcrumbJsonLd, faqPageJsonLd } from '@/lib/seo-jsonld';
import { breadcrumbTrail, ogLocaleFor, openGraphImage } from '@/lib/seo';
import { resolveAppBaseUrl } from '@/lib/app-base-url';
import { resolveServerLocale } from '@/lib/server-locale';
import {
  COST_EXTERNAL_SOURCES,
  COST_ITEM_TRADES,
  COST_PAGE_UI,
  COST_SQM_TOTAL,
  COST_SQM_TRADES,
} from '@/lib/seo/prices';

const PATH = '/prices/construction-cost-per-sqm';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await resolveServerLocale();
  const lang = locale === 'th' ? 'th' : 'en';
  const { title, description } = COST_PAGE_UI[lang];

  const base = resolveAppBaseUrl();
  const enUrl = `${base}${PATH}`;
  const thUrl = `${base}/th${PATH}`;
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

function formatThb(value: number): string {
  return value.toLocaleString('en-US');
}

function unitLabel(unit: 'sqm' | 'point' | 'unit', lang: 'en' | 'th'): string {
  const ui = COST_PAGE_UI[lang];
  if (unit === 'point') return ui.perPointLabel;
  if (unit === 'unit') return ui.perUnitLabel;
  return ui.perSqmLabel;
}

export default async function ConstructionCostPage() {
  const locale = await resolveServerLocale();
  const lang = locale === 'th' ? 'th' : 'en';
  const ui = COST_PAGE_UI[lang];

  return (
    <>
      <JsonLd
        data={[
          faqPageJsonLd(ui.faq),
          breadcrumbJsonLd(
            breadcrumbTrail(locale, { name: ui.h1, path: PATH }),
          ),
        ]}
      />
      <SeoPageShell>
      <main className="seo-area">
        <header className="seo-area-hero">
          <h1>{ui.h1}</h1>
          <p className="seo-area-lead">{ui.lead}</p>
          <Link href="/start" className="primary seo-area-cta">
            {ui.cta}
          </Link>
          <p className="muted">{ui.ctaSub}</p>
        </header>

        <section className="seo-area-section">
          <h2>{ui.totalHeading}</h2>
          <p className="seo-cost-total">
            {formatThb(COST_SQM_TOTAL.min)}–{formatThb(COST_SQM_TOTAL.max)}{' '}
            <span className="muted">{ui.totalPerSqm}</span>
          </p>
          <p className="muted">{ui.totalNote}</p>
        </section>

        <section className="seo-area-section">
          <h2>{ui.tradesHeading}</h2>
          <table className="seo-cost-table">
            <tbody>
              {COST_SQM_TRADES.map((trade) => (
                <tr key={trade.slug}>
                  <th scope="row">{trade.label[lang]}</th>
                  <td className="seo-cost-band">
                    {formatThb(trade.min)}–{formatThb(trade.max)}
                  </td>
                  <td className="muted">{unitLabel(trade.unit, lang)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <table className="seo-cost-table">
            <tbody>
              {COST_ITEM_TRADES.map((trade) => (
                <tr key={trade.slug}>
                  <th scope="row">
                    {trade.label[lang]}
                    {trade.note ? (
                      <span className="seo-cost-note muted">
                        {' '}
                        — {trade.note[lang]}
                      </span>
                    ) : null}
                  </th>
                  <td className="seo-cost-band">
                    {formatThb(trade.min)}–{formatThb(trade.max)}
                  </td>
                  <td className="muted">{unitLabel(trade.unit, lang)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="seo-area-section">
          <h2>{ui.disclaimerHeading}</h2>
          <p className="muted">{ui.disclaimer}</p>
        </section>

        <section className="seo-area-section">
          <h2>{ui.sourcesHeading}</h2>
          <p className="muted">{ui.sourcesLead}</p>
          <ul className="seo-area-links">
            {COST_EXTERNAL_SOURCES.map((source) => (
              <li key={source.url}>
                <a
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                >
                  {source.name}
                </a>
              </li>
            ))}
          </ul>
        </section>
      </main>
      </SeoPageShell>
    </>
  );
}
