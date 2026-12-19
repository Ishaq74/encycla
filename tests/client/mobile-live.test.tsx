// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pinLanguage } from './language';
import { FakeSocket, fakeIo } from './fakeSocket';
import { QUESTION, REVEAL, player, room } from './fixtures';

vi.mock('socket.io-client', () => ({ io: fakeIo }));

const { MobileLiveView } = await import('../../client/views/MobileLiveView');

pinLanguage('en');

type Call = { url: string; init: RequestInit | undefined };

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function feed(): FakeSocket {
  const socket = FakeSocket.last();
  act(() => socket.serverEmit('connect'));
  return socket;
}

describe('MobileLiveView (phone-first TikTok live)', () => {
  let calls: Call[];
  let status: Record<string, unknown>;
  let wakeRequests: number;
  const replaceState = vi.fn();

  beforeEach(() => {
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'visible',
    });
    calls = [];
    wakeRequests = 0;
    replaceState.mockReset();
    FakeSocket.instances = [];
    status = {
      enabled: true,
      simulated: true,
      connected: true,
      liveUsername: 'demo',
      activeRoomCode: null,
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push({ url, init });
        if (url === '/api/config') {
          return json({
            protocolVersion: 1,
            categories: [
              {
                value: 'Dogs & Cats',
                subjectEnabled: true,
                languages: { en: { subjectEnabled: true }, fr: { subjectEnabled: true } },
              },
            ],
          });
        }
        const auth = (init?.headers as Record<string, string> | undefined)?.Authorization;
        if (auth !== 'Bearer good-token') {
          return json({ error: { code: 'FORBIDDEN', message: 'no' } }, 403);
        }
        if (url === '/api/admin/tiktok') return json(status);
        if (url === '/api/tiktok/rooms') {
          status = { ...status, activeRoomCode: 'ABC234', liveUsername: 'any.live' };
          return json(
            {
              roomCode: 'ABC234',
              liveUsername: 'any.live',
              connected: true,
              overlayToken: 'ovl_x',
              controlToken: 'ctl_y',
            },
            201,
          );
        }
        if (url === '/api/admin/tiktok/chat') return new Response(null, { status: 202 });
        if (url.startsWith('/api/admin/rooms/')) {
          status = { ...status, activeRoomCode: null };
          return new Response(null, { status: 204 });
        }
        return json({ error: { code: 'INTERNAL_ERROR' } }, 500);
      }),
    );
    vi.stubGlobal('navigator', {
      ...navigator,
      wakeLock: {
        request: vi.fn(async () => {
          wakeRequests += 1;
          return { released: false, release: async () => undefined };
        }),
      },
    });
    vi.spyOn(window.history, 'replaceState').mockImplementation(replaceState);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  async function unlock(): Promise<void> {
    render(<MobileLiveView roomCode="" token="" />);
    fireEvent.change(screen.getByLabelText('Admin token'), { target: { value: 'good-token' } });
    fireEvent.click(screen.getByRole('button', { name: 'Unlock' }));
    expect(await screen.findByText('Simulated chat (demo)')).toBeTruthy();
  }

  it('refuses a wrong token and never stores it', async () => {
    render(<MobileLiveView roomCode="" token="" />);
    expect(screen.getByRole('heading', { name: 'TikTok Live from a phone' })).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Admin token'), { target: { value: 'nope' } });
    fireEvent.click(screen.getByRole('button', { name: 'Unlock' }));
    expect(await screen.findByText('Admin token refused.')).toBeTruthy();
    expect(JSON.stringify({ ...localStorage })).not.toContain('nope');
    expect(JSON.stringify({ ...sessionStorage })).not.toContain('nope');
  });

  it('explains that TikTok is off without breaking anything', async () => {
    status = { ...status, enabled: false, simulated: false, connected: false };
    render(<MobileLiveView roomCode="" token="" />);
    fireEvent.change(screen.getByLabelText('Admin token'), { target: { value: 'good-token' } });
    fireEvent.click(screen.getByRole('button', { name: 'Unlock' }));
    expect(await screen.findByText(/TikTok mode is off on this server/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Connect the live' })).toBeNull();
  });

  it('closes a room that was opened elsewhere', async () => {
    status = { ...status, activeRoomCode: 'XYZ789' };
    render(<MobileLiveView roomCode="" token="" />);
    fireEvent.change(screen.getByLabelText('Admin token'), { target: { value: 'good-token' } });
    fireEvent.click(screen.getByRole('button', { name: 'Unlock' }));
    expect(await screen.findByText(/This room was created elsewhere/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Close the room' }));
    expect(await screen.findByRole('button', { name: 'Connect the live' })).toBeTruthy();
  });

  it('connects a live, keeps tokens in the fragment, plays, hides controls and closes', async () => {
    await unlock();
    expect(wakeRequests).toBeGreaterThan(0);
    const live = screen.getByLabelText('TikTok live to follow') as HTMLInputElement;
    await waitFor(() => expect(live.value).toBe('@demo'));
    fireEvent.change(live, { target: { value: '@Any.Live' } });
    fireEvent.click(screen.getByRole('radio', { name: /subject/i }));
    fireEvent.change(screen.getByLabelText('Category'), { target: { value: 'Dogs & Cats' } });
    fireEvent.change(screen.getByLabelText('Time per question'), { target: { value: '20' } });
    fireEvent.click(screen.getByRole('button', { name: 'Connect the live' }));

    await waitFor(() => expect(FakeSocket.instances.length).toBe(1));
    const create = calls.find((call) => call.url === '/api/tiktok/rooms')!;
    expect(JSON.parse(String(create.init?.body))).toEqual({
      mode: 'SUBJECT',
      category: 'Dogs & Cats',
      difficulty: 'Novice',
      language: 'en',
      timerMs: 20_000,
      liveUsername: '@Any.Live',
    });
    expect(replaceState).toHaveBeenCalled();
    const remembered = String(replaceState.mock.calls.at(-1)?.[2] ?? '');
    expect(remembered).toContain('mode=mobile-live');
    expect(remembered).toContain('room=ABC234');
    expect(remembered).toContain('#token=ctl_y&overlay=ovl_x');
    expect(remembered).not.toContain('good-token');

    const socket = feed();
    act(() =>
      socket.serverEmit('CONTROL_READY', { capabilities: ['start', 'pause', 'skip', 'close'] }),
    );
    act(() =>
      socket.serverEmit(
        'ROOM_STATE',
        room('LOBBY', { roomCode: 'ABC234', tiktokConnected: true, isTikTok: true, players: [] }),
      ),
    );
    expect(await screen.findByText('Comment A, B, C or D to join')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Start' })).toBeTruthy();

    const results = await axe.run(document.body, {
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(results.violations.map((violation) => violation.id)).toEqual([]);

    fireEvent.click(screen.getByTestId('mobile-live-hide-controls'));
    expect(screen.queryByTestId('mobile-live-controls')).toBeNull();
    expect(screen.getByText('Comment A, B, C or D to join')).toBeTruthy();
    fireEvent.click(screen.getByTestId('mobile-live-show-controls'));
    expect(screen.getByTestId('mobile-live-controls')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(socket.emitted.some((event) => event.event === 'GAME_START')).toBe(true);

    act(() =>
      socket.serverEmit(
        'ROOM_STATE',
        room('QUESTION', {
          stateVersion: 11,
          roomCode: 'ABC234',
          tiktokConnected: true,
          isTikTok: true,
          question: QUESTION,
          players: [player('v1', 'camille_live', { hasAnsweredQuestionId: QUESTION.id })],
        }),
      ),
    );
    expect(screen.getByRole('heading', { name: QUESTION.questionText })).toBeTruthy();
    expect(screen.getByRole('timer')).toBeTruthy();
    expect(screen.getByTestId('mobile-live-last-answers').textContent).toContain('camille_live');

    act(() =>
      socket.serverEmit(
        'ROOM_STATE',
        room('REVEAL', {
          stateVersion: 12,
          roomCode: 'ABC234',
          tiktokConnected: true,
          isTikTok: true,
          reveal: REVEAL,
          results: [
            {
              playerId: 'v1',
              choiceIndex: 0,
              correct: true,
              timedOut: false,
              responseTimeMs: 400,
              pointsAwarded: 100,
            },
          ],
          players: [player('v1', 'camille_live')],
        }),
      ),
    );
    expect(screen.getByTestId('mobile-live-last-answers').textContent).toContain('A');

    fireEvent.click(screen.getByRole('button', { name: 'Comment B' }));
    expect(await screen.findByText('viewer_1 commented B.')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    status = { ...status, activeRoomCode: null };
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Connect the live' })).toBeTruthy(),
    );
  });

  it('renders the other match phases on the phone stage', async () => {
    render(<MobileLiveView roomCode="ABC234" token="ctl_y" />);
    fireEvent.change(screen.getByLabelText('Admin token'), { target: { value: 'good-token' } });
    fireEvent.click(screen.getByRole('button', { name: 'Unlock' }));
    await screen.findByText('Simulated chat (demo)');
    // A leftover open room with tokens: the feed should take over.
    const socket = feed();
    act(() =>
      socket.serverEmit('CONTROL_READY', { capabilities: ['pause', 'resume', 'skip', 'close'] }),
    );
    act(() =>
      socket.serverEmit(
        'ROOM_STATE',
        room('COUNTDOWN', { stateVersion: 1, tiktokConnected: true }),
      ),
    );
    expect(screen.getByText(/get ready/i)).toBeTruthy();
    act(() =>
      socket.serverEmit(
        'ROOM_STATE',
        room('ARTICLE', { stateVersion: 2, tiktokConnected: true, reveal: REVEAL }),
      ),
    );
    expect(screen.getByRole('heading', { name: REVEAL.articleTitle })).toBeTruthy();
    act(() =>
      socket.serverEmit(
        'ROOM_STATE',
        room('LEVEL_COMPLETE', { stateVersion: 3, tiktokConnected: true }),
      ),
    );
    expect(screen.getByText(/level 1 complete/i)).toBeTruthy();
    act(() =>
      socket.serverEmit(
        'ROOM_STATE',
        room('MATCH_OVER', {
          stateVersion: 4,
          tiktokConnected: true,
          finalRanking: [{ playerId: 'p-2', rank: 1 }] as never,
          winnerId: 'p-2',
        }),
      ),
    );
    expect(screen.getByText(/thanks for playing/i)).toBeTruthy();
    act(() =>
      socket.serverEmit(
        'ROOM_STATE',
        room('PAUSED', {
          stateVersion: 5,
          pausedFrom: 'QUESTION',
          question: QUESTION,
          tiktokConnected: false,
        }),
      ),
    );
    expect(screen.getByText('Paused')).toBeTruthy();
    expect(screen.getByText('Chat reconnecting…')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Resume' }));
    expect(socket.emitted.some((event) => event.event === 'HOST_RESUME')).toBe(true);
  });
});
