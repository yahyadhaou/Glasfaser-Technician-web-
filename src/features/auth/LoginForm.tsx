'use client';

import { AccountLockedDetails, InvalidCredentialsDetails, LoginRequest } from '@glasfaser/contracts';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { isApiError } from '@/shared/api/client';
import { Field } from '@/shared/ui';
import { useSession, type SignOutReason } from './session';

export function LoginForm({ reason }: { reason?: SignOutReason | null }) {
  const { t, i18n } = useTranslation();
  const { login } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const messageFor = (err: unknown) => {
    if (!isApiError(err)) return t('login.errors.generic');
    if (err.code === 'not_technician' || err.code === 'forbidden') return t('tw.login.notTechnician');
    if (err.code === 'invalid_credentials') {
      const d = InvalidCredentialsDetails.safeParse(err.details);
      return t('login.errors.invalid', { count: d.success ? d.data.attemptsLeft : 0 });
    }
    if (err.code === 'account_locked') {
      const d = AccountLockedDetails.safeParse(err.details);
      const time = d.success ? new Intl.DateTimeFormat(i18n.language, { hour: '2-digit', minute: '2-digit' }).format(new Date(d.data.lockedUntil)) : '–';
      return t('login.errors.locked', { time });
    }
    if (err.code === 'network_error') return t('tw.errors.network_error');
    return t('login.errors.generic');
  };

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    // The technician web keeps no long session on shared devices: rememberMe stays off.
    const parsed = LoginRequest.safeParse({ email, password, rememberMe: false });
    if (!parsed.success) {
      const f = parsed.error.flatten().fieldErrors;
      setErrors({ email: f.email ? t('login.errors.emailInvalid') : undefined, password: f.password ? t('login.errors.passwordRequired') : undefined });
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      await login(parsed.data);
    } catch (err) {
      setPassword('');
      setFormError(messageFor(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="login-form" onSubmit={onSubmit} noValidate>
      {reason === 'logged_out' && !formError && <div role="status" className="alert alert-ok">{t('login.loggedOut')}</div>}
      {reason === 'expired' && !formError && <div role="status" className="alert alert-warn">{t('login.sessionExpired')}</div>}
      {formError && <div role="alert" className="alert alert-bad">{formError}</div>}
      <h1>{t('login.title')}</h1>
      <Field label={t('login.email')} error={errors.email}>
        {(p) => <input {...p} className="input" type="email" autoComplete="username" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />}
      </Field>
      <Field label={t('login.password')} error={errors.password} hint={t('tw.login.forgot')}>
        {(p) => (
          <span className="pw-wrap">
            <input {...p} className="input" type={showPw ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            <button type="button" className="link-btn" onClick={() => setShowPw((v) => !v)} aria-controls={p.id} aria-pressed={showPw}>
              {showPw ? t('login.hidePassword') : t('login.showPassword')}
            </button>
          </span>
        )}
      </Field>
      <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>{busy ? t('login.submitting') : t('login.submit')}</button>
      <p className="muted" style={{ margin: 0 }}>{t('tw.login.noAccount')}</p>
    </form>
  );
}
