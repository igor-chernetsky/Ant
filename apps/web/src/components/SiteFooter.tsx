'use client';

import Link from 'next/link';
import { useTranslation } from '@/components/LocaleProvider';
import { SocialLinks } from '@/components/SocialLinks';
import {
  LOCALE_LABELS,
  SUPPORTED_LOCALES,
  type Locale,
} from '@/lib/i18n/locales';
import { switchLocalePath } from '@/lib/locale-path';

export function SiteFooter() {
  const { t, locale } = useTranslation();
  const year = new Date().getFullYear();
  /**
   * Real links to the language versions.
   *
   * The switcher in the header is a JS dropdown, so crawlers never saw a single
   * `href` to `/th` and discovered Thai pages only through the sitemap. These plain
   * links make every language reachable by following the site itself.
   */
  const languageLinks = SUPPORTED_LOCALES.map((code: Locale) => ({
    code,
    href: switchLocalePath('/', code),
  }));

  return (
    <footer className="site-footer">
      <div className="content-container site-footer-inner">
        <p className="site-footer-copy muted">
          {t('footer.copyright', { year })}
        </p>
        <nav className="site-footer-nav" aria-label={t('footer.legalNav')}>
          <Link href="/help" className="text-link">
            {t('footer.help')}
          </Link>
          <Link href="/for-clients" className="text-link">
            {t('footer.forClients')}
          </Link>
          <Link href="/for-contractors" className="text-link">
            {t('footer.forContractors')}
          </Link>
          <Link href="/materials" className="text-link">
            {t('footer.materials')}
          </Link>
          <Link href="/services" className="text-link">
            {t('footer.services')}
          </Link>
          <Link href="/areas" className="text-link">
            {t('footer.serviceAreas')}
          </Link>
          <Link href="/privacy" className="text-link">
            {t('footer.privacyPolicy')}
          </Link>
          <Link href="/terms" className="text-link">
            {t('footer.termsOfService')}
          </Link>
          <Link href="/client-agreement" className="text-link">
            {t('footer.clientAgreement')}
          </Link>
          <Link href="/contractor-agreement" className="text-link">
            {t('footer.contractorAgreement')}
          </Link>
        </nav>
        <nav
          className="site-footer-languages"
          aria-label={t('footer.languageNav')}
        >
          {languageLinks.map((link) => (
            <a
              key={link.code}
              href={link.href}
              className="text-link"
              hrefLang={link.code}
              aria-current={link.code === locale ? 'true' : undefined}
            >
              {LOCALE_LABELS[link.code]}
            </a>
          ))}
        </nav>
        <div className="site-footer-social">
          <p className="site-footer-social-label muted">
            {t('footer.followUs')}
          </p>
          <SocialLinks className="social-links--footer" />
        </div>
      </div>
    </footer>
  );
}
