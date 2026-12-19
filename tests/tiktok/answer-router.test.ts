import { describe, expect, it } from 'vitest';
import { TikTokAnswerRouter, type TikTokAnswerContext } from '../../server/tiktok/answer-router';
import type { TikTokChatComment } from '../../server/tiktok/types';

const baseContext: TikTokAnswerContext = {
  phase: 'QUESTION',
  questionId: 'question-1',
  questionStartedAt: 1_000,
  viewerCount: 0,
  maxViewers: 100,
  knownViewer: false,
};

function comment(overrides: Partial<TikTokChatComment> = {}): TikTokChatComment {
  return {
    eventId: 'event-1',
    userId: 'viewer-1',
    displayName: 'Viewer One',
    text: 'A',
    receivedAt: 1_500,
    ...overrides,
  };
}

describe('TikTokAnswerRouter', () => {
  it('creates a viewer from the first valid answer', () => {
    const router = new TikTokAnswerRouter();
    const result = router.route(comment(), baseContext);

    expect(result.accepted).toBe(true);
    if (!result.accepted) return;

    expect(result.answer).toMatchObject({
      questionId: 'question-1',
      choiceIndex: 0,
      receivedAt: 1_500,
      shouldCreatePlayer: true,
      viewer: {
        externalId: 'viewer-1',
        pseudo: 'Viewer One',
        displayName: 'Viewer One',
        avatar: '?',
      },
    });
  });

  it('does not ask to join again for a known viewer', () => {
    const router = new TikTokAnswerRouter();
    const result = router.route(comment(), { ...baseContext, knownViewer: true });

    expect(result.accepted).toBe(true);
    if (!result.accepted) return;
    expect(result.answer.shouldCreatePlayer).toBe(false);
  });

  it('ignores comments outside the question phase', () => {
    const router = new TikTokAnswerRouter();
    expect(router.route(comment(), { ...baseContext, phase: 'ARTICLE' })).toEqual({
      accepted: false,
      reason: 'WRONG_PHASE',
    });
  });

  it('ignores messages received before the current question started', () => {
    const router = new TikTokAnswerRouter();
    expect(router.route(comment({ receivedAt: 999 }), baseContext)).toEqual({
      accepted: false,
      reason: 'STALE_COMMENT',
    });
  });

  it('locks a viewer to one answer per question', () => {
    const router = new TikTokAnswerRouter();
    router.route(comment(), baseContext);

    expect(
      router.route(
        comment({ eventId: 'event-2', text: 'B' }),
        { ...baseContext, knownViewer: true },
      ),
    ).toEqual({ accepted: false, reason: 'ALREADY_ANSWERED' });
  });

  it('deduplicates repeated provider event ids', () => {
    const router = new TikTokAnswerRouter();
    router.route(comment(), baseContext);

    expect(
      router.route(comment(), { ...baseContext, knownViewer: true }),
    ).toEqual({ accepted: false, reason: 'DUPLICATE_EVENT' });
  });

  it('does not admit new viewers when the room is full', () => {
    const router = new TikTokAnswerRouter();
    expect(
      router.route(comment(), { ...baseContext, viewerCount: 100 }),
    ).toEqual({ accepted: false, reason: 'ROOM_FULL' });
  });

  it('allows an existing viewer to answer when the room is at capacity', () => {
    const router = new TikTokAnswerRouter();
    const result = router.route(
      comment(),
      { ...baseContext, knownViewer: true, viewerCount: 100 },
    );

    expect(result.accepted).toBe(true);
  });

  it('cleans control characters and bounds display names', () => {
    const router = new TikTokAnswerRouter();
    const result = router.route(
      comment({ displayName: '  A\u202elice\u0000 Example with a very long name  ' }),
      baseContext,
    );

    expect(result.accepted).toBe(true);
    if (!result.accepted) return;
    expect(result.answer.viewer.displayName).toBe('Alice Example with a ver');
  });

  it('forgets question locks and room state when requested', () => {
    const router = new TikTokAnswerRouter();
    router.route(comment(), baseContext);

    router.forgetQuestion('question-1');
    expect(
      router.route(comment({ eventId: 'event-2' }), { ...baseContext, knownViewer: true }),
    ).toMatchObject({ accepted: true });

    router.clear();
    expect(
      router.route(comment(), baseContext),
    ).toMatchObject({ accepted: true });
  });
});
