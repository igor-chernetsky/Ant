'use client';

import { useState } from 'react';
import type { ReactNode } from 'react';
import { LoginModal } from '@/components/LoginModal';
import { PageShell } from '@/components/PageShell';
import { SiteHeader } from '@/components/SiteHeader';
import { useSession } from '@/components/SessionProvider';

/**
 * Header + footer chrome for the SEO landing pages (service areas, services,
 * pricing). The page content itself is server-rendered and passed as children so
 * crawlers still get the full HTML; only the interactive chrome is client-side.
 */
export function SeoPageShell({ children }: { children: ReactNode }) {
  const { me, ready: sessionReady, refreshSession, signOut } = useSession();
  const [loginOpen, setLoginOpen] = useState(false);

  return (
    <PageShell>
      <SiteHeader
        me={sessionReady ? me : null}
        onSignIn={() => setLoginOpen(true)}
        onSignOut={() => void signOut()}
      />
      {children}
      <LoginModal
        isOpen={loginOpen}
        onClose={() => setLoginOpen(false)}
        onSuccess={async () => {
          setLoginOpen(false);
          await refreshSession();
        }}
      />
    </PageShell>
  );
}
