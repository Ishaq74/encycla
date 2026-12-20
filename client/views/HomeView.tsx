import { useEffect, useRef, useState } from 'react';
import { PlaySetupModal, type PlayIntent } from '../components/game/PlaySetupModal';
import { Banner } from '../components/ui/Banner';
import { Button } from '../components/ui/Button';
import { VoiceSettingsPanel, VoiceSuggestion } from '../components/game/Voice';
import { Modal } from '../components/ui/Modal';
import { errorMessage, translate, useTranslation } from '../i18n';
import { unlockAudio } from '../lib/audio';
import { ApiClientError, type Selection } from '../lib/api';
import { ensureSession, gameActions, waitForConnected } from '../lib/realtime';
import { useConfig } from '../lib/useConfig';
import { useGameStore } from '../store/gameStore';
import { useSessionStore } from '../store/sessionStore';
import { useUiStore } from '../store/uiStore';
import type { GameMode } from '../../shared/types';

const PSEUDO_PATTERN = /^[\p{L}\p{M}\p{N} _-]+$/u;

const PLAYER_AVATARS = ['🦁', '🦊', '🐼', '🦉', '🐙', '🦄', '🐸', '🐝', '🦋', '🐢', '🦜', '🐬'];

export function validatePseudoInput(value: string): string | null {
  const trimmed = value.normalize('NFKC').trim().replace(/\s+/g, ' ');
  const length = [...trimmed].length;
  if (length < 2 || length > 24) return translate('pseudo.length');
  if (!PSEUDO_PATTERN.test(trimmed)) return translate('pseudo.chars');
  return null;
}

interface PendingAction {
  intent: PlayIntent;
  mode: GameMode;
}

export function HomeView() {
  const { t, language } = useTranslation();
  const savedPseudo = useSessionStore((state) => state.savedPseudo);
  const savedAvatar = useSessionStore((state) => state.savedAvatar);
  const existingSession = useSessionStore((state) => state.session);
  const setPseudoStored = useSessionStore((state) => state.setPseudo);
  const setAvatarStored = useSessionStore((state) => state.setAvatar);
  const connection = useGameStore((state) => state.connection);
  const setScreen = useUiStore((state) => state.setScreen);
  const prefilledCode = useUiStore((state) => state.prefilledCode);
  const setPrefilledCode = useUiStore((state) => state.setPrefilledCode);
  const { config, failed, loading, reload } = useConfig();

  const [pseudo, setPseudo] = useState(() => savedPseudo || `Joueur-${Math.floor(1000 + Math.random() * 9000)}`);
  const [avatar, setAvatar] = useState(savedAvatar);
  const [pseudoError, setPseudoError] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [joinOpen, setJoinOpen] = useState(prefilledCode !== '');
  const [code, setCode] = useState(prefilledCode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pseudoRef = useRef<HTMLInputElement>(null);

  // An invite link (?mode=join&code=XXXXXX) opens the join dialog with the code filled in.
  useEffect(() => {
    if (prefilledCode) {
      setCode(prefilledCode);
      setJoinOpen(true);
      setPrefilledCode('');
    }
  }, [prefilledCode, setPrefilledCode]);

  const classicAvailable = config
    ? config.categories.some((entry) => entry.questionCount > 0)
    : true;

  /** Validates the pseudo, creates the session, waits for the socket, then runs the action. */
  async function withSession(action: () => Promise<void>): Promise<boolean> {
    const problem = validatePseudoInput(pseudo);
    if (problem) {
      setPseudoError(problem);
      pseudoRef.current?.focus();
      return false;
    }
    setPseudoError(null);
    setBusy(true);
    setError(null);
    unlockAudio();
    try {
      const normalized = pseudo.normalize('NFKC').trim().replace(/\s+/g, ' ');
      await ensureSession(normalized, avatar);
      setPseudoStored(normalized);
      setAvatarStored(avatar);
      await waitForConnected();
      await action();
      return true;
    } catch (caught) {
      const codeValue = caught instanceof ApiClientError ? caught.code : 'INTERNAL_ERROR';
      setError(
        codeValue === 'NETWORK_ERROR' ? errorMessage('INTERNAL_ERROR') : errorMessage(codeValue),
      );
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function confirmSetup(selection: Selection, maxPlayers?: number): Promise<void> {
    if (!pending) return;
    const intent = pending.intent;
    const ok = await withSession(async () => {
      if (intent === 'solo') await gameActions.startSolo(selection);
      else if (intent === 'queue' || intent === 'duel') await gameActions.joinQueue(selection);
      else await gameActions.createRoom(selection, maxPlayers);
    });
    if (ok) setPending(null);
  }

  async function confirmJoin(): Promise<void> {
    const ok = await withSession(() => gameActions.joinRoom(code));
    if (ok) setJoinOpen(false);
  }

  const sessionPreparing = busy || connection === 'connecting';
  const multiplayerUnavailable = Boolean(existingSession && connection !== 'connected');

  return (
    <main className="expedition-home mx-auto w-full max-w-[1320px] px-4 pb-12 pt-5 sm:px-6 lg:px-10 lg:pt-8">
      <section className="expedition-hero relative overflow-hidden">
        <div className="expedition-hero-art" aria-hidden="true">
          <div className="expedition-orbit orbit-one" />
          <div className="expedition-orbit orbit-two" />
          <div className="expedition-compass">
            <span>N</span>
            <i>✦</i>
            <span>S</span>
          </div>
          <div className="expedition-horizon" />
        </div>
        <div className="expedition-hero-copy">
          <p className="expedition-eyebrow">
            <span className="expedition-live-dot" /> {t('app.tagline')}
          </p>

          <h1 className="expedition-title">
            <span lang="en" dir="ltr">
              {t('app.title')}
            </span>
          </h1>
          <p className="expedition-intro">{t('home.intro')}</p>
          <div className="expedition-hero-actions">
            <Button
              size="lg"
              className="expedition-primary"
              disabled={sessionPreparing || failed || !classicAvailable}
              onClick={() => {
                setError(null);
                setPending({ intent: 'solo', mode: 'CLASSIC' });
              }}
            >
              {sessionPreparing ? t('common.preparing') : t('home.soloClassic')}{' '}
              <span aria-hidden="true">↗</span>
            </Button>
            <button
              type="button"
              className="expedition-text-link"
              onClick={() => {
                setError(null);
                setPending({ intent: 'solo', mode: 'SUBJECT' });
              }}
            >
              {t('home.soloSubject')} <span aria-hidden="true">→</span>
            </button>
          </div>
          <div className="expedition-meta">
            <span>✦ {t('common.lives')} · 3</span>
            {config ? (
              <span>
                {config.categories.reduce((sum, entry) => sum + entry.questionCount, 0)}{' '}
                {t('home.questionsCount', {
                  count: config.categories.reduce((sum, entry) => sum + entry.questionCount, 0),
                }).replace(/^\d+\s*/, '')}
              </span>
            ) : null}
          </div>
        </div>
        <div className="expedition-hero-seal" aria-hidden="true">
          <span>ENCYCLA</span>
          <b>✧</b>
          <small>EXPLORER · EST. MMXXIV</small>
        </div>
      </section>

      {failed ? (
        <Banner
          variant="error"
          action={
            <Button size="sm" variant="secondary" onClick={reload}>
              {t('common.retry')}
            </Button>
          }
        >
          {t('home.serverUnreachable', { detail: errorMessage('INTERNAL_ERROR') })}
        </Banner>
      ) : null}
      {!loading && !failed && !classicAvailable ? (
        <Banner variant="warning">{t('home.noQuestions')}</Banner>
      ) : null}
      {error && !pending && !joinOpen ? (
        <p role="alert" className="mt-4 text-sm text-danger">
          {error}
        </p>
      ) : null}

      <section className="expedition-player-card expedition-identity-card">
        <div className="expedition-identity-heading">
          <div>
            <h2>{t('home.pseudo')}</h2>
          </div>
          <span className="expedition-identity-preview" aria-hidden="true">
            {avatar}
          </span>
        </div>
        <label className="sr-only" htmlFor="pseudo">
          {t('home.pseudo')}
        </label>
        <input
          id="pseudo"
          ref={pseudoRef}
          value={pseudo}
          maxLength={24}
          dir="auto"
          autoComplete="nickname"
          placeholder={t('home.pseudoPlaceholder')}
          onChange={(event) => {
            setPseudo(event.target.value);
            if (pseudoError) setPseudoError(null);
          }}
          aria-invalid={pseudoError ? true : undefined}
          aria-describedby={pseudoError ? 'pseudo-error' : undefined}
          className="expedition-name-input"
        />
        {pseudoError ? (
          <p id="pseudo-error" role="alert" className="mt-1 text-sm text-danger">
            {pseudoError}
          </p>
        ) : null}
        <div className="expedition-avatar-picker" role="group" aria-label={t('home.chooseAvatar')}>
          {PLAYER_AVATARS.map((choice) => (
            <button
              key={choice}
              type="button"
              aria-label={choice}
              aria-pressed={avatar === choice}
              className={avatar === choice ? 'is-selected' : ''}
              onClick={() => {
                setAvatar(choice);
                setAvatarStored(choice);
              }}
            >
              {choice}
            </button>
          ))}
        </div>
        <div className="expedition-utility-actions">
          <button
            type="button"
            onClick={() => {
              setError(null);
              setJoinOpen(true);
            }}
          >
            ⌁ {t('home.joinWithCode')}
          </button>
          <button type="button" onClick={() => setScreen('leaderboard')}>
            ♜ {t('home.leaderboard')}
          </button>
        </div>
        <details data-testid="voice-details">
          <summary>{t('voice.settings')}</summary>
          <VoiceSettingsPanel language={language} />
        </details>
        <VoiceSuggestion />
      </section>

      <section className="expedition-paths" aria-label="Modes de jeu">
        <div className="expedition-mode-grid">
          <button
            type="button"
            className="expedition-mode-card mode-subject"
            disabled={sessionPreparing || failed}
            onClick={() => {
              setError(null);
              setPending({ intent: 'solo', mode: 'SUBJECT' });
            }}
          >
            <span className="mode-symbol">⌖</span>
            <strong>{t('home.soloSubject')}</strong>
            <span>{t('mode.SUBJECT.desc')}</span>
            <i aria-hidden="true">↗</i>
          </button>
          <button
            type="button"
            className="expedition-mode-card mode-duel"
            disabled={sessionPreparing || failed || multiplayerUnavailable}
            title={multiplayerUnavailable ? t('home.onlineRequiresConnection') : undefined}
            onClick={() => {
              setError(null);
              setPending({ intent: 'duel', mode: 'CONTEST' });
            }}
          >
            <span className="mode-symbol">⚔</span>
            <strong>{t('home.duel')}</strong>
            <span>{t('mode.CONTEST.desc')}</span>
            <i aria-hidden="true">↗</i>
          </button>
          <button
            type="button"
            className="expedition-mode-card mode-online"
            disabled={sessionPreparing || failed || multiplayerUnavailable}
            title={multiplayerUnavailable ? t('home.onlineRequiresConnection') : undefined}
            onClick={() => {
              setError(null);
              setPending({ intent: 'queue', mode: 'CLASSIC' });
            }}
          >
            <span className="mode-symbol">♧</span>
            <strong>{t('home.playOnline')}</strong>
            <span>{t('home.playOnlineDesc')}</span>
            <i aria-hidden="true">↗</i>
          </button>
          <button
            type="button"
            className="expedition-mode-card mode-private"
            disabled={sessionPreparing || failed || multiplayerUnavailable}
            title={multiplayerUnavailable ? t('home.onlineRequiresConnection') : undefined}
            onClick={() => {
              setError(null);
              setPending({ intent: 'private', mode: 'CLASSIC' });
            }}
          >
            <span className="mode-symbol">⌘</span>
            <strong>{t('home.createPrivate')}</strong>
            <span>{t('home.joinWithCode')}</span>
            <i aria-hidden="true">↗</i>
          </button>
        </div>
      </section>

      {pending ? (
        <PlaySetupModal
          key={`${pending.intent}-${pending.mode}`}
          open
          intent={pending.intent}
          initialMode={pending.mode}
          config={config}
          busy={busy}
          error={error}
          onClose={() => {
            setPending(null);
            setError(null);
          }}
          onConfirm={(selection, maxPlayers) => void confirmSetup(selection, maxPlayers)}
        />
      ) : null}

      <Modal title={t('home.joinWithCode')} open={joinOpen} onClose={() => setJoinOpen(false)}>
        <form
          className="expedition-join-form space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (code.length === 6 && !busy) void confirmJoin();
          }}
        >
          <label htmlFor="join-pseudo" className="label block">
            {t('home.pseudo')}
          </label>
          <input
            id="join-pseudo"
            value={pseudo}
            maxLength={24}
            autoComplete="nickname"
            onChange={(event) => {
              setPseudo(event.target.value);
              if (pseudoError) setPseudoError(null);
            }}
            aria-invalid={pseudoError ? true : undefined}
            className="expedition-name-input"
          />
          {pseudoError ? (
            <p role="alert" className="text-sm text-danger">
              {pseudoError}
            </p>
          ) : null}
          <label htmlFor="room-code" className="label block">
            {t('home.roomCode')}
          </label>
          <input
            id="room-code"
            value={code}
            maxLength={6}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            onChange={(event) =>
              setCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
            }
            dir="ltr"
            className="expedition-name-input text-center font-mono text-2xl tracking-[0.2em]"
          />
          {error ? (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setJoinOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" loading={busy} disabled={code.length !== 6}>
              {t('home.join')}
            </Button>
          </div>
        </form>
      </Modal>
    </main>
  );
}
