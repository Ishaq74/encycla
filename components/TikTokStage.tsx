import React, { useEffect, useMemo, useState } from 'react';
import type { PublicRoomState } from '../shared/types';

interface TikTokStageProps {
  roomCode: string;
}

function formatTime(seconds: number): string {
  return `${Math.floor(seconds / 60)
    .toString()
    .padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`;
}

export const TikTokStage: React.FC<TikTokStageProps> = ({ roomCode }) => {
  const [snapshot, setSnapshot] = useState<PublicRoomState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [serverOffset, setServerOffset] = useState(0);
  const [clientNow, setClientNow] = useState(Date.now());

  useEffect(() => {
    let cancelled = false;

    const refresh = async () => {
      try {
        const response = await fetch(`/api/tiktok/rooms/${encodeURIComponent(roomCode)}/stage`, {
          cache: 'no-store',
        });
        if (!response.ok) {
          throw new Error(
            response.status === 404
              ? 'Cette room est introuvable ou terminée.'
              : 'Connexion au jeu impossible.',
          );
        }
        const data = (await response.json()) as PublicRoomState;
        if (!cancelled) {
          setSnapshot(data);
          setServerOffset(data.serverNow - Date.now());
          setError(null);
        }
      } catch (reason) {
        if (!cancelled) {
          setError(reason instanceof Error ? reason.message : 'Connexion au jeu impossible.');
        }
      }
    };

    void refresh();
    const poll = window.setInterval(() => void refresh(), 1000);
    const clock = window.setInterval(() => setClientNow(Date.now()), 250);

    return () => {
      cancelled = true;
      window.clearInterval(poll);
      window.clearInterval(clock);
    };
  }, [roomCode]);

  const secondsRemaining = useMemo(() => {
    if (!snapshot) return null;
    if (snapshot.phase === 'PAUSED') {
      return snapshot.remainingMs === null ? null : Math.ceil(snapshot.remainingMs / 1000);
    }
    if (snapshot.phaseEndsAt === null) return null;
    return Math.max(0, Math.ceil((snapshot.phaseEndsAt - (clientNow + serverOffset)) / 1000));
  }, [snapshot, clientNow, serverOffset]);

  const players = useMemo(
    () => [...(snapshot?.players ?? [])].sort((a, b) => b.score - a.score).slice(0, 10),
    [snapshot?.players],
  );

  const question = snapshot?.question;
  const reveal = snapshot?.reveal;
  const showQuestion = snapshot?.phase === 'QUESTION' && question !== null;
  const showReveal = Boolean(
    reveal && ['REVEAL', 'ARTICLE', 'LEVEL_COMPLETE', 'MATCH_OVER'].includes(snapshot?.phase ?? ''),
  );

  return (
    <main className="min-h-screen bg-slate-950 text-slate-50 flex justify-center px-3 py-4">
      <div className="w-full max-w-[460px] min-h-[calc(100dvh-2rem)] flex flex-col gap-3">
        <header className="flex items-center justify-between border-b border-slate-700 pb-3">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-sky-300">Encycla MindMaze</p>
            <h1 className="text-xl font-bold">LIVE • {roomCode}</h1>
          </div>
          <div className="text-right">
            <p className="text-xs text-slate-400">Spectateurs joueurs</p>
            <p className="text-2xl font-bold tabular-nums">{snapshot?.players.length ?? 0}/100</p>
          </div>
        </header>

        {error ? (
          <section className="rounded-2xl border border-rose-500/40 bg-rose-950/60 p-5 text-rose-100">
            <h2 className="font-semibold">Connexion interrompue</h2>
            <p className="mt-2 text-sm">{error}</p>
          </section>
        ) : null}

        {snapshot?.phase === 'LOBBY' ? (
          <section className="flex-1 rounded-2xl border border-slate-700 bg-slate-900 p-6 flex flex-col items-center justify-center text-center">
            <p className="text-xs uppercase tracking-[0.25em] text-sky-300">Bienvenue</p>
            <h2 className="mt-3 text-3xl font-bold">Jouez avec le LIVE</h2>
            <p className="mt-4 text-slate-300">
              Répondez A, B, C ou D dans les commentaires TikTok.
            </p>
            <p className="mt-8 text-sm text-slate-500">
              {snapshot.tiktokConnected ? 'Chat connecté' : 'Chat TikTok non connecté'}
            </p>
          </section>
        ) : null}

        {snapshot?.phase === 'COUNTDOWN' ? (
          <section className="flex-1 rounded-2xl border border-slate-700 bg-slate-900 p-6 flex flex-col items-center justify-center text-center">
            <p className="text-sm uppercase tracking-[0.25em] text-sky-300">La partie commence</p>
            <p className="mt-6 text-8xl font-black tabular-nums">{secondsRemaining ?? 3}</p>
          </section>
        ) : null}

        {showQuestion && question ? (
          <section className="flex-1 flex flex-col gap-3">
            <div className="flex items-center justify-between rounded-xl bg-slate-900 px-4 py-3">
              <div>
                <p className="text-xs uppercase tracking-wide text-slate-400">
                  Niveau {snapshot?.level}/{snapshot?.totalLevels} • Question{' '}
                  {snapshot?.questionIndex + 1}/{snapshot?.questionsPerLevel}
                </p>
                <p className="text-sm font-semibold">Répondez dans le chat TikTok</p>
              </div>
              <div className="text-3xl font-black tabular-nums text-amber-300">
                {secondsRemaining === null ? '--' : secondsRemaining}
              </div>
            </div>

            {question.image ? (
              <div className="overflow-hidden rounded-2xl border border-slate-700 bg-slate-900">
                <img
                  src={question.image.url}
                  alt={question.image.alt}
                  className="max-h-[34dvh] w-full object-contain"
                />
              </div>
            ) : null}

            <div className="rounded-2xl border border-slate-700 bg-slate-900 p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-sky-300">{question.subject}</p>
              <h2 className="mt-2 text-xl font-bold leading-tight">{question.questionText}</h2>
            </div>

            <div className="grid grid-cols-1 gap-2">
              {question.options.map((option, index) => (
                <div
                  key={`${question.id}-${index}`}
                  className="flex min-h-[54px] items-center gap-3 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-400 text-lg font-black text-slate-950">
                    {String.fromCharCode(65 + index)}
                  </span>
                  <span className="text-base font-medium leading-snug">{option}</span>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {showReveal && reveal ? (
          <section className="flex-1 flex flex-col gap-3">
            <div className="rounded-2xl border border-emerald-500/40 bg-emerald-950/50 p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-emerald-300">Bonne réponse</p>
              <h2 className="mt-2 text-2xl font-black">
                {String.fromCharCode(65 + reveal.correctIndex)} —{' '}
                {reveal.options[reveal.correctIndex]}
              </h2>
              <p className="mt-2 text-sm text-emerald-50">{reveal.explanation}</p>
            </div>
            <article className="rounded-2xl border border-slate-700 bg-slate-900 p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-sky-300">Encycla</p>
              <h3 className="mt-2 text-xl font-bold">{reveal.articleTitle}</h3>
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-300">
                {reveal.articleBody}
              </p>
            </article>
          </section>
        ) : null}

        {snapshot?.phase === 'PAUSED' ? (
          <section className="flex-1 rounded-2xl border border-amber-500/40 bg-amber-950/40 p-6 flex flex-col items-center justify-center text-center">
            <h2 className="text-3xl font-black">PAUSE</h2>
            <p className="mt-2 text-slate-300">Le jeu reprendra bientôt.</p>
          </section>
        ) : null}

        {snapshot?.phase === 'MATCH_OVER' ? (
          <section className="flex-1 rounded-2xl border border-slate-700 bg-slate-900 p-5">
            <p className="text-xs uppercase tracking-[0.2em] text-sky-300">Fin de partie</p>
            <h2 className="mt-2 text-3xl font-black">Classement final</h2>
            {players.map((player, index) => (
              <div
                key={player.id}
                className="mt-3 flex items-center justify-between rounded-lg bg-slate-800 px-3 py-2"
              >
                <span className="font-semibold">
                  {index + 1}. {player.displayName}
                </span>
                <span className="font-bold tabular-nums">
                  {player.score.toLocaleString('fr-FR')}
                </span>
              </div>
            ))}
          </section>
        ) : null}

        {snapshot?.phase !== 'MATCH_OVER' && players.length > 0 ? (
          <aside className="rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-2">
            <div className="flex items-center justify-between text-xs uppercase tracking-wide text-slate-400">
              <span>Top 5</span>
              <span>{snapshot?.tiktokConnected ? 'Chat connecté' : 'Chat hors ligne'}</span>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1">
              {players.slice(0, 5).map((player, index) => (
                <div key={player.id} className="flex justify-between gap-2 text-xs">
                  <span className="truncate text-slate-300">
                    {index + 1}. {player.displayName}
                  </span>
                  <span className="font-semibold tabular-nums">{player.score}</span>
                </div>
              ))}
            </div>
          </aside>
        ) : null}

        <footer className="pb-2 text-center text-[10px] uppercase tracking-[0.25em] text-slate-600">
          encycla • partage d’écran vertical
        </footer>
      </div>
    </main>
  );
};
