'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { LoginForm } from '@/features/auth/LoginForm';
import { useSession, type SignOutReason } from '@/features/auth/session';
import { LanguageToggle } from '@/features/auth/LanguageToggle';
import { Logo } from '@/shared/ui/Logo';

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="boot" />}>
      <Login />
    </Suspense>
  );
}

function Login() {
  const { t } = useTranslation();
  const { state } = useSession();
  const router = useRouter();
  const reason = useSearchParams().get('reason') as SignOutReason | null;

  useEffect(() => {
    if (state.status === 'signedIn') router.replace('/heute');
  }, [state.status, router]);

  return (
    <div className="login">
      <header className="login-top">
        <span className="brand"><Logo size={28} />{t('app.name')}</span>
        <LanguageToggle />
      </header>
      <main className="login-main">
        <p className="login-pitch">{t('tw.login.pitch')}</p>
        <LoginForm reason={reason} />
      </main>
    </div>
  );
}
