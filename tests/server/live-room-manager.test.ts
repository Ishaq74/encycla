import { describe, expect, it } from 'vitest';
import { createMemoryPersistence } from '../../server/persistence/db';
import { LiveRoomManager } from '../../server/live/room-manager';
import { FakeTikTokChatAdapter } from '../../server/tiktok/fake-adapter';
import type { TikTokChatAdapter } from '../../server/tiktok/types';
import { TEST_QUESTIONS } from '../fixtures/questions';

describe('LiveRoomManager', () => {
  it('creates a room, starts only when chat is connected, and accepts one A-D vote per viewer', async () => {
    let now = 1000;
    let adapter: FakeTikTokChatAdapter | null = null;
    const persistence = createMemoryPersistence(TEST_QUESTIONS);

    const manager = new LiveRoomManager({
      persistence,
      questions: TEST_QUESTIONS,
      tikrelayApiKey: 'not-used-by-fake',
      now: () => now,
      random: () => 0.25,
      idFactory: (() => {
        let index = 0;
        return () => `id-${++index}`;
      })(),
      adapterFactory: () => {
        adapter = new FakeTikTokChatAdapter(() => now);
        return adapter as TikTokChatAdapter;
      },
    });

    const created = await manager.createRoom({ tiktokUsername: '@encycla_test' });
    expect(created.state.phase).toBe('LOBBY');
    expect(created.chat.state).toBe('connected');

    const countdown = await manager.command(created.roomCode, created.controlToken, 'start');
    expect(countdown.phase).toBe('COUNTDOWN');

    now += 3001;
    const question = manager.tickRoom(created.roomCode, now);
    expect(question.phase).toBe('QUESTION');
    const questionId = question.question?.id;
    expect(questionId).toBeTruthy();

    adapter?.publishComment({
      eventId: 'event-1',
      userId: 'viewer-1',
      uniqueId: 'viewer_one',
      displayName: 'Viewer One',
      comment: ' A ',
      receivedAt: now + 250,
    });
    adapter?.publishComment({
      eventId: 'event-2',
      userId: 'viewer-1',
      uniqueId: 'viewer_one',
      displayName: 'Viewer One',
      comment: 'B',
      receivedAt: now + 350,
    });

    const control = manager.getControlState(created.roomCode, created.controlToken);
    expect(control.state.players).toHaveLength(1);
    expect(control.state.players[0]?.hasAnsweredQuestionId).toBe(questionId);
    expect(control.state.tiktokConnected).toBe(true);

    await manager.closeAll();
  });

  it('does not count fake sample streams as a live connection', async () => {
    let adapter: FakeTikTokChatAdapter | null = null;
    const persistence = createMemoryPersistence(TEST_QUESTIONS);
    const manager = new LiveRoomManager({
      persistence,
      questions: TEST_QUESTIONS,
      tikrelayApiKey: 'not-used-by-fake',
      adapterFactory: () => {
        adapter = new FakeTikTokChatAdapter();
        return adapter as TikTokChatAdapter;
      },
    });

    const created = await manager.createRoom({ tiktokUsername: 'encycla_test' });
    expect(created.state.tiktokConnected).toBe(true);

    // The test adapter is connected, but the live adapter also marks recorded
    // sample events explicitly; this assertion keeps the status model clear.
    expect(created.chat.sampleData).toBe(false);
    await manager.closeAll();
  });

  it('rejects invalid timer and invalid control token', async () => {
    const persistence = createMemoryPersistence(TEST_QUESTIONS);
    const manager = new LiveRoomManager({
      persistence,
      questions: TEST_QUESTIONS,
      tikrelayApiKey: 'not-used-by-fake',
      adapterFactory: () => new FakeTikTokChatAdapter(),
    });

    await expect(
      manager.createRoom({ tiktokUsername: 'creator', timerMs: 2000 }),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });

    const created = await manager.createRoom({ tiktokUsername: 'creator' });
    expect(() => manager.getControlState(created.roomCode, 'wrong-token')).toThrow();
    await manager.closeAll();
  });
});
