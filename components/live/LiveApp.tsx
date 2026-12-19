import React, { useEffect, useMemo, useState } from 'react';
import type { PublicRoomState } from '../../shared/types';

interface CreatedLiveRoom {
  roomCode: string;
  controlToken: string;
  stagePath: string;
  state: PublicRoomState;
  chat: { state: string; sampleData: boolean };
}

interface ControlSnapshot {
  state: PublicRoomState;
  chat: { state: string; sampleData: boolean };
}

const CONTROL_KEY_PREFIX = 'encycla.live.control.';
const PHASE_LABELS: Record<string, string> = {
  LOBBY: 'En attente',
  COUNTDOWN: 'Préparation',
  QUESTION: 'Question',
  REVEAL: 'Réponse',
  ARTICLE: 'Article',
  LEVEL_COMPLETE: 'Niveau terminé',
  MATCH_OVER: 'Partie terminée',
  PAUSED: 'En pause',
  CLOSED: 'Partie fermée',
};

function errorMessage(payload: unknown, fallback: string): string {
  if (typeof payload === 'object' && payload !== null) {
    const object = payload as { error?: { message?: unknown }; message?: unknown };
    if (typeof object.error?.message === 'string') return object.error.message;
    if (typeof object.message === 'string') return object.message;
  }
  return fallback;
}

async function readJson<T>(response: Response): Promise<T> {
  const payload = (await response.json().catch(() => null)) as unknown;
  if (!response.ok) {
    throw new Error(errorMessage(payload, `Request failed (${response.status})`));
  }
  return payload as T;
}

function formatTime(seconds: number): string {
  const safe = Math.max(0, seconds);
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, '0')}`;
}

function CreatorPage(): React.ReactElement {
  const [username, setUsername] = useState('');
  const [operatorToken, setOperatorToken] = useState('');
  const [timerMs, setTimerMs] = useState(15000);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (!username.trim() || !operatorToken.trim()) {
      setError('Saisis ton compte TikTok et le jeton opérateur fourni par l’hébergement.');
      return;
    }

    setBusy(true);
    try {
      const response = await fetch('/api/live/rooms', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + operatorToken.trim(),
        },
        body: JSON.stringify({
          tiktokUsername: username.trim().replace(/^@/, ''),
          mode: 'CLASSIC',
          timerMs,
        }),
      });
      const created = await readJson<CreatedLiveRoom>(response);
      // The room token is kept in this browser session only. It is never put
      // in the URL or returned by the public Stage endpoint.
      window.sessionStorage.setItem(
        `${CONTROL_KEY_PREFIX}${created.roomCode}`,
        created.controlToken,
      );
      setOperatorToken('');
      window.location.assign(created.stagePath);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Impossible de créer la partie.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-[100dvh] bg-slate-950 text-slate-100 px-5 py-8 flex items-center justify-center">
      <section className="w-full max-w-lg rounded-3xl border border-slate-700 bg-slate-900 p-6 shadow-2xl">
        <p className="text-xs font-bold uppercase tracking-[0.3em] text-cyan-300">
          Encycla MindMaze
        </p>
        <h1 className="mt-3 font-serif-encycla text-3xl font-bold">Préparer un TikTok LIVE</h1>
        <p className="mt-3 text-sm leading-6 text-slate-300">
          Crée une room, vérifie la connexion du chat, puis diffuse cette page en partage d’écran
          depuis TikTok si cette fonction est disponible sur ton compte.
        </p>

        <form className="mt-7 space-y-5" onSubmit={handleCreate}>
          <label className="block">
            <span className="mb-2 block text-sm font-semibold">Compte TikTok à connecter</span>
            <input
              autoComplete="off"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="@toncompte"
              className="w-full rounded-xl border border-slate-600 bg-slate-800 px-4 py-3 text-base outline-none focus:border-cyan-400"
            />
          </label>

          <label className="block">
            <span className="mb-2 block text-sm font-semibold">Jeton opérateur Encycla</span>
            <input
              autoComplete="off"
              type="password"
              value={operatorToken}
              onChange={(event) => setOperatorToken(event.target.value)}
              placeholder="Fourni dans la configuration du serveur"
              className="w-full rounded-xl border border-slate-600 bg-slate-800 px-4 py-3 text-base outline-none focus:border-cyan-400"
            />
            <span className="mt-2 block text-xs leading-5 text-slate-400">
              Utilisé uniquement pour créer la room. Il n’est ni enregistré dans l’URL ni conservé
              dans le navigateur.
            </span>
          </label>

          <label className="block">
            <span className="mb-2 block text-sm font-semibold">Temps de réponse</span>
            <select
              value={timerMs}
              onChange={(event) => setTimerMs(Number(event.target.value))}
              className="w-full rounded-xl border border-slate-600 bg-slate-800 px-4 py-3 text-base outline-none focus:border-cyan-400"
            >
              {[10000, 15000, 20000, 25000, 30000].map((value) => (
                <option key={value} value={value}>
                  {value / 1000} secondes
                </option>
              ))}
            </select>
          </label>

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-rose-500/40 bg-rose-950/60 p-3 text-sm text-rose-200"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-cyan-400 px-5 py-4 font-extrabold text-slate-950 transition hover:bg-cyan-300 disabled:cursor-wait disabled:opacity-60"
          >
            {busy ? 'Création en cours…' : 'Créer ma room LIVE'}
          </button>
        </form>

        <div className="mt-6 border-t border-slate-700 pt-5 text-xs leading-5 text-slate-400">
          <p>
            Le serveur doit être déployé en HTTPS avec TIKRELAY_API_KEY et ENCYCLA_OPERATOR_TOKEN
            configurés.
          </p>
          <p className="mt-2">Ne colle jamais un cookie TikTok ou un mot de passe TikTok ici.</p>
        </div>
      </section>
    </main>
  );
}

function useLiveRoom(roomCode: string, controlToken: string | null) {
  const [state, setState] = useState<PublicRoomState | null>(null);
  const [chatState, setChatState] = useState('disconnected');
  const [sampleData, setSampleData] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [clockOffset, setClockOffset] = useState(0);
  const [clockNow, setClockNow] = useState(Date.now());

  useEffect(() => {
    let active = true;

    const refresh = async () => {
      try {
        const response = await fetch(`/api/live/rooms/${encodeURIComponent(roomCode)}/state`, {
          cache: 'no-store',
        });
        const payload = await readJson<{ state: PublicRoomState }>(response);
        if (!active) return;

        setState(payload.state);
        setClockOffset(payload.state.serverNow - Date.now());
        setError(null);
      } catch (caught) {
        if (active)
          setError(caught instanceof Error ? caught.message : 'Connexion au serveur perdue.');
      }

      if (controlToken) {
        try {
          const response = await fetch(`/api/live/rooms/${encodeURIComponent(roomCode)}/control`, {
            headers: { Authorization: 'Bearer ' + controlToken },
            cache: 'no-store',
          });
          const payload = await readJson<ControlSnapshot>(response);
          if (!active) return;
          setChatState(payload.chat.state);
          setSampleData(payload.chat.sampleData);
        } catch {
          if (active) {
            setChatState('disconnected');
            setSampleData(false);
          }
        }
      }
    };

    void refresh();
    const poll = window.setInterval(() => void refresh(), 1000);
    const clock = window.setInterval(() => setClockNow(Date.now()), 250);

    return () => {
      active = false;
      window.clearInterval(poll);
      window.clearInterval(clock);
    };
  }, [roomCode, controlToken]);

  const runAction = async (action: 'start' | 'pause' | 'resume' | 'skip' | 'close') => {
    if (!controlToken) return;
    setBusyAction(action);
    try {
      const response = await fetch(`/api/live/rooms/${encodeURIComponent(roomCode)}/actions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + operatorToken.trim(),
        },
        body: JSON.stringify({ action }),
      });
      const payload = await readJson<{ state: PublicRoomState }>(response);
      setState(payload.state);
      setClockOffset(payload.state.serverNow - Date.now());
      setError(null);
      if (action === 'close') {
        window.sessionStorage.removeItem(`${CONTROL_KEY_PREFIX}${roomCode}`);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Action impossible.');
    } finally {
      setBusyAction(null);
    }
  };

  const remainingSeconds =
    state?.phaseEndsAt === null || state?.phaseEndsAt === undefined
      ? null
      : Math.ceil(Math.max(0, state.phaseEndsAt - (clockNow + clockOffset)) / 1000);

  return { state, chatState, sampleData, error, busyAction, remainingSeconds, runAction };
}

function RoomStage({ roomCode }: { roomCode: string }): React.ReactElement {
  const [controlToken] = useState<string | null>(() =>
    window.sessionStorage.getItem(`${CONTROL_KEY_PREFIX}${roomCode}`),
  );
  const [showControls, setShowControls] = useState(false);
  const [copyMessage, setCopyMessage] = useState('');
  const { state, chatState, sampleData, error, busyAction, remainingSeconds, runAction } =
    useLiveRoom(roomCode, controlToken);

  const players = useMemo(
    () => [...(state?.players ?? [])].sort((a, b) => b.score - a.score).slice(0, 5),
    [state?.players],
  );

  const currentQuestion = state?.question;
  const reveal = state?.reveal;
  const isQuestion =
    state?.phase === 'QUESTION' || (state?.phase === 'PAUSED' && state.pausedFrom === 'QUESTION');
  const isReveal = state?.phase === 'REVEAL';
  const isArticle = state?.phase === 'ARTICLE';
  const activeReveal = isReveal || isArticle || state?.phase === 'PAUSED' ? reveal : null;
  const stageQuestion = isQuestion ? currentQuestion : activeReveal;
  const isPaused = state?.phase === 'PAUSED';

  const copyStageLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopyMessage('Lien copié');
    } catch {
      setCopyMessage('Copie non disponible dans ce navigateur');
    }
    window.setTimeout(() => setCopyMessage(''), 2200);
  };

  if (!state) {
    return (
      <main className="min-h-[100dvh] bg-slate-950 text-white flex items-center justify-center px-6 text-center">
        <div>
          <p className="text-cyan-300 text-xs font-bold uppercase tracking-[0.3em]">Encycla LIVE</p>
          <h1 className="mt-4 text-2xl font-bold">Connexion à la partie…</h1>
          {error && <p className="mt-4 text-sm text-rose-300">{error}</p>}
          <a href="/live" className="mt-6 inline-block text-sm text-slate-300 underline">
            Retour à la préparation
          </a>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-[100dvh] bg-[#080f1d] text-slate-50 px-3 pt-[max(12px,env(safe-area-inset-top))] pb-[max(12px,env(safe-area-inset-bottom))]">
      <div className="mx-auto flex min-h-[calc(100dvh-24px)] w-full max-w-[520px] flex-col overflow-hidden rounded-[26px] border border-slate-700/80 bg-slate-900 shadow-2xl">
        <header className="flex items-center justify-between gap-2 border-b border-slate-700 px-4 py-3">
          <div className="min-w-0">
            <p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-300">
              Encycla MindMaze
            </p>
            <p className="mt-1 text-xs text-slate-400">
              ROOM {state.roomCode} · {state.mode}
            </p>
          </div>
          <div
            className={`shrink-0 rounded-full px-3 py-1 text-[10px] font-extrabold uppercase tracking-wide ${state.tiktokConnected ? 'bg-emerald-400/15 text-emerald-300' : 'bg-rose-400/15 text-rose-300'}`}
          >
            {state.tiktokConnected ? 'Chat connecté' : 'Chat hors ligne'}
          </div>
        </header>

        <div className="flex items-center justify-between gap-3 bg-slate-950/60 px-4 py-3">
          <div>
            <p className="text-[10px] uppercase tracking-widest text-slate-400">Progression</p>
            <p className="text-sm font-bold">
              Niveau {state.level}/{state.totalLevels} · Question{' '}
              {Math.min(state.questionIndex + 1, state.questionsPerLevel)}/{state.questionsPerLevel}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[10px] uppercase tracking-widest text-slate-400">
              {PHASE_LABELS[state.phase] ?? state.phase}
            </p>
            <p className="font-mono text-2xl font-black tabular-nums text-cyan-300">
              {remainingSeconds === null ? '—:—' : formatTime(remainingSeconds)}
            </p>
          </div>
        </div>

        <section className="flex flex-1 flex-col gap-3 p-4">
          {error && (
            <div
              className="rounded-xl border border-rose-500/40 bg-rose-950/50 p-2 text-xs text-rose-200"
              role="status"
            >
              {error} · Nouvelle tentative automatique.
            </div>
          )}

          {state.phase === 'LOBBY' && (
            <div className="my-auto rounded-2xl border border-slate-700 bg-slate-800/70 p-6 text-center">
              <p className="text-4xl">🧠</p>
              <h1 className="mt-4 font-serif-encycla text-2xl font-bold">Le quiz va commencer</h1>
              <p className="mt-3 text-sm text-slate-300">
                Préviens tes viewers : commente A, B, C ou D pour jouer.
              </p>
            </div>
          )}

          {state.phase === 'COUNTDOWN' && (
            <div className="my-auto text-center">
              <p className="text-xs font-bold uppercase tracking-[0.3em] text-cyan-300">
                Prépare-toi
              </p>
              <p className="mt-4 font-mono text-8xl font-black">{remainingSeconds ?? 3}</p>
            </div>
          )}

          {stageQuestion && (isQuestion || isReveal || isArticle || isPaused) && (
            <>
              {stageQuestion.image?.url ? (
                <div className="overflow-hidden rounded-2xl border border-slate-700 bg-slate-950">
                  <img
                    src={stageQuestion.image.url}
                    alt={stageQuestion.image.alt}
                    className="max-h-[34dvh] w-full object-contain"
                  />
                </div>
              ) : (
                <div className="flex h-32 items-center justify-center rounded-2xl border border-slate-700 bg-slate-950 text-5xl">
                  🧩
                </div>
              )}
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-cyan-300">
                  {stageQuestion.subject}
                </p>
                <h1 className="mt-2 font-serif-encycla text-xl font-bold leading-snug">
                  {stageQuestion.questionText}
                </h1>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {stageQuestion.options.map((option, index) => {
                  const correct = activeReveal?.correctIndex === index;
                  return (
                    <div
                      key={`${index}-${option}`}
                      className={`min-h-16 rounded-xl border px-3 py-3 text-sm font-bold leading-snug ${correct ? 'border-emerald-300 bg-emerald-400 text-slate-950' : 'border-slate-600 bg-slate-800'}`}
                    >
                      <span className="mr-2 inline-flex h-6 w-6 items-center justify-center rounded-md bg-slate-950/40 text-xs">
                        {String.fromCharCode(65 + index)}
                      </span>
                      {option}
                    </div>
                  );
                })}
              </div>

              {isQuestion && !isPaused && (
                <div className="rounded-xl bg-cyan-400/10 px-4 py-3 text-center">
                  <p className="text-sm font-extrabold tracking-wide text-cyan-200">
                    COMMENTE A · B · C · D
                  </p>
                  <p className="mt-1 text-xs text-slate-300">
                    Une réponse par personne et par question
                  </p>
                </div>
              )}

              {isReveal && reveal && (
                <div className="rounded-xl border border-emerald-400/30 bg-emerald-950/60 p-3">
                  <p className="text-xs font-black uppercase tracking-widest text-emerald-300">
                    Bonne réponse
                  </p>
                  <p className="mt-1 text-lg font-extrabold">
                    {reveal.options[reveal.correctIndex]}
                  </p>
                  <p className="mt-2 text-sm leading-5 text-slate-200">{reveal.explanation}</p>
                </div>
              )}

              {isArticle && reveal && (
                <div className="max-h-40 overflow-y-auto rounded-xl border border-slate-700 bg-slate-800/80 p-3">
                  <h2 className="font-serif-encycla text-lg font-bold">{reveal.articleTitle}</h2>
                  <p className="mt-2 whitespace-pre-line text-xs leading-5 text-slate-200">
                    {reveal.articleBody}
                  </p>
                </div>
              )}

              {isPaused && (
                <div className="rounded-xl border border-amber-400/40 bg-amber-950/60 p-3 text-center text-sm font-bold text-amber-200">
                  Partie en pause — en attente de reprise
                </div>
              )}
            </>
          )}

          {state.phase === 'LEVEL_COMPLETE' && (
            <div className="my-auto text-center">
              <p className="text-5xl">🏆</p>
              <h1 className="mt-3 font-serif-encycla text-3xl font-bold">Niveau terminé</h1>
            </div>
          )}

          {state.phase === 'MATCH_OVER' && (
            <div className="my-auto text-center">
              <p className="text-5xl">🏆</p>
              <h1 className="mt-3 font-serif-encycla text-3xl font-bold">Partie terminée</h1>
              <p className="mt-2 text-sm text-slate-300">Merci d’avoir joué avec Encycla !</p>
            </div>
          )}

          {state.phase === 'CLOSED' && (
            <div className="my-auto text-center">
              <h1 className="font-serif-encycla text-2xl font-bold">LIVE terminé</h1>
            </div>
          )}

          <footer className="mt-auto rounded-2xl border border-slate-700 bg-slate-950/70 p-3">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-black uppercase tracking-[0.24em] text-slate-400">
                Top joueurs
              </p>
              <p className="text-[10px] text-slate-500">
                {state.players.length}/{state.settings.maxPlayers} joueurs
              </p>
            </div>
            {players.length === 0 ? (
              <p className="mt-3 text-xs text-slate-400">
                Les viewers rejoignent en commentant leur première réponse.
              </p>
            ) : (
              <ol className="mt-2 space-y-1">
                {players.map((player, index) => (
                  <li key={player.id} className="flex items-center justify-between text-xs">
                    <span className="min-w-0 truncate">
                      <span className="mr-2 text-slate-500">{index + 1}.</span>
                      {player.displayName}
                    </span>
                    <span className="ml-3 shrink-0 font-mono font-bold text-cyan-300">
                      {player.score.toLocaleString('fr-FR')}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </footer>
        </section>

        <div className="flex items-center justify-between gap-3 border-t border-slate-700 bg-slate-950/90 px-4 py-3">
          <div className="min-w-0 text-[10px] text-slate-400">
            {sampleData
              ? 'Flux de démonstration — votes désactivés'
              : controlToken
                ? `Connecteur : ${chatState}`
                : 'Les spectateurs jouent dans le chat TikTok'}
          </div>
          {controlToken && (
            <button
              type="button"
              onClick={() => setShowControls((value) => !value)}
              className="shrink-0 rounded-lg border border-cyan-400/60 px-3 py-2 text-xs font-bold text-cyan-200"
            >
              {showControls ? 'Masquer contrôles' : 'Contrôles'}
            </button>
          )}
        </div>

        {showControls && controlToken && (
          <section className="border-t border-cyan-500/40 bg-slate-950 p-4">
            <p className="mb-3 text-[10px] font-black uppercase tracking-[0.24em] text-cyan-300">
              Console animateur · ces boutons apparaissent à l’écran quand le panneau est ouvert
            </p>
            <div className="grid grid-cols-2 gap-2">
              {state.phase === 'LOBBY' && (
                <button
                  type="button"
                  disabled={busyAction !== null || !state.tiktokConnected || sampleData}
                  onClick={() => void runAction('start')}
                  className="rounded-xl bg-emerald-400 px-3 py-3 text-sm font-extrabold text-slate-950 disabled:opacity-40"
                >
                  {busyAction === 'start' ? 'Démarrage…' : 'Démarrer'}
                </button>
              )}
              {state.phase === 'PAUSED' ? (
                <button
                  type="button"
                  disabled={busyAction !== null || !state.tiktokConnected || sampleData}
                  onClick={() => void runAction('resume')}
                  className="rounded-xl bg-cyan-400 px-3 py-3 text-sm font-extrabold text-slate-950 disabled:opacity-40"
                >
                  Reprendre
                </button>
              ) : (
                !['LOBBY', 'MATCH_OVER', 'CLOSED'].includes(state.phase) && (
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void runAction('pause')}
                    className="rounded-xl border border-amber-400 px-3 py-3 text-sm font-bold text-amber-200 disabled:opacity-40"
                  >
                    Pause
                  </button>
                )
              )}
              {['QUESTION', 'ARTICLE', 'LEVEL_COMPLETE'].includes(state.phase) && (
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => {
                    if (window.confirm('Passer cette étape ?')) void runAction('skip');
                  }}
                  className="rounded-xl border border-slate-500 px-3 py-3 text-sm font-bold text-slate-200 disabled:opacity-40"
                >
                  Passer
                </button>
              )}
              {!['MATCH_OVER', 'CLOSED'].includes(state.phase) && (
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => {
                    if (window.confirm('Fermer la room LIVE ?')) void runAction('close');
                  }}
                  className="rounded-xl border border-rose-500 px-3 py-3 text-sm font-bold text-rose-200 disabled:opacity-40"
                >
                  Fermer le LIVE
                </button>
              )}
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => void copyStageLink()}
                className="text-xs text-cyan-300 underline"
              >
                Copier le lien du Stage
              </button>
              <span className="text-xs text-slate-400">{copyMessage}</span>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

export const LiveApp: React.FC = () => {
  const path = window.location.pathname.replace(/\/+$/, '');
  if (path === '/live') return <CreatorPage />;

  const parts = path.split('/');
  const roomCode = parts[2] ?? '';
  if (!roomCode) return <CreatorPage />;
  return <RoomStage roomCode={roomCode} />;
};
