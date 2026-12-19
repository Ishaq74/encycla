import type { TikTokChatAdapter, TikTokChatHandlers, TikTokChatConnection } from './adapter';
import type { TikTokChatComment, TikTokConnectionState } from './types';

const RECONNECT_MIN_MS = 1_000;
const RECONNECT_MAX_MS = 30_000;
const NOT_LIVE_RETRY_MS = 15_000;

function createEulerStreamWebSocketUrl(uniqueId: string, apiKey: string): string {
  const url = new URL('wss://ws.eulerstream.com');
  url.searchParams.set('uniqueId', uniqueId);
  url.searchParams.set('apiKey', apiKey);
  url.searchParams.set('features.bundleEvents', 'true');
  url.searchParams.set('features.rawMessages', 'false');
  url.searchParams.set('features.normalizeUniqueId', 'true');
  url.searchParams.set('features.schemaVersion', 'v2');
  return url.toString();
}

type UnknownRecord = Record<string, unknown>;

function asRecord(value: unknown): UnknownRecord | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as UnknownRecord)
    : null;
}

function asString(value: unknown): string | null {
  if (typeof value === 'string') {
    return value.trim().length > 0 ? value.trim() : null;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  return null;
}

function normalizeUsername(value: string): string {
  const cleaned = value
    .trim()
    .replace(/^https?:\/\/(www\.)?tiktok\.com\//i, '')
    .replace(/^@/, '')
    .replace(/\/live\/?$/i, '')
    .replace(/^@/, '');

  if (!/^[a-zA-Z0-9._]{2,24}$/.test(cleaned)) {
    throw new Error('TikTok username must contain 2–24 letters, numbers, dots or underscores.');
  }
  return cleaned;
}

/**
 * Parses the JSON message bundles returned by Euler Stream when rawMessages=false.
 * The provider's public WebSocket examples use a { messages: [...] } envelope.
 * This parser deliberately keeps only fields needed by Encycla and discards all
 * other event content.
 */
export function parseEulerStreamChatBundle(
  payload: unknown,
  receivedAt = Date.now(),
): TikTokChatComment[] {
  const envelope = asRecord(payload);
  const items = Array.isArray(envelope?.messages) ? envelope.messages : envelope ? [envelope] : [];

  const comments: TikTokChatComment[] = [];

  for (const item of items) {
    const event = asRecord(item);
    if (!event) continue;

    const eventType = asString(event.type) ?? asString(event.eventType) ?? '';
    if (!eventType.toLowerCase().includes('chat')) continue;

    const data = asRecord(event.data) ?? event;
    const user = asRecord(data.user);
    if (!user) continue;

    const uniqueId =
      asString(user.uniqueId) ??
      asString(user.unique_id) ??
      asString(user.displayId) ??
      asString(user.display_id);
    const stableId = asString(user.id) ?? uniqueId;
    const displayName =
      asString(user.nickname) ??
      asString(user.displayName) ??
      asString(user.display_name) ??
      uniqueId;
    const text = asString(data.comment) ?? asString(data.text);
    if (!stableId || !displayName || !text || stableId.length > 128) {
      continue;
    }

    comments.push({
      eventId: asString(data.msgId) ?? asString(data.messageId) ?? asString(data.eventId),
      userId: stableId,
      displayName,
      text,
      receivedAt,
    });
  }

  return comments;
}

function decodeMessageData(data: unknown): Promise<string> {
  if (typeof data === 'string') return Promise.resolve(data);
  if (data instanceof ArrayBuffer) {
    return Promise.resolve(Buffer.from(data).toString('utf8'));
  }
  if (ArrayBuffer.isView(data)) {
    return Promise.resolve(
      Buffer.from(data.buffer, data.byteOffset, data.byteLength).toString('utf8'),
    );
  }
  if (typeof Blob !== 'undefined' && data instanceof Blob) {
    return data.text();
  }
  if (data && typeof data === 'object' && 'toString' in data) {
    return Promise.resolve(String(data));
  }
  return Promise.resolve('');
}

function isTerminalCloseCode(code: number): boolean {
  // The provider documents these as invalid options, invalid auth and no permission.
  return code === 4400 || code === 4401 || code === 4403;
}

/**
 * Euler Stream managed WebSocket adapter.
 *
 * The API key is supplied only by the server environment and is used in the
 * WSS handshake. It is never returned to the browser or written to logs.
 */
export class EulerStreamTikTokChatAdapter implements TikTokChatAdapter {
  constructor(
    private readonly apiKey: string,
    private readonly socketFactory: (url: string) => WebSocket = (url) => new WebSocket(url),
  ) {
    if (!apiKey.trim()) {
      throw new Error('EULERSTREAM_API_KEY is required to enable the Euler Stream adapter.');
    }
  }

  async connect(uniqueId: string, handlers: TikTokChatHandlers): Promise<TikTokChatConnection> {
    const username = normalizeUsername(uniqueId);
    let disposed = false;
    let retryTimer: NodeJS.Timeout | null = null;
    let socket: WebSocket | null = null;
    let attempt = 0;

    const setStatus = (state: TikTokConnectionState, detail?: string) => {
      if (!disposed) handlers.onStatus(state, detail);
    };

    const scheduleReconnect = (code: number) => {
      if (disposed || isTerminalCloseCode(code)) {
        if (!disposed) {
          setStatus(
            'error',
            `Euler Stream rejected the connection (code ${code}). Check the API key and account permissions.`,
          );
        }
        return;
      }

      attempt += 1;
      const delay =
        code === 4404
          ? NOT_LIVE_RETRY_MS
          : Math.min(RECONNECT_MAX_MS, RECONNECT_MIN_MS * 2 ** Math.min(attempt - 1, 5));
      setStatus(
        code === 4404 ? 'disconnected' : 'reconnecting',
        'Waiting to reconnect to TikTok LIVE.',
      );

      retryTimer = setTimeout(openSocket, delay);
      retryTimer.unref();
    };

    const openSocket = () => {
      if (disposed) return;
      setStatus(attempt === 0 ? 'connecting' : 'reconnecting');

      const url = createEulerStreamWebSocketUrl(username, this.apiKey);

      try {
        socket = this.socketFactory(url);
      } catch {
        scheduleReconnect(1011);
        return;
      }

      const activeSocket = socket;

      activeSocket.addEventListener('open', () => {
        attempt = 0;
        setStatus('connected');
      });

      activeSocket.addEventListener('message', (event: MessageEvent) => {
        void decodeMessageData(event.data)
          .then((text) => {
            if (disposed || activeSocket !== socket || !text) return;
            let payload: unknown;
            try {
              payload = JSON.parse(text);
            } catch {
              // No raw protobuf frames are requested; ignore malformed frames.
              return;
            }

            const envelope = asRecord(payload);
            const providerMessages = Array.isArray(envelope?.messages)
              ? envelope.messages
              : envelope
                ? [envelope]
                : [];

            for (const item of providerMessages) {
              const eventRecord = asRecord(item);
              if (!eventRecord) continue;
              const type = (asString(eventRecord.type) ?? '').toLowerCase();
              if (type === 'room.status') {
                const state = asRecord(eventRecord.data)?.state;
                if (state === 'connected') setStatus('connected');
                else if (state === 'reconnecting' || state === 'connecting') {
                  setStatus('reconnecting');
                } else if (state === 'offline' || state === 'ended' || state === 'error') {
                  setStatus('disconnected');
                }
              }
            }

            for (const comment of parseEulerStreamChatBundle(payload)) {
              if (!disposed && activeSocket === socket) {
                handlers.onComment(comment);
              }
            }
          })
          .catch(() => {
            // Malformed provider frames must not crash the game server.
          });
      });

      activeSocket.addEventListener('error', () => {
        setStatus('reconnecting', 'The TikTok chat connection was interrupted.');
      });

      activeSocket.addEventListener('close', (event: Event & { code: number }) => {
        if (activeSocket !== socket) return;
        socket = null;
        scheduleReconnect(event.code);
      });
    };

    openSocket();

    return {
      async disconnect() {
        disposed = true;
        if (retryTimer) {
          clearTimeout(retryTimer);
          retryTimer = null;
        }
        if (socket) {
          const activeSocket = socket;
          socket = null;
          if (
            activeSocket.readyState === WebSocket.CONNECTING ||
            activeSocket.readyState === WebSocket.OPEN
          ) {
            activeSocket.close(1000, 'Encycla room closed');
          }
        }
      },
    };
  }
}
