import type { TikTokChatAdapter, TikTokChatMessage, TikTokChatStatus } from './tikrelay-types';

const TIKRELAY_API_URL = 'https://api.tikrelay.com/v1/live/connect';
const TIKRELAY_SOCKET_HOST = 'ws.tikrelay.com';
const MAX_RECONNECT_DELAY_MS = 30_000;

interface TikRelayApiResponse {
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
}

interface TikRelaySocketEvent {
  data?: unknown;
  code?: number;
  reason?: string;
}

interface TikRelayWebSocket {
  addEventListener(
    type: 'open' | 'message' | 'error' | 'close',
    listener: (event: TikRelaySocketEvent) => void,
  ): void;
  close(code?: number, reason?: string): void;
}

type TikRelayFetch = (
  url: string,
  init: {
    method: 'POST';
    headers: Record<string, string>;
    body: string;
  },
) => Promise<TikRelayApiResponse>;

type TikRelaySocketFactory = (url: string) => TikRelayWebSocket;

export interface TikRelayChatAdapterOptions {
  apiKey: string;
  fetchImpl?: TikRelayFetch;
  socketFactory?: TikRelaySocketFactory;
  now?: () => number;
}

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null;
}

function stringValue(value: unknown): string | null {
  if (typeof value === 'string' && value.trim().length > 0) {
    return value.trim();
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  return null;
}

function normalizeUsername(value: string): string {
  const username = value.trim().replace(/^@/, '');

  if (!/^[A-Za-z0-9._]{2,24}$/.test(username)) {
    throw new Error('TikTok username must contain 2-24 letters, numbers, dots or underscores.');
  }

  return username;
}

function defaultFetch(
  url: string,
  init: {
    method: 'POST';
    headers: Record<string, string>;
    body: string;
  },
): Promise<TikRelayApiResponse> {
  return fetch(url, init);
}

function defaultSocketFactory(url: string): TikRelayWebSocket {
  const constructor = (
    globalThis as unknown as {
      WebSocket?: new (socketUrl: string) => unknown;
    }
  ).WebSocket;

  if (!constructor) {
    throw new Error('This Node.js runtime does not provide a WebSocket client.');
  }

  return new constructor(url) as TikRelayWebSocket;
}

function validateSocketUrl(value: unknown): string {
  if (typeof value !== 'string') {
    throw new Error('TikRelay did not return a socket URL.');
  }

  const url = new URL(value);
  if (
    url.protocol !== 'wss:' ||
    url.hostname !== TIKRELAY_SOCKET_HOST ||
    !url.pathname.startsWith('/v1/rooms/') ||
    !url.searchParams.has('token')
  ) {
    throw new Error('TikRelay returned an unexpected socket URL.');
  }

  return url.toString();
}

/**
 * Server-side adapter for TikRelay's hosted TikTok LIVE WebSocket.
 *
 * The TikRelay API key must stay on the server. This adapter does not use a
 * TikTok password, session cookie or browser credential. Test-key sample
 * events are explicitly marked and never forwarded as player votes.
 */
export class TikRelayChatAdapter implements TikTokChatAdapter {
  private status: TikTokChatStatus = {
    state: 'disconnected',
    username: null,
    roomId: null,
    errorCode: null,
    lastConnectedAt: null,
    sampleData: false,
  };

  private readonly messageListeners = new Set<(message: TikTokChatMessage) => void>();
  private readonly statusListeners = new Set<(status: TikTokChatStatus) => void>();
  private readonly fetchImpl: TikRelayFetch;
  private readonly socketFactory: TikRelaySocketFactory;
  private readonly now: () => number;
  private socket: TikRelayWebSocket | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectAttempt = 0;
  private stopped = true;
  private username: string | null = null;

  constructor(private readonly options: TikRelayChatAdapterOptions) {
    if (!options.apiKey.trim()) {
      throw new Error('TIKRELAY_API_KEY is required.');
    }

    this.fetchImpl = options.fetchImpl ?? defaultFetch;
    this.socketFactory = options.socketFactory ?? defaultSocketFactory;
    this.now = options.now ?? Date.now;
  }

  async connect(usernameInput: string): Promise<void> {
    const username = normalizeUsername(usernameInput);

    if (this.status.state === 'connected' && this.username === username) {
      return;
    }

    await this.disconnect();

    this.username = username;
    this.stopped = false;
    this.reconnectAttempt = 0;
    this.setStatus({
      ...this.status,
      state: 'connecting',
      username,
      roomId: null,
      errorCode: null,
      sampleData: false,
    });

    try {
      await this.openSocket();
    } catch (error) {
      this.scheduleReconnect();
      throw error;
    }
  }

  async disconnect(): Promise<void> {
    this.stopped = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    const socket = this.socket;
    this.socket = null;
    if (socket) {
      socket.close(1000, 'Encycla disconnected');
    }

    this.setStatus({
      ...this.status,
      state: 'disconnected',
      roomId: null,
      errorCode: null,
      sampleData: false,
    });
  }

  getStatus(): TikTokChatStatus {
    return { ...this.status };
  }

  onMessage(listener: (message: TikTokChatMessage) => void): () => void {
    this.messageListeners.add(listener);
    return () => this.messageListeners.delete(listener);
  }

  onStatus(listener: (status: TikTokChatStatus) => void): () => void {
    this.statusListeners.add(listener);
    return () => this.statusListeners.delete(listener);
  }

  private async openSocket(): Promise<void> {
    if (this.stopped || !this.username) {
      return;
    }

    this.setStatus({
      ...this.status,
      state: this.reconnectAttempt > 0 ? 'reconnecting' : 'connecting',
      errorCode: null,
    });

    let socketUrl: string;
    try {
      const response = await this.fetchImpl(TIKRELAY_API_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.options.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          mode: 'hosted',
          user: this.username,
          expires_in: 3600,
        }),
      });

      const payload = record(await response.json());
      if (!response.ok) {
        const error = record(payload?.error);
        const code = stringValue(error?.code) ?? `HTTP_${response.status}`;
        throw new Error(`TikRelay connection failed: ${code}`);
      }

      const data = record(payload?.data);
      const socket = record(data?.socket);
      socketUrl = validateSocketUrl(socket?.url);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'TikRelay connection failed.';
      this.setStatus({ ...this.status, state: 'error', errorCode: message });
      throw error;
    }

    if (this.stopped) {
      return;
    }

    const socket = this.socketFactory(socketUrl);
    this.socket = socket;

    await new Promise<void>((resolve, reject) => {
      let opened = false;
      let settled = false;

      socket.addEventListener('open', () => {
        if (this.stopped) {
          socket.close(1000, 'Encycla disconnected');
          return;
        }
        opened = true;
        settled = true;
        this.reconnectAttempt = 0;
        this.setStatus({
          ...this.status,
          state: 'connected',
          username: this.username,
          errorCode: null,
          lastConnectedAt: this.now(),
        });
        resolve();
      });

      socket.addEventListener('message', (event) => {
        if (typeof event.data !== 'string') {
          return;
        }

        try {
          this.handleFrame(JSON.parse(event.data) as unknown);
        } catch {
          this.setStatus({ ...this.status, errorCode: 'INVALID_TIKRELAY_FRAME' });
        }
      });

      socket.addEventListener('error', () => {
        if (!opened && !settled) {
          settled = true;
          reject(new Error('TikRelay WebSocket connection failed.'));
          return;
        }
        this.setStatus({ ...this.status, errorCode: 'TIKRELAY_SOCKET_ERROR' });
      });

      socket.addEventListener('close', (event) => {
        if (this.socket === socket) {
          this.socket = null;
        }

        if (!opened && !settled) {
          settled = true;
          reject(new Error(`TikRelay WebSocket closed before opening (${event.code ?? 0}).`));
        }

        if (!this.stopped) {
          const code = event.code === 4404 ? 'LIVE_OFFLINE' : 'TIKRELAY_SOCKET_CLOSED';
          this.scheduleReconnect(code);
        }
      });
    });
  }

  private handleFrame(input: unknown): void {
    const frame = record(input);
    if (!frame) {
      return;
    }

    const data = record(frame.data);
    const sampleData = frame.sample === true || data?.sample === true;

    if (frame.type === 'room') {
      const roomId = stringValue(data?.room_id);
      this.setStatus({
        ...this.status,
        roomId: roomId ?? this.status.roomId,
        sampleData: sampleData || this.status.sampleData,
      });
      return;
    }

    if (sampleData && !this.status.sampleData) {
      this.setStatus({ ...this.status, sampleData: true });
    }

    if (frame.type === 'stream_end') {
      this.socket?.close(4000, 'TikTok LIVE ended');
      return;
    }

    // Test API keys emit a recorded, anonymised sample room. Never turn those
    // events into real game participants or scores.
    if (this.status.sampleData || frame.type !== 'chat' || !data) {
      return;
    }

    const user = record(data.user);
    const eventId = stringValue(frame.id) ?? stringValue(data.message_id);
    const userId = stringValue(user?.user_id);
    const uniqueId = stringValue(user?.username);
    const comment = stringValue(data.text);

    if (!eventId || !userId || !uniqueId || !comment) {
      return;
    }

    const displayName = stringValue(user?.nickname) ?? uniqueId;
    const timestamp =
      typeof frame.ts === 'number' && Number.isFinite(frame.ts) ? frame.ts : this.now();

    const message: TikTokChatMessage = {
      eventId,
      userId,
      uniqueId,
      displayName,
      comment,
      receivedAt: timestamp,
    };

    for (const listener of this.messageListeners) {
      try {
        listener({ ...message });
      } catch {
        // A consumer callback must not interrupt delivery to other listeners.
      }
    }
  }

  private scheduleReconnect(errorCode = 'TIKRELAY_RECONNECTING'): void {
    if (this.stopped || this.reconnectTimer || !this.username) {
      return;
    }

    this.reconnectAttempt += 1;
    const delay = Math.min(1000 * 2 ** (this.reconnectAttempt - 1), MAX_RECONNECT_DELAY_MS);

    this.setStatus({
      ...this.status,
      state: 'reconnecting',
      errorCode,
      roomId: null,
    });

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      void this.openSocket().catch(() => {
        // openSocket records the provider error and schedules another retry.
        this.scheduleReconnect('TIKRELAY_RETRY_FAILED');
      });
    }, delay);
  }

  private setStatus(status: TikTokChatStatus): void {
    this.status = { ...status };
    for (const listener of this.statusListeners) {
      try {
        listener({ ...this.status });
      } catch {
        // A status observer must not interrupt the adapter.
      }
    }
  }
}
