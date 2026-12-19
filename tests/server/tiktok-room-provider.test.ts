import { describe, expect, it, vi } from 'vitest';
import { createMemoryPersistence } from '../../server/persistence/db';
import { TikTokRoomManager } from '../../server/rooms/TikTokRoomManager';
import type { TikTokChatAdapter, TikTokChatConnection } from '../../server/tiktok/adapter';
import type { TikTokChatHandlers } from '../../server/tiktok/adapter';
import { TEST_QUESTIONS } from '../fixtures/questions';

class FakeTikTokAdapter implements TikTokChatAdapter {
  handlers: TikTokChatHandlers | null = null;
  username: string | null = null;
  disconnected = false;

  async connect(
    uniqueId: string,
    handlers: TikTokChatHandlers,
  ): Promise<TikTokChatConnection> {
    this.username = uniqueId;
    this.handlers = handlers;
    handlers.onStatus('connected');
    return {
      disconnect: async () => {
        this.disconnected = true;
      },
    };
  }
}

describe('TikTokRoomManager provider lifecycle', () => {
  it('connects the configured username and reflects provider status in the public Stage', async () => {
    const persistence = createMemoryPersistence(TEST_QUESTIONS);
    const provider = new FakeTikTokAdapter();
    const manager = new TikTokRoomManager(persistence, provider);

    const room = manager.createRoom({
      mode: 'CLASSIC',
      tiktokUsername: '@encycla_creator',
    });

    await new Promise<void>((resolve) => setTimeout(resolve, 0));

    expect(provider.username).toBe('encycla_creator');
    expect(manager.getStageState(room.roomCode)).toMatchObject({
      roomCode: room.roomCode,
      isTikTok: true,
      tiktokConnected: true,
      phase: 'LOBBY',
    });

    manager.close();
    expect(provider.disconnected).toBe(true);
  });

  it('rejects a missing or invalid creator username before creating a room', () => {
    const persistence = createMemoryPersistence(TEST_QUESTIONS);
    const provider = new FakeTikTokAdapter();
    const manager = new TikTokRoomManager(persistence, provider);

    expect(() => manager.createRoom({ mode: 'CLASSIC' })).toThrow(
      'tiktokUsername is required',
    );
    expect(() =>
      manager.createRoom({
        mode: 'CLASSIC',
        tiktokUsername: 'https://example.com/not-tiktok',
      }),
    ).toThrow('TikTok @username');

    manager.close();
    expect(provider.username).toBeNull();
  });

  it('disconnects the provider when the control closes a room', async () => {
    const persistence = createMemoryPersistence(TEST_QUESTIONS);
    const provider = new FakeTikTokAdapter();
    const manager = new TikTokRoomManager(persistence, provider);

    const room = manager.createRoom({
      mode: 'CLASSIC',
      tiktokUsername: 'encycla_creator',
    });
    await new Promise<void>((resolve) => setTimeout(resolve, 0));

    manager.control(room.roomCode, room.controlToken, 'close');
    expect(provider.disconnected).toBe(true);
  });
});
