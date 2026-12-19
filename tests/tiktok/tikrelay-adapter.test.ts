import { describe, expect, it, vi } from 'vitest';
import type { TikTokChatMessage } from '../../server/tiktok/adapter';
import { TikRelayAdapter, type TikRelayClientPort } from '../../server/tiktok/tikrelay-adapter';
import type {
  TikTokChatMessage as HostedMessage,
  TikTokChatStatus,
} from '../../server/tiktok/tikrelay-types';

class FakeHostedClient implements TikRelayClientPort {
  private status: TikTokChatStatus = {
    state: 'disconnected',
    username: null,
    roomId: null,
    errorCode: null,
    lastConnectedAt: null,
    sampleData: false,
  };
  private readonly messages = new Set<(message: HostedMessage) => void>();
  private readonly statuses = new Set<(status: TikTokChatStatus) => void>();
  connect = vi.fn(async (username: string) => {
    this.setStatus({ ...this.status, state: 'connected', username, lastConnectedAt: 123 });
  });
  disconnect = vi.fn(async () => {
    this.setStatus({ ...this.status, state: 'disconnected', sampleData: false });
  });
  getStatus() {
    return { ...this.status };
  }
  onMessage(listener: (message: HostedMessage) => void) {
    this.messages.add(listener);
    return () => this.messages.delete(listener);
  }
  onStatus(listener: (status: TikTokChatStatus) => void) {
    this.statuses.add(listener);
    return () => this.statuses.delete(listener);
  }
  emitMessage(message: HostedMessage) {
    for (const listener of this.messages) listener(message);
  }
  setStatus(status: TikTokChatStatus) {
    this.status = { ...status };
    for (const listener of this.statuses) listener({ ...status });
  }
}

describe('TikRelayAdapter', () => {
  it('maps hosted messages into the provider-neutral server contract', async () => {
    const client = new FakeHostedClient();
    const adapter = new TikRelayAdapter(
      { apiKey: 'server-only-key', username: 'encycla_live' },
      () => client,
    );
    const messages: TikTokChatMessage[] = [];
    adapter.onChat((message) => messages.push(message));
    await adapter.connect();
    expect(client.connect).toHaveBeenCalledWith('encycla_live');
    client.emitMessage({
      eventId: 'message-1',
      userId: 'user-1',
      uniqueId: 'viewer_one',
      displayName: 'Viewer One',
      comment: 'A',
      receivedAt: 456,
    });
    expect(messages).toEqual([
      { uniqueId: 'viewer_one', nickname: 'Viewer One', comment: 'A', id: 'message-1' },
    ]);
    adapter.disconnect();
    expect(client.disconnect).toHaveBeenCalledOnce();
  });

  it('rejects sample/test-key chat and marks the provider offline', async () => {
    const client = new FakeHostedClient();
    const adapter = new TikRelayAdapter(
      { apiKey: 'server-only-key', username: 'encycla_live' },
      () => client,
    );
    const messages: TikTokChatMessage[] = [];
    const drops: string[] = [];
    adapter.onChat((message) => messages.push(message));
    adapter.onDisconnect((reason) => drops.push(reason));
    await adapter.connect();
    client.setStatus({ ...client.getStatus(), sampleData: true });
    client.emitMessage({
      eventId: 'sample-1',
      userId: 'anonymous',
      uniqueId: 'viewer123',
      displayName: 'Viewer123',
      comment: 'B',
      receivedAt: 789,
    });
    expect(messages).toHaveLength(0);
    expect(drops).toHaveLength(1);
    expect(drops[0]).toContain('creator_not_live');
    adapter.disconnect();
  });

  it('surfaces later connection loss without leaking provider credentials', async () => {
    const client = new FakeHostedClient();
    const adapter = new TikRelayAdapter(
      { apiKey: 'server-only-key', username: 'encycla_live' },
      () => client,
    );
    const drops: string[] = [];
    adapter.onDisconnect((reason) => drops.push(reason));
    await adapter.connect();
    client.setStatus({
      ...client.getStatus(),
      state: 'reconnecting',
      errorCode: 'TIKRELAY_SOCKET_CLOSED',
    });
    expect(drops).toEqual(['TIKRELAY_SOCKET_CLOSED']);
    adapter.disconnect();
  });

  it('requires a server-side API key', () => {
    expect(() => new TikRelayAdapter({ apiKey: ' ', username: 'creator' })).toThrow(
      'TIKRELAY_API_KEY',
    );
  });
});
