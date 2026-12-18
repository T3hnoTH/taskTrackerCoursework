import { useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import LanguageSwitcher from '../components/LanguageSwitcher';

export default function RegisterPage() {
  const { t } = useTranslation();
  const auth = useAuth();
  const navigate = useNavigate();
  const [userName, setUserName] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);

    try {
      await auth.register(userName, email, password, displayName);
      navigate('/projects');
    } catch {
      setError(t('auth.registerFailed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-layout">
      <form className="card auth-card" onSubmit={submit}>
        <div className="auth-head">
          <h1>{t('auth.registerTitle')}</h1>
          <LanguageSwitcher />
        </div>
        <p className="muted">{t('auth.registerSubtitle')}</p>

        <label className="field">
          <span>{t('auth.userName')}</span>
          <input value={userName} onChange={(event) => setUserName(event.target.value)} required minLength={3} />
        </label>

        <label className="field">
          <span>{t('auth.displayName')}</span>
          <input value={displayName} onChange={(event) => setDisplayName(event.target.value)} />
        </label>

        <label className="field">
          <span>{t('auth.email')}</span>
          <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
        </label>

        <label className="field">
          <span>{t('auth.passwordHint')}</span>
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            minLength={6}
          />
        </label>

        {error && <div className="alert alert-error">{error}</div>}

        <button className="button button-primary" type="submit" disabled={busy}>
          {busy ? t('auth.creating') : t('auth.createAccount')}
        </button>

        <p className="muted">
          {t('auth.haveAccount')} <Link to="/login">{t('auth.loginLink')}</Link>
        </p>
      </form>
    </div>
  );
}
