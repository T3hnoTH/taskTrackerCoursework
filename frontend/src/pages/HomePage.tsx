import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import LanguageSwitcher from '../components/LanguageSwitcher';

export default function HomePage() {
  const { t } = useTranslation();
  const { user } = useAuth();

  return (
    <div className="app-shell">
      <header className="topbar">
        <strong>{t('app.name')}</strong>
        <LanguageSwitcher />
      </header>

      <main className="container">
        <section className="card hero">
          <h1>{t('home.tagline')}</h1>
          <p className="muted">{t('home.description')}</p>
          <div className="row">
            {user ? (
              <Link className="button button-primary" to="/projects">
                {t('home.openProjects')}
              </Link>
            ) : (
              <>
                <Link className="button button-primary" to="/login">
                  {t('home.login')}
                </Link>
                <Link className="button button-ghost" to="/register">
                  {t('home.register')}
                </Link>
              </>
            )}
          </div>
        </section>

        <section className="grid">
          <article className="card feature">
            <h3>{t('home.boardTitle')}</h3>
            <p className="muted">{t('home.boardText')}</p>
          </article>
          <article className="card feature">
            <h3>{t('home.teamTitle')}</h3>
            <p className="muted">{t('home.teamText')}</p>
          </article>
          <article className="card feature">
            <h3>{t('home.analyticsTitle')}</h3>
            <p className="muted">{t('home.analyticsText')}</p>
          </article>
        </section>
      </main>
    </div>
  );
}
