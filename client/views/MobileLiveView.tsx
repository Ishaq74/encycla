import { useEffect, useState, type FormEvent } from 'react';
import { LANGUAGES, LANGUAGE_NAMES, isLanguage, type Language } from '../../shared/languages';
import type { Difficulty, PublicRoomState } from '../../shared/types';
import { Narrator, VoiceNotice, VoiceSettingsPanel } from '../components/game/Voice';
import { Banner } from '../components/ui/Banner';
import { Button } from '../components/ui/Button';
import { CheckIcon } from '../components/ui/Icons';
import { ImageFrame } from '../components/ui/ImageFrame';
import { Logo } from '../components/ui/Logo';
import { Modal } from '../components/ui/Modal';
import { Term, TextWithTerm } from '../components/ui/Term';
import { LanguageSwitcher } from '../i18n/LanguageSwitcher';
import {
  contentAttributes,
  errorMessage,
  labelFor,
  useTranslation,
  type MessageKey,
} from '../i18n';
import {
  ApiClientError,
  adminApi,
  type TikTokRoomCreated,
  type TikTokStatusView,
} from '../lib/api';
import { OPTION_LETTERS, formatSeconds, truncate } from '../lib/format';
import { latestAnswers } from '../lib/liveAnswers';
import { useConfig } from '../lib/useConfig';
import { useVoiceStore } from '../lib/speech';
import { useRemaining } from '../lib/useRemaining';
import { useRoomFeed } from '../lib/useRoomFeed';
import { useWakeLock } from '../lib/useWakeLock';
import { overlayEndTitle } from './OverlayView';

const DIFFICULTIES: Difficulty[] = ['Novice', 'Adventurer', 'Wizard'];
const TIMERS = [10, 15, 20, 25, 30];
const HANDLE = /^@?[A-Za-z0-9._]{2,24}$/;
const FIELD =
  'min-h-[52px] w-full rounded-md border border-line-strong bg-bg px-3 text-base text-ink';

function rememberRoom(room: TikTokRoomCreated): void {
  const url = new URL(window.location.href);
  url.searchParams.set('mode', 'mobile-live');
  url.searchParams.set('room', room.roomCode);
  url.hash = `token=${room.controlToken}&overlay=${room.overlayToken}`;
  window.history.replaceState(window.history.state, '', url);
}

function forgetRoom(): void {
  const url = new URL(window.location.href);
  url.searchParams.delete('room');
  url.hash = '';
  window.history.replaceState(window.history.state, '', url);
}

function Leaders({ room, limit }: { room: PublicRoomState; limit: number }) {
  const { t } = useTranslation();
  const rows = [...room.players]
    .sort((a, b) => b.score - a.score || a.joinedAt - b.joinedAt)
    .slice(0, limit);
  return (
    <section aria-labelledby="mobile-live-top">
      <h2 id="mobile-live-top" className="label mb-1">
        {t('overlay.top', { count: limit })}
      </h2>
      {rows.length === 0 ? (
        <p className="text-sm text-ink-2">{t('overlay.waitingFirst')}</p>
      ) : (
        <ol className="space-y-0.5 text-base">
          {rows.map((player, index) => (
            <li key={player.id} className="flex items-center gap-2">
              <span className="tabular w-5 text-end text-ink-2">{index + 1}.</span>
              <bdi className="min-w-0 flex-1 truncate">{truncate(player.displayName)}</bdi>
              <span className="tabular font-mono font-bold">{player.score}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function LastAnswers({ room }: { room: PublicRoomState }) {
  const { t } = useTranslation();
  const rows = latestAnswers(room, 5);
  return (
    <section aria-labelledby="mobile-live-last" data-testid="mobile-live-last-answers">
      <h2 id="mobile-live-last" className="label mb-1">
        {t('mobileLive.lastAnswers')}
      </h2>
      {rows.length === 0 ? (
        <p className="text-sm text-ink-2">{t('mobileLive.noAnswers')}</p>
      ) : (
        <ol className="space-y-0.5 text-base">
          {rows.map((row) => (
            <li key={row.playerId} className="flex items-center gap-2">
              <bdi className="min-w-0 flex-1 truncate">{truncate(row.name)}</bdi>
              {row.letter ? (
                <span className={row.correct ? 'font-bold text-success' : 'font-bold text-ink-2'}>
                  {row.letter}
                </span>
              ) : (
                <span className="text-ink-2">{t('mobileLive.locked')}</span>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function Stage({ room, remaining }: { room: PublicRoomState; remaining: number | null }) {
  const { t } = useTranslation();
  const phase = room.phase === 'PAUSED' ? room.pausedFrom : room.phase;
  const question = phase === 'QUESTION' ? room.question : null;
  const reveal = room.reveal;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2" data-testid="mobile-live-stage">
      {phase === 'LOBBY' ? (
        <div className="flex flex-1 flex-col justify-center gap-3 text-center">
          <p className="text-2xl font-bold">{t('overlay.join')}</p>
          <p className="text-ink-2">{t('overlay.soon')}</p>
          <p className="text-sm text-ink-2">{t('mobileLive.shareHint')}</p>
        </div>
      ) : null}

      {phase === 'COUNTDOWN' ? (
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <p className="tabular font-mono text-8xl font-bold leading-none text-accent">
            {formatSeconds(remaining ?? 3000)}
          </p>
          <p className="mt-2 text-xl">{t('countdown.getReady')}</p>
        </div>
      ) : null}

      {phase === 'QUESTION' && question ? (
        <>
          <ImageFrame
            image={question.image}
            language={room.language}
            className="min-h-0 w-full flex-[1.4]"
          />
          <div className="flex items-start justify-between gap-3">
            <h1
              className="min-w-0 text-xl font-bold leading-tight"
              {...contentAttributes(room.language)}
            >
              {question.questionText}
            </h1>
            <span
              className="tabular shrink-0 font-mono text-4xl font-bold leading-none text-accent"
              role="timer"
            >
              {remaining === null ? '' : formatSeconds(remaining)}
            </span>
          </div>
          <ol className="grid gap-1.5">
            {question.options.map((option, index) => (
              <li
                key={index}
                className="flex items-center gap-3 rounded-md border border-line bg-surface px-3 py-2 text-lg"
              >
                <span
                  dir="ltr"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm bg-accent text-base font-bold text-on-accent"
                >
                  {OPTION_LETTERS[index]}
                </span>
                <span className="min-w-0" {...contentAttributes(room.language)}>
                  <Term text={option} form={question.optionForms?.[index]} />
                </span>
              </li>
            ))}
          </ol>
        </>
      ) : null}

      {phase === 'REVEAL' && reveal ? (
        <>
          <ol className="grid gap-1.5">
            {reveal.options.map((option, index) => {
              const correct = index === reveal.correctIndex;
              return (
                <li
                  key={index}
                  className={`flex items-center gap-3 rounded-md border px-3 py-2 text-lg ${
                    correct
                      ? 'border-success bg-success text-on-accent'
                      : 'border-line bg-surface text-ink-2 opacity-70'
                  }`}
                >
                  <span dir="ltr" className="font-bold">
                    {OPTION_LETTERS[index]}
                  </span>
                  <span className="min-w-0 flex-1" {...contentAttributes(room.language)}>
                    <Term text={option} form={reveal.optionForms?.[index]} />
                  </span>
                  {correct ? <CheckIcon width={22} height={22} /> : null}
                </li>
              );
            })}
          </ol>
          <p className="line-clamp-3 text-base text-ink-2" {...contentAttributes(room.language)}>
            <TextWithTerm
              text={reveal.explanation}
              term={reveal.subject}
              form={reveal.subjectForm}
            />
          </p>
        </>
      ) : null}

      {phase === 'ARTICLE' && reveal ? (
        <>
          <ImageFrame
            image={reveal.image}
            language={room.language}
            className="min-h-0 w-full flex-1"
          />
          <h1 className="text-xl font-bold" {...contentAttributes(reveal.textLanguage)}>
            {reveal.articleTitle}
          </h1>
          <p
            className="line-clamp-4 text-base text-ink-2"
            {...contentAttributes(reveal.textLanguage)}
          >
            {reveal.articleBody}
          </p>
          <p className="text-sm text-ink-2">
            {t('overlay.nextQuestion', { seconds: formatSeconds(remaining ?? 8000) })}
          </p>
        </>
      ) : null}

      {phase === 'LEVEL_COMPLETE' ? (
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <p className="text-3xl font-bold">{t('overlay.levelComplete', { level: room.level })}</p>
          <p className="mt-2 text-lg text-ink-2">
            {t('level.next', { seconds: formatSeconds(remaining ?? 0) })}
          </p>
        </div>
      ) : null}

      {phase === 'MATCH_OVER' ? (
        <div className="flex flex-1 flex-col justify-center gap-3 text-center">
          <p className="text-3xl font-bold">{overlayEndTitle(room)}</p>
          <p className="text-lg text-ink-2">{t('overlay.thanks')}</p>
        </div>
      ) : null}

      {phase !== 'COUNTDOWN' && phase !== 'LOBBY' ? (
        <div className="grid grid-cols-2 gap-3 border-t border-line pt-2">
          <Leaders room={room} limit={5} />
          <LastAnswers room={room} />
        </div>
      ) : phase === 'LOBBY' ? (
        <Leaders room={room} limit={5} />
      ) : null}
    </div>
  );
}

function VoiceToggleLarge({ language }: { language: Language }) {
  const { t } = useTranslation();
  const enabled = useVoiceStore((state) => state.settings.enabled);
  const supported = useVoiceStore((state) => state.supported);
  if (!supported) return null;
  return (
    <Button
      variant="secondary"
      data-testid="voice-toggle"
      aria-pressed={enabled}
      aria-label={enabled ? t('mobileLive.voiceOn') : t('mobileLive.voiceOff')}
      onClick={() => {
        const store = useVoiceStore.getState();
        store.toggle();
        if (!enabled) store.unlock(language);
      }}
    >
      {enabled ? t('mobileLive.voiceOn') : t('mobileLive.voiceOff')}
    </Button>
  );
}

function UnlockForm({
  token,
  setToken,
  busy,
  onUnlock,
}: {
  token: string;
  setToken: (value: string) => void;
  busy: boolean;
  onUnlock: () => void;
}) {
  const { t } = useTranslation();
  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (token.trim()) onUnlock();
      }}
    >
      <div>
        <label htmlFor="admin-token" className="label mb-1 block">
          {t('admin.token')}
        </label>
        <input
          id="admin-token"
          type="password"
          autoComplete="off"
          spellCheck={false}
          value={token}
          onChange={(event) => setToken(event.target.value)}
          className={FIELD}
        />
        <p className="mt-1 text-sm text-ink-2">{t('admin.tokenHint')}</p>
      </div>
      <Button type="submit" size="lg" block disabled={!token.trim() || busy}>
        {t('admin.unlock')}
      </Button>
    </form>
  );
}

export function MobileLiveView({
  roomCode: initialRoomCode,
  token: initialControlToken,
}: {
  roomCode: string;
  token: string;
  overlayToken?: string;
}) {
  const { t, language: interfaceLanguage } = useTranslation();
  const { config } = useConfig();
  const [adminToken, setAdminToken] = useState('');
  const [status, setStatus] = useState<TikTokStatusView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [roomTokens, setRoomTokens] = useState<{ code: string; control: string } | null>(
    initialRoomCode && initialControlToken
      ? { code: initialRoomCode, control: initialControlToken }
      : null,
  );
  const [live, setLive] = useState('');
  const [mode, setMode] = useState<'CLASSIC' | 'SUBJECT'>('CLASSIC');
  const [questionLanguage, setQuestionLanguage] = useState<Language>(interfaceLanguage);
  const [category, setCategory] = useState('');
  const [difficulty, setDifficulty] = useState<Difficulty>('Novice');
  const [timer, setTimer] = useState(15);
  const [controlsOpen, setControlsOpen] = useState(true);
  const [confirm, setConfirm] = useState<'skip' | 'close' | null>(null);
  const [viewer, setViewer] = useState('viewer_1');
  const [sent, setSent] = useState<string | null>(null);

  const feed = useRoomFeed('control', roomTokens?.code ?? '', roomTokens?.control ?? '');
  const remaining = useRemaining(feed.room, feed.clockOffset);
  useWakeLock(status !== null);

  useEffect(() => {
    document.body.classList.add('mobile-live-root');
    return () => document.body.classList.remove('mobile-live-root');
  }, []);

  function fail(caught: unknown): void {
    if (caught instanceof ApiClientError && (caught.status === 401 || caught.status === 403)) {
      setError(t('admin.badToken'));
    } else if (caught instanceof ApiClientError && caught.code === 'ROOM_IN_PROGRESS') {
      setError(t('admin.roomOpen'));
    } else {
      setError(errorMessage(caught instanceof ApiClientError ? caught.code : undefined));
    }
  }

  async function guarded(action: () => Promise<void>): Promise<void> {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (caught) {
      fail(caught);
    } finally {
      setBusy(false);
    }
  }

  const refresh = () =>
    guarded(async () => {
      const next = await adminApi.tiktokStatus(adminToken.trim());
      setStatus(next);
      if (!live && next.liveUsername) setLive(`@${next.liveUsername}`);
    });

  const categories = config?.categories ?? [];
  const enabledIn = (entry: (typeof categories)[number]): boolean =>
    entry.languages?.[questionLanguage]?.subjectEnabled ?? entry.subjectEnabled;
  const liveOk = live.trim() === '' ? status?.liveUsername != null : HANDLE.test(live.trim());
  const canCreate =
    liveOk && (mode !== 'SUBJECT' || categories.some((e) => e.value === category && enabledIn(e)));

  function connect(event: FormEvent): void {
    event.preventDefault();
    if (!canCreate || busy) return;
    void guarded(async () => {
      const created = await adminApi.createTikTokRoom(adminToken.trim(), {
        mode,
        category: mode === 'SUBJECT' ? category : null,
        difficulty: mode === 'SUBJECT' ? difficulty : null,
        language: questionLanguage,
        timerMs: timer * 1000,
        ...(live.trim() ? { liveUsername: live.trim() } : {}),
      });
      rememberRoom(created);
      setRoomTokens({ code: created.roomCode, control: created.controlToken });
      setStatus(await adminApi.tiktokStatus(adminToken.trim()));
      setControlsOpen(true);
    });
  }

  const closeFromAdmin = (code: string) =>
    guarded(async () => {
      await adminApi.closeRoom(adminToken.trim(), code);
      setRoomTokens(null);
      forgetRoom();
      setStatus(await adminApi.tiktokStatus(adminToken.trim()));
    });

  async function run(event: string, payload?: unknown): Promise<void> {
    setError(null);
    try {
      await feed.emit(event, payload);
    } catch (caught) {
      setError(errorMessage(caught instanceof ApiClientError ? caught.code : undefined));
    }
  }

  const say = (letter: string) =>
    guarded(async () => {
      await adminApi.simulateChat(adminToken.trim(), { uniqueId: viewer.trim(), comment: letter });
      setSent(t('admin.simSent', { name: viewer.trim(), letter }));
    });

  const room = roomTokens ? feed.room : null;
  const phase = room ? (room.phase === 'PAUSED' ? room.pausedFrom : room.phase) : null;
  const paused = room?.phase === 'PAUSED';
  const can = (name: string): boolean => feed.capabilities.includes(name);
  const openElsewhere = Boolean(status?.activeRoomCode && !roomTokens && status.activeRoomCode);
  const unlocked = status !== null;

  return (
    <main className="mobile-live" data-testid="mobile-live-root">
      <header className="flex shrink-0 flex-wrap items-center gap-2 px-3 pt-2">
        <Logo height={28} tagline={false} />
        {room ? (
          <h1 className="sr-only">{t('mobileLive.title')}</h1>
        ) : (
          <h1 className="min-w-0 flex-1 text-lg leading-tight">{t('mobileLive.title')}</h1>
        )}
        {room ? <span className="min-w-0 flex-1" aria-hidden="true" /> : null}
        {room ? (
          <span
            dir="ltr"
            className="rounded-pill border border-ink/20 px-2 py-0.5 font-mono text-sm tracking-wider"
          >
            {room.roomCode}
          </span>
        ) : null}
        {room ? (
          <span
            className={`rounded-pill px-2 py-0.5 text-xs font-bold ${
              room.tiktokConnected ? 'bg-success text-on-accent' : 'bg-warning text-on-accent'
            }`}
          >
            {room.tiktokConnected ? t('control.live') : t('control.chatOffline')}
          </span>
        ) : null}
        {room?.phase === 'PAUSED' ? (
          <span className="rounded-pill bg-warning px-2 py-0.5 text-xs font-bold text-on-accent">
            {t('overlay.paused')}
          </span>
        ) : null}
        {!room ? <LanguageSwitcher /> : null}
      </header>

      {error ? (
        <div className="px-3 pt-2">
          <Banner variant="error">{error}</Banner>
        </div>
      ) : null}

      {!unlocked ? (
        <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-3 py-4">
          <p className="text-ink-2">{t('mobileLive.shareHint')}</p>
          <UnlockForm
            token={adminToken}
            setToken={setAdminToken}
            busy={busy}
            onUnlock={() => void refresh()}
          />
        </div>
      ) : null}

      {unlocked && status && !status.enabled ? (
        <div className="px-3 py-4">
          <Banner variant="warning">{t('admin.disabled')}</Banner>
        </div>
      ) : null}

      {unlocked && status?.enabled && !room && !openElsewhere ? (
        <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-3 py-3">
          <section>
            <h2 className="mb-2 text-lg font-bold">{t('admin.status')}</h2>
            <div className="flex flex-wrap gap-2 text-sm" data-testid="tiktok-status">
              <span
                className={`rounded-pill px-3 py-1 font-bold ${
                  status.connected ? 'bg-success text-on-accent' : 'bg-warning text-on-accent'
                }`}
              >
                {status.connected ? t('control.live') : t('control.chatOffline')}
              </span>
              <span className="rounded-pill border border-line-strong px-3 py-1" dir="ltr">
                {status.liveUsername ? `@${status.liveUsername}` : t('admin.noLive')}
              </span>
              {status.simulated ? (
                <span className="rounded-pill border border-accent px-3 py-1">
                  {t('admin.simulated')}
                </span>
              ) : null}
            </div>
          </section>
          <form className="grid gap-3" onSubmit={connect}>
            <h2 className="text-lg font-bold">{t('mobileLive.setup')}</h2>
            <div>
              <label htmlFor="live-username" className="label mb-1 block">
                {t('admin.live')}
              </label>
              <input
                id="live-username"
                dir="ltr"
                placeholder={t('admin.livePlaceholder')}
                autoComplete="off"
                value={live}
                onChange={(event) => setLive(event.target.value)}
                aria-invalid={!liveOk}
                className={FIELD}
              />
              <p className="mt-1 text-sm text-ink-2">{t('admin.liveHint')}</p>
            </div>
            <fieldset className="space-y-2">
              <legend className="label mb-1">{t('setup.mode')}</legend>
              {(['CLASSIC', 'SUBJECT'] as const).map((value) => (
                <label
                  key={value}
                  className="flex min-h-[52px] cursor-pointer items-center gap-3 rounded-md border border-line px-3 py-2 has-[:checked]:border-accent"
                >
                  <input
                    type="radio"
                    name="mobile-live-mode"
                    value={value}
                    checked={mode === value}
                    onChange={() => setMode(value)}
                    className="h-4 w-4 accent-[var(--accent)]"
                  />
                  <span>{t(`mode.${value}.desc` as MessageKey)}</span>
                </label>
              ))}
            </fieldset>
            <div>
              <label htmlFor="mobile-live-language" className="label mb-1 block">
                {t('setup.questionLanguage')}
              </label>
              <select
                id="mobile-live-language"
                value={questionLanguage}
                onChange={(event) => {
                  if (isLanguage(event.target.value)) setQuestionLanguage(event.target.value);
                }}
                className={FIELD}
              >
                {LANGUAGES.map((code) => (
                  <option key={code} value={code} lang={code}>
                    {LANGUAGE_NAMES[code]}
                  </option>
                ))}
              </select>
            </div>
            {mode === 'SUBJECT' ? (
              <>
                <div>
                  <label htmlFor="admin-category" className="label mb-1 block">
                    {t('setup.category')}
                  </label>
                  <select
                    id="admin-category"
                    value={category}
                    onChange={(event) => setCategory(event.target.value)}
                    className={FIELD}
                  >
                    <option value="">{t('setup.chooseCategory')}</option>
                    {categories.map((entry) => (
                      <option key={entry.value} value={entry.value} disabled={!enabledIn(entry)}>
                        {labelFor('category', entry.value)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="admin-difficulty" className="label mb-1 block">
                    {t('setup.difficulty')}
                  </label>
                  <select
                    id="admin-difficulty"
                    value={difficulty}
                    onChange={(event) => setDifficulty(event.target.value as Difficulty)}
                    className={FIELD}
                  >
                    {DIFFICULTIES.map((value) => (
                      <option key={value} value={value}>
                        {labelFor('difficulty', value)}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            ) : null}
            <div>
              <label htmlFor="admin-timer" className="label mb-1 block">
                {t('admin.timer')}
              </label>
              <select
                id="admin-timer"
                value={timer}
                onChange={(event) => setTimer(Number(event.target.value))}
                className={FIELD}
              >
                {TIMERS.map((value) => (
                  <option key={value} value={value}>
                    {value} s
                  </option>
                ))}
              </select>
            </div>
            <Button type="submit" size="lg" block disabled={!canCreate || busy}>
              {t('mobileLive.connect')}
            </Button>
          </form>
        </div>
      ) : null}

      {unlocked && openElsewhere ? (
        <div className="flex flex-1 flex-col gap-3 px-3 py-4">
          <p className="text-ink-2">{t('admin.roomElsewhere')}</p>
          <Button
            variant="danger"
            size="lg"
            block
            disabled={busy}
            onClick={() => void closeFromAdmin(status!.activeRoomCode!)}
          >
            {t('admin.closeRoom')}
          </Button>
        </div>
      ) : null}

      {room ? (
        <>
          {room && !room.tiktokConnected ? (
            <p className="px-3 text-sm font-bold text-warning">{t('overlay.chatReconnecting')}</p>
          ) : null}
          {feed.status === 'ended' ? (
            <div className="px-3 py-2">
              <Banner variant="info">{t('control.ended')}</Banner>
            </div>
          ) : null}
          {feed.status === 'unavailable' ? (
            <div className="px-3 py-2">
              <Banner variant="error">{t('control.unavailable')}</Banner>
            </div>
          ) : null}
          <div className="flex min-h-0 flex-1 flex-col px-3 pb-2">
            <VoiceNotice language={room.language} overlay />
            <Stage room={room} remaining={remaining} />
            <Narrator room={room} clockOffset={feed.clockOffset} />
          </div>
        </>
      ) : null}

      {room && !controlsOpen ? (
        <div className="shrink-0 px-3 pb-3">
          <Button
            variant="ghost"
            size="md"
            block
            data-testid="mobile-live-show-controls"
            onClick={() => setControlsOpen(true)}
          >
            {t('mobileLive.showControls')}
          </Button>
        </div>
      ) : null}

      {room && controlsOpen ? (
        <section
          className="mobile-live-controls shrink-0 space-y-3 border-t border-line bg-surface px-3 py-3"
          data-testid="mobile-live-controls"
          aria-label={t('mobileLive.controls')}
        >
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="success"
              size="lg"
              disabled={phase !== 'LOBBY' || !room.tiktokConnected || !can('start')}
              onClick={() => void run('GAME_START')}
            >
              {t('control.start')}
            </Button>
            {paused ? (
              <Button size="lg" disabled={!can('resume')} onClick={() => void run('HOST_RESUME')}>
                {t('common.resume')}
              </Button>
            ) : (
              <Button
                variant="secondary"
                size="lg"
                disabled={
                  !can('pause') ||
                  !['QUESTION', 'REVEAL', 'ARTICLE', 'LEVEL_COMPLETE'].includes(room.phase)
                }
                onClick={() => void run('HOST_PAUSE')}
              >
                {t('common.pause')}
              </Button>
            )}
            <Button
              variant="secondary"
              size="lg"
              disabled={
                !can('skip') || !['QUESTION', 'ARTICLE', 'LEVEL_COMPLETE'].includes(room.phase)
              }
              onClick={() =>
                room.phase === 'QUESTION' ? setConfirm('skip') : void run('HOST_SKIP')
              }
            >
              {t('control.skip')}
            </Button>
            <Button
              variant="danger"
              size="lg"
              disabled={!can('close')}
              onClick={() => setConfirm('close')}
            >
              {t('control.close')}
            </Button>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm text-ink-2">{t('voice.title')}</span>
            <VoiceToggleLarge language={room.language} />
          </div>
          <details>
            <summary className="cursor-pointer text-sm font-semibold">
              {t('voice.settings')}
            </summary>
            <div className="mt-2">
              <VoiceSettingsPanel language={room.language} hint={t('voice.consoleHint')} />
            </div>
          </details>
          {status?.simulated ? (
            <div>
              <h2 className="label mb-2">{t('admin.simTitle')}</h2>
              <div className="flex flex-wrap items-end gap-2">
                <div className="min-w-[8rem] flex-1">
                  <label htmlFor="sim-viewer" className="label mb-1 block">
                    {t('admin.simViewer')}
                  </label>
                  <input
                    id="sim-viewer"
                    dir="ltr"
                    value={viewer}
                    onChange={(event) => setViewer(event.target.value)}
                    className={FIELD}
                  />
                </div>
                {OPTION_LETTERS.map((letter) => (
                  <Button
                    key={letter}
                    variant="secondary"
                    disabled={busy || !/^[A-Za-z0-9._]{2,24}$/.test(viewer.trim())}
                    onClick={() => void say(letter)}
                    aria-label={t('admin.simSay', { letter })}
                  >
                    {letter}
                  </Button>
                ))}
              </div>
              {sent ? (
                <p className="mt-2 text-sm" role="status">
                  {sent}
                </p>
              ) : null}
            </div>
          ) : null}
          <Button
            variant="ghost"
            size="lg"
            block
            data-testid="mobile-live-hide-controls"
            onClick={() => setControlsOpen(false)}
          >
            {t('mobileLive.hideControls')}
          </Button>
        </section>
      ) : null}

      <Modal
        title={confirm === 'close' ? t('control.closeTitle') : t('control.skipTitle')}
        open={confirm !== null}
        onClose={() => setConfirm(null)}
      >
        <p className="mb-4 text-ink-2">
          {confirm === 'close' ? t('control.closeBody') : t('control.skipBody')}
        </p>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirm(null)}>
            {t('common.cancel')}
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              const action = confirm;
              setConfirm(null);
              if (action === 'close') {
                void (async () => {
                  await run('HOST_CLOSE');
                  setRoomTokens(null);
                  forgetRoom();
                  setStatus((current) =>
                    current ? { ...current, activeRoomCode: null } : current,
                  );
                  if (adminToken.trim()) {
                    try {
                      setStatus(await adminApi.tiktokStatus(adminToken.trim()));
                    } catch {
                      /* unlock still valid; status can be refreshed */
                    }
                  }
                })();
              } else {
                void run('HOST_SKIP');
              }
            }}
          >
            {t('common.confirm')}
          </Button>
        </div>
      </Modal>
    </main>
  );
}
