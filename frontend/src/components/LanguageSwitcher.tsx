import { useTranslation } from 'react-i18next';

const languages = [
  { code: 'en', label: 'EN' },
  { code: 'uk', label: 'UK' }
];

export default function LanguageSwitcher() {
  const { i18n } = useTranslation();

  return (
    <div className="lang-switch" role="group" aria-label="Language">
      {languages.map((language) => (
        <button
          key={language.code}
          type="button"
          className={i18n.language.startsWith(language.code) ? 'active' : ''}
          onClick={() => void i18n.changeLanguage(language.code)}
        >
          {language.label}
        </button>
      ))}
    </div>
  );
}
