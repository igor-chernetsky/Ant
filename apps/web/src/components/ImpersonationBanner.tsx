'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from '@/components/LocaleProvider';
import { clearImpersonation, readImpersonationName } from '@/lib/impersonation';

/**
 * Fixed top banner shown while an admin is viewing the app as another user.
 * Purely client-side: the impersonation cookies are set/cleared in the browser,
 * and the API enforces read-only on its own.
 */
export function ImpersonationBanner() {
  const { t } = useTranslation();
  const [name, setName] = useState<string | null>(null);

  useEffect(() => {
    setName(readImpersonationName());
  }, []);

  if (!name) {
    return null;
  }

  const exit = () => {
    clearImpersonation();
    window.location.href = '/admin';
  };

  return (
    <div className="impersonation-banner" role="status">
      <span className="impersonation-banner-label">
        {t('admin.impersonationActive', { name })}
      </span>
      <button type="button" className="text-link" onClick={exit}>
        {t('admin.impersonationExit')}
      </button>
    </div>
  );
}
