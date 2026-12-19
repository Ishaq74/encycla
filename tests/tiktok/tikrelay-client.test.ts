import { describe, expect, it, vi } from 'vitest';
import { TikRelayChatAdapter } from '../../server/tiktok/tikrelay-client';
import type { TikTokChatMessage } from '../../server/tiktok/tikrelay-types';

interface SocketEvent {
  data?: unknown;
  code?: number;
  reason?: string;
}

class FakeSocket {
  private readonly listeners = new Map<string, Array<(event: SocketEvent) => void>>();

  constructor(readonly url: string) {}

  addEventListener(
    type: 'open' | 'message' | 'error' | 'close',
    listener: (event: SocketEvent) => void,
  ): void {
    const listeners = this.listeners.get(type) ?? [];
    listeners.push(listener);
    this.listeners.set(type, listeners);
  }

  emit(type: 'open' | 'message' | 'error' | 'close', event: SocketEvent = {}): void {
    for (const listener of this.listeners.get(type) ?? []) {
      listener(event);
    }
  }

  close(code = 1000, reason = 'closed'): void {
    this.emit('close', { code, reason });
  }
}

function createAdapter() {
  let socket: FakeSocket | null = null;
  const fetchImpl = vi.fn(
    async (_url: string, init: { headers: Record<string, string>; body: string }) => {
      expect(init.headers.Authorization).toBe('Bearer server-only-key');
      expect(JSON.parse(init.body)).toMatchObject({
        mode: 'hosted',
        user: 'encycla_test',
        expires_in: 3600,
      });
      return {
        ok: true,
        status: 200,
        json: async () => ({
          data: {
            socket: {
              url: 'wss://ws.tikrelay.com/v1/rooms/encycla_test?token=short-lived-test-token',
            },
          },
        }),
      };
    },
  );

  const adapter = new TikRelayChatAdapter({
    apiKey: 'server-only-key',
    fetchImpl,
    socketFactory: (url) => {
      socket = new FakeSocket(url);
      queueMicrotask(() => socket?.emit('open'));
      return socket;
    },
    now: () => 1234,
  });

  return { adapter, fetchImpl, getSocket: () => socket };
}

describe('TikRelayChatAdapter', () => {
  it('connects through the hosted server API and emits normalized chat events', async () => {
    const { adapter, fetchImpl, getSocket } = createAdapter();
    const messages: TikTokChatMessage[] = [];
    await adapter.connect('@encycla_test');

    expect(fetchImpl).toHaveBeenCalledOnce();
    expect(adapter.getStatus()).toMatchObject({
      state: 'connected',
      username: 'encycla_test',
      sampleData: false,
      lastConnectedAt: 1234,
    });

    const socket = getSocket();
    expect(socket?.url).toContain('wss://ws.tikrelay.com/v1/rooms/encycla_test?token=');
    adapter.onMessage((message) => messages.push(message));

    socket?.emit('message', {
      data: JSON.stringify({
        type: 'room',
        data: { room_id: 'room-123', user: 'encycla_test' },
      }),
    });
    socket?.emit('message', {
      data: JSON.stringify({
        type: 'chat',
        id: 'event-1',
        ts: 2000,
        data: {
          message_id: 'message-1',
          text: ' A ',
          user: {
            user_id: 'viewer-1',
            username: 'viewer_one',
            nickname: 'Viewer One',
          },
        },
      }),
    });

    expect(adapter.getStatus().roomId).toBe('room-123');
    expect(messages).toEqual([
      {
        eventId: 'event-1',
        userId: 'viewer-1',
        uniqueId: 'viewer_one',
        displayName: 'Viewer One',
        comment: 'A',
        receivedAt: 2000,
      },
    ]);

    await adapter.disconnect();
    expect(adapter.getStatus().state).toBe('disconnected');
  });

  it('marks test-key sample rooms and never emits anonymised sample comments', async () => {
    const { adapter, getSocket } = createAdapter();
    const listener = vi.fn();
    adapter.onMessage(listener);
    await adapter.connect('encycla_test');

    const socket = getSocket();
    socket?.emit('message', {
      data: JSON.stringify({
        type: 'room',
        sample: true,
        data: { room_id: 'sample-room' },
      }),
    });
    socket?.emit('message', {
      data: JSON.stringify({
        type: 'chat',
        id: 'sample-event',
        data: {
          text: 'A',
          user: {
            user_id: 'anonymous',
            username: 'Viewer123',
            nickname: 'Viewer123',
          },
        },
      }),
    });

    expect(adapter.getStatus().sampleData).toBe(true);
    expect(listener).not.toHaveBeenCalled();
    await adapter.disconnect();
  });

  it('rejects unexpected socket hosts', async () => {
    const adapter = new TikRelayChatAdapter({
      apiKey: 'server-only-key',
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        json: async () => ({
          data: { socket: { url: 'wss://evil.example/rooms/creator?token=secret' } },
        }),
      }),
      socketFactory: () => {
        throw new Error('must not be called');
      },
    });

    await expect(adapter.connect('creator')).rejects.toThrow('unexpected socket URL');
    expect(adapter.getStatus().state).toBe('reconnecting');
    await adapter.disconnect();
  });

  it('requires an API key and a valid username', async () => {
    expect(() => new TikRelayChatAdapter({ apiKey: '   ' })).toThrow('TIKRELAY_API_KEY');
    const { adapter } = createAdapter();
    await expect(adapter.connect('bad username')).rejects.toThrow('TikTok username');
  });
});
