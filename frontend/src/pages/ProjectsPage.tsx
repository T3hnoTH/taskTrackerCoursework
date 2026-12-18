import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { projectsApi } from '../api/api';
import { useAuth } from '../auth/AuthContext';
import LanguageSwitcher from '../components/LanguageSwitcher';
import SettingsModal from '../components/SettingsModal';
import type { Project } from '../types';

export default function ProjectsPage() {
  const { t, i18n } = useTranslation();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    projectsApi
      .list()
      .then(setProjects)
      .catch(() => setError(t('projects.loadFailed')))
      .finally(() => setLoading(false));
  }, [t]);

  const create = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) {
      return;
    }

    setCreating(true);
    setError(null);

    try {
      const project = await projectsApi.create(name.trim(), description.trim() || null, i18n.language);
      navigate(`/projects/${project.id}`);
    } catch {
      setError(t('projects.createFailed'));
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <strong>{t('app.name')}</strong>
        <div className="topbar-right">
          <LanguageSwitcher />
          <span className="muted">{user?.displayName ?? user?.userName}</span>
          <button className="button button-ghost" type="button" onClick={() => setSettingsOpen(true)}>
            {t('settings.open')}
          </button>
          <button className="button button-ghost" type="button" onClick={logout}>
            {t('common.logout')}
          </button>
        </div>
      </header>

      <main className="container">
        <section className="card">
          <h2>{t('projects.newProject')}</h2>
          <form className="row" onSubmit={create}>
            <input
              className="grow"
              placeholder={t('projects.namePlaceholder')}
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
            />
            <input
              className="grow"
              placeholder={t('projects.descriptionPlaceholder')}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
            <button className="button button-primary" type="submit" disabled={creating}>
              {creating ? t('projects.creating') : t('common.create')}
            </button>
          </form>
          <p className="muted">{t('projects.hint')}</p>
        </section>

        {error && <div className="alert alert-error">{error}</div>}

        {loading ? (
          <div className="page-loading">{t('common.loadingProjects')}</div>
        ) : projects.length === 0 ? (
          <div className="card empty">{t('projects.empty')}</div>
        ) : (
          <section className="grid">
            {projects.map((project) => (
              <Link key={project.id} to={`/projects/${project.id}`} className="card project-card">
                <h3>{project.name}</h3>
                <p className="muted">{project.description ?? t('projects.noDescription')}</p>
                <div className="badges">
                  <span className="badge">{t('projects.owner', { name: project.ownerName })}</span>
                  <span className="badge">{t('projects.members', { count: project.memberCount })}</span>
                  {project.isManager && <span className="badge badge-accent">{t('projects.manager')}</span>}
                </div>
              </Link>
            ))}
          </section>
        )}
      </main>

      {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} />}
    </div>
  );
}
