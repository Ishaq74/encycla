import React, { useEffect, useState } from 'react';
import type { PublicRoomState } from '../shared/types';

interface TikTokControlProps {
  roomCode: string | null;
}

interface CreatedRoomResponse {
  roomCode: string;
  controlToken: string;
  stageUrl: string;
  controlUrl: string;
}

const TOKEN_PREFIX = 'encycla.tiktok.control.';

export const TikTokControl: React.FC<TikTokControlProps> = ({ roomCode: initialRoomCode }) => {
  const [roomCode, setRoomCode] = useState(initialRoomCode ?? '');
  const [creatorPassword, setCreatorPassword] = useState('');
  const [tiktokUsername, setTiktokUsername] = useState('');
  const [controlToken, setControlToken] = useState('');
  const [tokenInput, setTokenInput] = useState('');
  const [snapshot, setSnapshot] = useState<PublicRoomState | null>(null);
  const [timerMs, setTimerMs] = useState(15_000);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!initialRoomCode) return;
    const saved = window.sessionStorage.getItem(`${TOKEN_PREFIX}${initialRoomCode}`);
    if (saved) {
      setControlToken(saved);
      setTokenInput(saved);
    }
  }, [initialRoomCode]);

  useEffect(() => {
    if (!roomCode || !controlToken) return;

    let cancelled = false;
    const refresh = async () => {
      try {
        const response = await fetch(`/api/tiktok/rooms/${encodeURIComponent(roomCode)}/control`, {
          headers: { authorization: `Bearer ${controlToken}` },
          cache: 'no-store',
        });
        const payload = (await response.json()) as
          PublicRoomState | { error?: { message?: string } };
        if (!response.ok) {
          throw new Error(
            'error' in payload
              ? (payload.error?.message ?? 'Jeton de contrôle invalide.')
              : 'Contrôle inaccessible.',
          );
        }
        if (!cancelled) {
          setSnapshot(payload as PublicRoomState);
          setError(null);
        }
      } catch (reason) {
        if (!cancelled) {
          setError(reason instanceof Error ? reason.message : 'Contrôle inaccessible.');
        }
      }
    };

    void refresh();
    const poll = window.setInterval(() => void refresh(), 1500);
    return () => {
      cancelled = true;
      window.clearInterval(poll);
    };
  }, [roomCode, controlToken]);

  const createRoom = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch('/api/tiktok/rooms', {
        method: 'POST',
        headers: {
          authorization: `Bearer ${creatorPassword}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ mode: 'CLASSIC', timerMs, tiktokUsername }),
      });
      const payload = (await response.json()) as
        CreatedRoomResponse | { error?: { message?: string } };
      if (!response.ok) {
        throw new Error(
          'error' in payload
            ? (payload.error?.message ?? 'Impossible de créer la room.')
            : 'Impossible de créer la room.',
        );
      }
      const created = payload as CreatedRoomResponse;
      window.sessionStorage.setItem(`${TOKEN_PREFIX}${created.roomCode}`, created.controlToken);
      window.location.assign(created.controlUrl);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Impossible de créer la room.');
      setBusy(false);
    }
  };

  const saveToken = (event: React.FormEvent) => {
    event.preventDefault();
    const cleaned = tokenInput.trim();
    if (!cleaned) {
      setError('Saisis le jeton de contrôle fourni à la création de la room.');
      return;
    }
    window.sessionStorage.setItem(`${TOKEN_PREFIX}${roomCode}`, cleaned);
    setControlToken(cleaned);
    setNotice('Jeton enregistré pour cette session.');
    setError(null);
  };

  const runAction = async (action: 'start' | 'pause' | 'resume' | 'skip' | 'close') => {
    if (!controlToken || !roomCode) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch(`/api/tiktok/rooms/${encodeURIComponent(roomCode)}/control`, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${controlToken}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ action }),
      });
      const payload = (await response.json()) as PublicRoomState | { error?: { message?: string } };
      if (!response.ok) {
        throw new Error(
          'error' in payload ? (payload.error?.message ?? 'Action refusée.') : 'Action refusée.',
        );
      }
      setSnapshot(payload as PublicRoomState);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Action refusée.');
    } finally {
      setBusy(false);
    }
  };

  const stageUrl = roomCode ? `/?mode=stage&room=${encodeURIComponent(roomCode)}` : null;

  if (!initialRoomCode) {
    return (
      <main className="min-h-screen bg-slate-950 text-slate-50 flex justify-center px-4 py-8">
        <div className="w-full max-w-md">
          <p className="text-xs uppercase tracking-[0.3em] text-sky-300">Encycla MindMaze</p>
          <h1 className="mt-2 text-3xl font-black">Préparer un TikTok LIVE</h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-400">
            Crée une room, puis ouvre son Stage public. Le mot de passe demandé ici est le secret
            dédié <code>TIKTOK_CONTROL_PASSWORD</code> configuré sur le serveur, pas le jeton admin
            général.
          </p>
          <form
            onSubmit={createRoom}
            className="mt-6 space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-4"
          >
            <label className="block text-sm font-semibold">
              Mot de passe de création
              <input
                type="password"
                value={creatorPassword}
                onChange={(event) => setCreatorPassword(event.target.value)}
                autoComplete="current-password"
                required
                className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-3 text-base outline-none focus:border-sky-400"
                placeholder="Mot de passe configuré sur le serveur"
              />
            </label>
            <label className="block text-sm font-semibold">
              Nom TikTok du compte LIVE
              <input
                type="text"
                value={tiktokUsername}
                onChange={(event) => setTiktokUsername(event.target.value)}
                autoComplete="username"
                required
                maxLength={25}
                className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-3 text-base outline-none focus:border-sky-400"
                placeholder="@toncompte"
              />
            </label>
            <label className="block text-sm font-semibold">
              Durée de réponse
              <select
                value={timerMs}
                onChange={(event) => setTimerMs(Number(event.target.value))}
                className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-3 text-base outline-none focus:border-sky-400"
              >
                <option value={10_000}>10 secondes</option>
                <option value={15_000}>15 secondes</option>
                <option value={20_000}>20 secondes</option>
                <option value={25_000}>25 secondes</option>
                <option value={30_000}>30 secondes</option>
              </select>
            </label>
            <button
              type="submit"
              disabled={busy || !creatorPassword.trim() || !tiktokUsername.trim()}
              className="w-full rounded-xl bg-sky-400 px-4 py-3 font-bold text-slate-950 disabled:opacity-40"
            >
              {busy ? 'Création…' : 'Créer une room CLASSIC'}
            </button>
          </form>
          <p className="mt-4 text-xs leading-relaxed text-slate-500">
            Le Stage est public en lecture seule. Le jeton Control est conservé dans la session du
            navigateur et n’est jamais ajouté à l’adresse web.
          </p>
          {error ? (
            <p className="mt-4 rounded-xl bg-rose-950/60 p-3 text-sm text-rose-200">{error}</p>
          ) : null}
        </div>
      </main>
    );
  }

  if (!controlToken) {
    return (
      <main className="min-h-screen bg-slate-950 text-slate-50 flex justify-center px-4 py-8">
        <div className="w-full max-w-md">
          <p className="text-xs uppercase tracking-[0.3em] text-sky-300">Encycla MindMaze</p>
          <h1 className="mt-2 text-3xl font-black">Contrôle de la room</h1>
          <p className="mt-2 text-sm text-slate-400">Room {roomCode}</p>
          <form
            onSubmit={saveToken}
            className="mt-6 space-y-3 rounded-2xl border border-slate-800 bg-slate-900 p-4"
          >
            <label className="block text-sm font-semibold">
              Jeton Control
              <input
                type="password"
                value={tokenInput}
                onChange={(event) => setTokenInput(event.target.value)}
                autoComplete="off"
                required
                className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-3 text-base outline-none focus:border-sky-400"
                placeholder="ctl_…"
              />
            </label>
            <button className="w-full rounded-xl bg-sky-400 px-4 py-3 font-bold text-slate-950">
              Déverrouiller le contrôle
            </button>
          </form>
          {error ? (
            <p className="mt-4 rounded-xl bg-rose-950/60 p-3 text-sm text-rose-200">{error}</p>
          ) : null}
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-50 flex justify-center px-4 py-6">
      <div className="w-full max-w-md space-y-4">
        <header className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-sky-300">Encycla MindMaze</p>
            <h1 className="mt-1 text-2xl font-black">Console LIVE</h1>
            <p className="mt-1 text-sm text-slate-400">Room {roomCode}</p>
          </div>
          <a
            href={stageUrl ?? '#'}
            target="_blank"
            rel="noreferrer"
            className="rounded-lg border border-slate-700 px-3 py-2 text-sm font-semibold"
          >
            Ouvrir le Stage ↗
          </a>
        </header>

        <section className="grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-3">
            <p className="text-xs uppercase tracking-wide text-slate-500">Phase</p>
            <p className="mt-1 text-lg font-bold">{snapshot?.phase ?? 'Connexion…'}</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-3">
            <p className="text-xs uppercase tracking-wide text-slate-500">Joueurs</p>
            <p className="mt-1 text-lg font-bold">{snapshot?.players.length ?? '—'}/100</p>
          </div>
        </section>

        <section className="rounded-xl border border-slate-800 bg-slate-900 p-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold">Connexion au chat TikTok</h2>
            <span className={snapshot?.tiktokConnected ? 'text-emerald-300' : 'text-amber-300'}>
              {snapshot?.tiktokConnected ? 'CONNECTÉ' : 'HORS LIGNE'}
            </span>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">
            {snapshot?.tiktokConnected
              ? 'Le chat est connecté. Les spectateurs peuvent répondre A, B, C ou D.'
              : 'Le connecteur TikTok serveur n’est pas connecté. Le démarrage restera bloqué tant que le chat n’est pas disponible.'}
          </p>
        </section>

        <section className="grid grid-cols-2 gap-3">
          <button
            type="button"
            disabled={busy || !snapshot?.tiktokConnected || snapshot.phase !== 'LOBBY'}
            onClick={() => void runAction('start')}
            className="rounded-xl bg-emerald-400 px-4 py-4 font-black text-slate-950 disabled:opacity-35"
          >
            Démarrer
          </button>
          <button
            type="button"
            disabled={
              busy ||
              !snapshot ||
              snapshot.phase === 'LOBBY' ||
              snapshot.phase === 'MATCH_OVER' ||
              snapshot.phase === 'CLOSED' ||
              snapshot.phase === 'PAUSED'
            }
            onClick={() => void runAction('pause')}
            className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-4 font-bold disabled:opacity-35"
          >
            Pause
          </button>
          <button
            type="button"
            disabled={busy || snapshot?.phase !== 'PAUSED' || !snapshot.tiktokConnected}
            onClick={() => void runAction('resume')}
            className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-4 font-bold disabled:opacity-35"
          >
            Reprendre
          </button>
          <button
            type="button"
            disabled={
              busy ||
              !snapshot ||
              !['QUESTION', 'ARTICLE', 'LEVEL_COMPLETE'].includes(snapshot.phase)
            }
            onClick={() => void runAction('skip')}
            className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-4 font-bold disabled:opacity-35"
          >
            Passer
          </button>
        </section>

        <button
          type="button"
          disabled={busy || !snapshot || snapshot.phase === 'CLOSED'}
          onClick={() => {
            if (window.confirm('Fermer définitivement cette room ?')) void runAction('close');
          }}
          className="w-full rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 font-semibold text-rose-200 disabled:opacity-35"
        >
          Fermer la room
        </button>

        {notice ? (
          <p className="rounded-xl bg-emerald-950/50 p-3 text-sm text-emerald-200">{notice}</p>
        ) : null}
        {error ? (
          <p className="rounded-xl bg-rose-950/60 p-3 text-sm text-rose-200">{error}</p>
        ) : null}

        {snapshot?.players.length ? (
          <section className="rounded-xl border border-slate-800 bg-slate-900 p-4">
            <h2 className="font-bold">Classement en direct</h2>
            {snapshot.players
              .slice()
              .sort((a, b) => b.score - a.score)
              .slice(0, 10)
              .map((player, index) => (
                <div key={player.id} className="mt-2 flex items-center justify-between text-sm">
                  <span>
                    {index + 1}. {player.displayName}
                  </span>
                  <span className="font-semibold tabular-nums">
                    {player.score.toLocaleString('fr-FR')}
                  </span>
                </div>
              ))}
          </section>
        ) : null}
      </div>
    </main>
  );
};
