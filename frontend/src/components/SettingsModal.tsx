import { useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { authApi } from '../api/api';
import { useAuth } from '../auth/AuthContext';

interface Props {
  onClose: () => void;
}

export default function SettingsModal({ onClose }: Props) {
  const { t } = useTranslation();
  const { user, refresh } = useAuth();

  const [userName, setUserName] = useState(user?.userName ?? '');
  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileMessage, setProfileMessage] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const saveProfile = async (event: FormEvent) => {
    event.preventDefault();
    setProfileBusy(true);
    setProfileError(null);
    setProfileMessage(null);

    try {
      await authApi.updateProfile(userName.trim(), displayName.trim());
      await refresh();
      setProfileMessage(t('settings.profileSaved'));
    } catch {
      setProfileError(t('settings.profileFailed'));
    } finally {
      setProfileBusy(false);
    }
  };

  const changePassword = async (event: FormEvent) => {
    event.preventDefault();
    setPasswordBusy(true);
    setPasswordError(null);
    setPasswordMessage(null);

    try {
      await authApi.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setPasswordMessage(t('settings.passwordChanged'));
    } catch {
      setPasswordError(t('settings.passwordFailed'));
    } finally {
      setPasswordBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="card modal" onMouseDown={(event) => event.stopPropagation()}>
        <h2>{t('settings.title')}</h2>

        <form className="settings-section" onSubmit={saveProfile}>
          <h3>{t('settings.profileTitle')}</h3>

          <label className="field">
            <span>{t('settings.userName')}</span>
            <input
              value={userName}
              onChange={(event) => setUserName(event.target.value)}
              autoComplete="username"
              required
              minLength={3}
            />
          </label>

          <label className="field">
            <span>{t('settings.displayName')}</span>
            <input value={displayName} onChange={(event) => setDisplayName(event.target.value)} />
          </label>

          {profileError && <div className="alert alert-error">{profileError}</div>}
          {profileMessage && <div className="alert alert-success">{profileMessage}</div>}

          <button className="button button-primary" type="submit" disabled={profileBusy}>
            {profileBusy ? t('settings.saving') : t('settings.saveProfile')}
          </button>
        </form>

        <form className="settings-section" onSubmit={changePassword}>
          <h3>{t('settings.passwordTitle')}</h3>

          <label className="field">
            <span>{t('settings.currentPassword')}</span>
            <input
              type="password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              autoComplete="current-password"
              required
            />
          </label>

          <label className="field">
            <span>{t('settings.newPassword')}</span>
            <input
              type="password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              autoComplete="new-password"
              required
              minLength={6}
            />
          </label>

          {passwordError && <div className="alert alert-error">{passwordError}</div>}
          {passwordMessage && <div className="alert alert-success">{passwordMessage}</div>}

          <button className="button button-primary" type="submit" disabled={passwordBusy}>
            {passwordBusy ? t('settings.saving') : t('settings.changePassword')}
          </button>
        </form>

        <div className="row">
          <button className="button button-ghost" type="button" onClick={onClose}>
            {t('settings.close')}
          </button>
        </div>
      </div>
    </div>
  );
}
