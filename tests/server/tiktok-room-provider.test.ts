import { describe, expect, it, vi } from 'vitest';
import { createMemoryPersistence } from '../../server/persistence/db';
import { TikTokRoomManager } from '../../server/rooms/TikTokRoomManager';
import type {
  TikTokChatAdapter,
  TikTokChatConnection,
  TikTokChatHandlers,
} from '../../server/tiktok/adapter';
import { TEST_QUESTIONS } from '../fixtures/questions';

class FakeTikTokAdapter implements TikTokChatAdapter {
  handlers: TikTokChatHandlers | null = null;
  username: string | null = null;
  disconnected = false;

  async connect(uniqueId: string, handlers: TikTokChatHandlers): Promise<TikTokChatConnection> {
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

  it('ingests two LIVE answers into the game and resolves only at the question timer', async () => {
    vi.useFakeTimers();
    const persistence = createMemoryPersistence(TEST_QUESTIONS);
    const provider = new FakeTikTokAdapter();
    const manager = new TikTokRoomManager(persistence, provider);

    try {
      const room = manager.createRoom({
        mode: 'CLASSIC',
        timerMs: 10_000,
        tiktokUsername: 'encycla_creator',
      });

      manager.control(room.roomCode, room.controlToken, 'start');
      expect(manager.getStageState(room.roomCode).phase).toBe('COUNTDOWN');

      await vi.advanceTimersByTimeAsync(3_000);
      const question = manager.getStageState(room.roomCode);
      expect(question.phase).toBe('QUESTION');
      expect(question.question).not.toBeNull();

      const firstReceivedAt = Date.now();
      provider.handlers?.onComment({
        eventId: 'live-comment-1',
        userId: 'tiktok-viewer-1',
        displayName: 'Viewer One',
        text: 'A',
        receivedAt: firstReceivedAt,
      });

      expect(manager.getStageState(room.roomCode).phase).toBe('QUESTION');
      expect(manager.getStageState(room.roomCode).players).toHaveLength(1);

      await vi.advanceTimersByTimeAsync(4_000);
      provider.handlers?.onComment({
        eventId: 'live-comment-2',
        userId: 'tiktok-viewer-2',
        displayName: 'Viewer Two',
        text: 'B',
        receivedAt: Date.now(),
      });

      expect(manager.getStageState(room.roomCode).phase).toBe('QUESTION');
      expect(manager.getStageState(room.roomCode).players).toHaveLength(2);

      await vi.advanceTimersByTimeAsync(6_000);
      const resolved = manager.getStageState(room.roomCode);
      expect(resolved.phase).toBe('REVEAL');
      expect(resolved.results).toHaveLength(2);
      expect(resolved.players).toHaveLength(2);
    } finally {
      manager.close();
      vi.useRealTimers();
    }
  });

  it('rejects a missing or invalid creator username before creating a room', () => {
    const persistence = createMemoryPersistence(TEST_QUESTIONS);
    const provider = new FakeTikTokAdapter();
    const manager = new TikTokRoomManager(persistence, provider);

    expect(() => manager.createRoom({ mode: 'CLASSIC' })).toThrow('tiktokUsername is required');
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
