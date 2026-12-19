import type { TikTokChatAdapter, TikTokChatMessage, TikTokChatStatus } from './types';

function normalizeUsername(value: string): string {
  const username = value.trim().replace(/^@/, '');

  if (!/^[A-Za-z0-9._]{2,24}$/.test(username)) {
    throw new Error('TikTok username must contain 2-24 letters, numbers, dots or underscores.');
  }

  return username;
}

/**
 * Deterministic local adapter for tests and development.
 * It never connects to TikTok and must not be used as a production provider.
 */
export class FakeTikTokChatAdapter implements TikTokChatAdapter {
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

  constructor(private readonly now: () => number = Date.now) {}

  async connect(usernameInput: string): Promise<void> {
    const username = normalizeUsername(usernameInput);

    this.setStatus({
      ...this.status,
      state: 'connecting',
      username,
      roomId: null,
      errorCode: null,
    });

    this.setStatus({
      ...this.status,
      state: 'connected',
      username,
      lastConnectedAt: this.now(),
      errorCode: null,
    });
  }

  async disconnect(): Promise<void> {
    this.setStatus({
      ...this.status,
      state: 'disconnected',
      roomId: null,
      errorCode: null,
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

  /**
   * Injects a normalized chat event while connected. This is intentionally
   * exposed only by the fake implementation for deterministic tests.
   */
  publishComment(message: TikTokChatMessage): void {
    if (this.status.state !== 'connected') {
      throw new Error('The fake TikTok adapter is not connected.');
    }

    for (const listener of this.messageListeners) {
      listener({ ...message });
    }
  }

  private setStatus(status: TikTokChatStatus): void {
    this.status = { ...status };

    for (const listener of this.statusListeners) {
      listener({ ...this.status });
    }
  }
}
