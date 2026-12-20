import { useId } from 'react';
import { LANGUAGES, isLanguage } from '../../shared/languages';
import { useTranslation } from './index';

function CircleFlag({ code }: { code: 'fr' | 'en' | 'ar' }) {
  const clipId = useId();
  return (
    <svg
      viewBox="0 0 32 32"
      width="24"
      height="24"
      aria-hidden="true"
      className="language-circle-flag"
    >
      <defs>
        <clipPath id={clipId}>
          <circle cx="16" cy="16" r="15" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        {code === 'fr' ? (
          <>
            <path fill="#fff" d="M0 0h32v32H0z" />
            <path fill="#1b3f8b" d="M0 0h11v32H0z" />
            <path fill="#ed2939" d="M21 0h11v32H21z" />
          </>
        ) : code === 'en' ? (
          <>
            <path fill="#17356b" d="M0 0h32v32H0z" />
            <path stroke="#fff" strokeWidth="8" d="M-2 0 34 32M34 0-2 32" />
            <path stroke="#c8102e" strokeWidth="3" d="M-2 0 34 32M34 0-2 32" />
            <path stroke="#fff" strokeWidth="11" d="M16 0v32M0 16h32" />
            <path stroke="#c8102e" strokeWidth="6" d="M16 0v32M0 16h32" />
          </>
        ) : (
          <>
            <path fill="#087a45" d="M0 0h32v32H0z" />
            <path fill="#fff" d="M5 13h21v2H5z" />
            <path fill="#fff" d="M7 18h17v1H7z" />
            <path fill="#fff" d="M8 21h15v1H8z" />
          </>
        )}
      </g>
      <circle cx="16" cy="16" r="15" fill="none" stroke="currentColor" strokeOpacity=".24" />
    </svg>
  );
}

/** Compact, touch-friendly circular language selector. */
export function LanguageSwitcher() {
  const { t, language, setLanguage } = useTranslation();
  return (
    <div
      className="language-switcher"
      data-testid="language-switcher"
      role="group"
      aria-label={t('lang.switcherAria')}
    >
      {LANGUAGES.map((code) => (
        <button
          key={code}
          type="button"
          lang={code}
          aria-label={code === 'fr' ? 'Français' : code === 'en' ? 'English' : 'العربية'}
          aria-pressed={language === code}
          data-testid={`language-${code}`}
          className={language === code ? 'is-selected' : ''}
          onClick={() => {
            if (isLanguage(code)) setLanguage(code);
          }}
        >
          <CircleFlag code={code} />
        </button>
      ))}
    </div>
  );
}
