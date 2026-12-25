'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useSession } from '@/features/auth/session';
import { SyncStatus } from '@/features/sync/SyncStatus';
import { env } from '@/shared/config/env';
import { LanguageToggle } from '@/features/auth/LanguageToggle';
import { Logo } from '@/shared/ui/Logo';

/** Signed-in shell: auth guard + the TW1 rail (Heute, language, sign out) + sync state. */
export default function AppLayout({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { state, logout } = useSession();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (state.status === 'signedOut') router.replace(state.reason ? `/login?reason=${state.reason}` : '/login');
  }, [state, router]);

  if (state.status !== 'signedIn') return <div className="boot" aria-busy="true" />;
  const { user } = state;

  return (
    <div className="shell">
      <nav className="rail" aria-label={t('tw.nav.label')}>
        <Logo size={28} />
        <Link href="/heute" className="rail-link" aria-current={pathname.startsWith('/heute') || pathname.startsWith('/auftrag') ? 'page' : undefined}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="3" y="4" width="18" height="17" rx="3" /><path d="M3 9h18" /></svg>
          {t('tw.nav.today')}
        </Link>
        <span className="spacer-v" />
        <LanguageToggle compact />
        <button type="button" className="rail-link" onClick={() => void logout()} title={`${user.firstName} ${user.lastName}`}>
          <span className="avatar" aria-hidden="true">{user.firstName[0]}{user.lastName[0]}</span>
          {t('userMenu.logout')}
        </button>
      </nav>
      <div className="shell-main">
        <div className="topbar">
          <span className="muted">{user.firstName} {user.lastName}</span>
          <span className="spacer" />
          {env.apiMocking && <span className="mock-flag">{t('app.mockBanner')}</span>}
          <SyncStatus />
        </div>
        {children}
      </div>
    </div>
  );
}
