import { describe, expect, it, vi } from 'vitest';
import { FakeTikTokChatAdapter } from '../../server/tiktok/fake-adapter';
import type { TikTokChatMessage, TikTokChatStatus } from '../../server/tiktok/types';

const message: TikTokChatMessage = {
  eventId: 'event-1',
  userId: '12345',
  uniqueId: 'viewer_one',
  displayName: 'Viewer One',
  comment: 'A',
  receivedAt: 1000,
};

describe('FakeTikTokChatAdapter', () => {
  it('emits connecting and connected states without a network connection', async () => {
    const adapter = new FakeTikTokChatAdapter(() => 1234);
    const statuses: TikTokChatStatus[] = [];
    adapter.onStatus((status) => statuses.push(status));

    await adapter.connect('@encycla_test');

    expect(statuses.map((status) => status.state)).toEqual(['connecting', 'connected']);
    expect(adapter.getStatus()).toMatchObject({
      state: 'connected',
      username: 'encycla_test',
      lastConnectedAt: 1234,
    });
  });

  it('publishes normalized messages only while connected', async () => {
    const adapter = new FakeTikTokChatAdapter();
    const listener = vi.fn();
    adapter.onMessage(listener);

    expect(() => adapter.publishComment(message)).toThrow('not connected');

    await adapter.connect('encycla_test');
    adapter.publishComment(message);
    expect(listener).toHaveBeenCalledWith(message);

    await adapter.disconnect();
    expect(() => adapter.publishComment(message)).toThrow('not connected');
  });

  it('supports listener unsubscription', async () => {
    const adapter = new FakeTikTokChatAdapter();
    const listener = vi.fn();
    const unsubscribe = adapter.onMessage(listener);

    await adapter.connect('encycla_test');
    unsubscribe();
    adapter.publishComment(message);

    expect(listener).not.toHaveBeenCalled();
  });

  it('rejects invalid usernames', async () => {
    const adapter = new FakeTikTokChatAdapter();
    await expect(adapter.connect('bad username')).rejects.toThrow('TikTok username');
  });
});
