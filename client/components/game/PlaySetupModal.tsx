import { useState } from 'react';
import type { ConfigResponse } from '../../../shared/protocol';
import { LANGUAGES, LANGUAGE_NAMES, isLanguage, type Language } from '../../../shared/languages';
import type { Difficulty, GameMode } from '../../../shared/types';
import { labelFor, useTranslation, type MessageKey } from '../../i18n';
import type { Selection } from '../../lib/api';
import { Modal } from '../ui/Modal';

export type PlayIntent = 'solo' | 'queue' | 'private';

const DIFFICULTIES: Difficulty[] = ['Novice', 'Adventurer', 'Wizard'];
const CATEGORY_SYMBOLS: Record<string, string> = { Fauna: '🦋', Flora: '🌿', Flags: '🚩', Birds: '🪶', Trees: '🌳', Insects: '🪲', Mushrooms: '🍄', Architecture: '🏛️', Inventions: '⚙️', 'Arts & Literature': '🎨', Geography: '🌍', 'Space & Astronomy': '🌌', History: '⌛', Mythology: '⚡', Gastronomy: '🍽️', Music: '🎼', Sports: '🏅', Science: '⚗️', 'Dogs & Cats': '🐾', 'Arab & Islamic Monuments': '🕌', 'World Dishes': '🥘', Cities: '🌆', Painters: '🖼️' };

export interface PlaySetupModalProps {
  open: boolean;
  intent: PlayIntent;
  /** Pre-select a mode (e.g. "Solo SUBJECT"). */
  initialMode?: GameMode;
  config: ConfigResponse | null;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (selection: Selection, maxPlayers?: number) => void;
}

const TITLES: Record<PlayIntent, MessageKey> = {
  solo: 'setup.solo',
  queue: 'setup.queue',
  private: 'setup.private',
};

const CONFIRM_LABELS: Record<PlayIntent, MessageKey> = {
  solo: 'setup.startSolo',
  queue: 'setup.startQueue',
  private: 'setup.startPrivate',
};

export function PlaySetupModal({
  open,
  intent,
  initialMode = 'CLASSIC',
  config,
  busy,
  error,
  onClose,
  onConfirm,
}: PlaySetupModalProps) {
  const { t, language: interfaceLanguage } = useTranslation();
  const modes: GameMode[] =
    intent === 'solo' ? ['CLASSIC', 'SUBJECT'] : ['CLASSIC', 'SUBJECT', 'CONTEST'];
  const [mode, setMode] = useState<GameMode>(initialMode);
  const [category, setCategory] = useState<string>('');
  const [difficulty, setDifficulty] = useState<Difficulty>('Novice');
  const [maxPlayers, setMaxPlayers] = useState(8);
  // Questions are shown in the language of the room; it starts as the interface language.
  const [questionLanguage, setQuestionLanguage] = useState<Language>(interfaceLanguage);

  const effectiveMode = modes.includes(mode) ? mode : 'CLASSIC';
  const categories = config?.categories ?? [];
  // A category may have fewer questions in English or Arabic (no name to show, D-108).
  const enabledIn = (entry: (typeof categories)[number]): boolean =>
    entry.languages?.[questionLanguage]?.subjectEnabled ?? entry.subjectEnabled;
  const category_ok = categories.some((entry) => entry.value === category && enabledIn(entry));
  const anySubject = categories.some(enabledIn);
  const canConfirm = effectiveMode !== 'SUBJECT' || category_ok;

  function submit(): void {
    const selection: Selection =
      effectiveMode === 'SUBJECT'
        ? { mode: 'SUBJECT', category, difficulty, language: questionLanguage }
        : { mode: effectiveMode, category: null, difficulty: null, language: questionLanguage };
    onConfirm(
      selection,
      intent === 'private' && effectiveMode !== 'CONTEST' ? maxPlayers : undefined,
    );
  }

  return (
    <Modal title={t(TITLES[intent])} open={open} onClose={onClose}><div className="expedition-setup expedition-setup-atlas">
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (canConfirm && !busy) submit();
        }}
      >
        <fieldset className="expedition-mode-picker">
          <legend className="expedition-setup-heading">{t('setup.mode')}</legend>
          {modes.map((value) => (
            <button key={value} type="button" aria-pressed={effectiveMode === value} onClick={() => setMode(value)} className={`expedition-mode-option ${effectiveMode === value ? 'is-selected' : ''}`}>
              <span className="expedition-mode-glyph" aria-hidden="true">{value === 'CLASSIC' ? '✦' : value === 'SUBJECT' ? '⌖' : '♧'}</span>
              <span><strong>{t(`mode.${value}` as MessageKey)}</strong><small>{t(`mode.${value}.desc` as MessageKey)}</small></span><span className="expedition-option-check" aria-hidden="true">{effectiveMode === value ? '✓' : '＋'}</span>
            </button>
          ))}
        </fieldset>

        <div>
          <p className="expedition-setup-heading mb-2">{t('setup.questionLanguage')}</p>
          <div className="expedition-language-pills" role="group" aria-label={t('setup.questionLanguage')}>
            {LANGUAGES.map((code) => (
              <button key={code} type="button" lang={code} aria-pressed={questionLanguage === code}
                className={questionLanguage === code ? 'is-selected' : ''}
                onClick={() => { if (isLanguage(code)) setQuestionLanguage(code); }}>
                <span aria-hidden="true">{code === 'fr' ? '🇫🇷' : code === 'en' ? '🇬🇧' : '🇸🇦'}</span>
                {LANGUAGE_NAMES[code]}
              </button>
            ))}
          </div>
        </div>

        {effectiveMode === 'SUBJECT' ? (
          <div className="space-y-3">
            <div>
              <p className="expedition-setup-heading mb-3">{t('setup.category')}</p>
              <div id="category" className="expedition-category-grid expedition-destination-grid" role="group" aria-label={t('setup.category')}>
                {categories.map((entry) => {
                  const enabled = enabledIn(entry);
                  const selected = category === entry.value;
                  return (
                    <button key={entry.value} type="button" disabled={!enabled}
                      aria-pressed={selected} onClick={() => setCategory(entry.value)}
                      className={`expedition-category-tile ${selected ? 'is-selected' : ''}`}>
                      <span className="expedition-category-symbol" aria-hidden="true">{CATEGORY_SYMBOLS[entry.value] ?? '✧'}</span>
                      <strong>{labelFor('category', entry.value)}</strong>
                      <span className="expedition-category-state">{enabled ? t('home.questionsCount', { count: entry.questionCount }) : t('common.comingSoon')}{selected ? ' · ✓' : ''}</span>
                    </button>
                  );
                })}
              </div>
              {!anySubject ? (
                <p className="mt-2 text-sm text-ink-2">{t('setup.noSubject')}</p>
              ) : null}
            </div>
            <fieldset className="expedition-difficulty-picker">
              <legend className="expedition-setup-heading mb-3">{t('setup.difficulty')}</legend>
              <div className="grid grid-cols-3 gap-2">
                {DIFFICULTIES.map((value) => (
                  <button key={value} type="button" aria-pressed={difficulty === value} onClick={() => setDifficulty(value)} className={`expedition-difficulty-option ${difficulty === value ? 'is-selected' : ''}`}>{labelFor('difficulty', value)}</button>
                ))}
              </div>
            </fieldset>
          </div>
        ) : null}

        {intent === 'private' && effectiveMode !== 'CONTEST' ? (
          <div>
            <p className="expedition-setup-heading mb-2">{t('setup.maxPlayers')}</p>
            <div className="expedition-player-count" role="group" aria-label={t('setup.maxPlayers')}>
              {[2,3,4,5,6,7,8].map((count) => (
                <button key={count} type="button" aria-pressed={maxPlayers === count}
                  className={maxPlayers === count ? 'is-selected' : ''}
                  onClick={() => setMaxPlayers(count)}>{count}</button>
              ))}
            </div>
          </div>
        ) : null}

        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}

        <div className="expedition-setup-actions">
          <button type="button" className="expedition-back-link" onClick={onClose}>{t('common.cancel')}</button>
          <button type="submit" className="expedition-launch-button" disabled={!canConfirm || busy}>{busy ? t('common.preparing') : t(CONFIRM_LABELS[intent])}<span aria-hidden="true"> ↗</span></button>
        </div>
      </form></div>
    </Modal>
  );
}
