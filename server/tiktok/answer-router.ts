import type { RoomPhase } from '../../shared/types';
import { parseTikTokAnswer, type TikTokAnswerChoice } from './answer-parser';
import type { TikTokChatComment } from './types';

export type TikTokAnswerIgnoreReason =
  | 'WRONG_PHASE'
  | 'INVALID_QUESTION'
  | 'INVALID_IDENTITY'
  | 'INVALID_TIMESTAMP'
  | 'STALE_COMMENT'
  | 'NOT_AN_ANSWER'
  | 'DUPLICATE_EVENT'
  | 'ALREADY_ANSWERED'
  | 'ROOM_FULL';

export interface TikTokAnswerContext {
  phase: RoomPhase;
  questionId: string | null;
  questionStartedAt: number | null;
  viewerCount: number;
  maxViewers: number;
  knownViewer: boolean;
}

export interface RoutedTikTokAnswer {
  questionId: string;
  viewer: { externalId: string; pseudo: string; displayName: string };
  choiceIndex: TikTokAnswerChoice;
  receivedAt: number;
  shouldCreatePlayer: boolean;
}

export type TikTokAnswerDecision =
  | { accepted: true; answer: RoutedTikTokAnswer }
  | { accepted: false; reason: TikTokAnswerIgnoreReason };

function cleanDisplayName(displayName: string, userId: string): string {
  const cleaned = displayName
    .normalize('NFKC')
    // Remove control and bidirectional characters from public display names.
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069]/g, '')
    .trim()
    .replace(/\s+/g, ' ');

  const limited = Array.from(cleaned).slice(0, 24).join('');
  return limited.length > 0 ? limited : Array.from(userId).slice(0, 24).join('');
}

/**
 * Turns normalized public-chat comments into game answers.
 *
 * This class deliberately does not connect to TikTok and does not mutate game
 * state. The room runtime must provision a local player when shouldCreatePlayer
 * is true, then dispatch PLAYER_JOIN and ANSWER using the persisted local player id.
 */
export class TikTokAnswerRouter {
  private readonly seenEventIds = new Set<string>();
  private readonly answeredByQuestion = new Map<string, Set<string>>();

  constructor(private readonly maxRememberedEventIds = 5_000) {
    if (!Number.isInteger(maxRememberedEventIds) || maxRememberedEventIds < 1) {
      throw new Error('maxRememberedEventIds must be a positive integer.');
    }
  }

  route(comment: TikTokChatComment, context: TikTokAnswerContext): TikTokAnswerDecision {
    if (context.phase !== 'QUESTION') {
      return { accepted: false, reason: 'WRONG_PHASE' };
    }

    if (
      typeof context.questionId !== 'string' ||
      context.questionId.trim().length === 0 ||
      context.questionStartedAt === null ||
      !Number.isFinite(context.questionStartedAt)
    ) {
      return { accepted: false, reason: 'INVALID_QUESTION' };
    }

    if (
      typeof comment.userId !== 'string' ||
      comment.userId.trim().length === 0 ||
      comment.userId.length > 128
    ) {
      return { accepted: false, reason: 'INVALID_IDENTITY' };
    }

    if (!Number.isFinite(comment.receivedAt) || comment.receivedAt < 0) {
      return { accepted: false, reason: 'INVALID_TIMESTAMP' };
    }

    if (comment.receivedAt < context.questionStartedAt) {
      return { accepted: false, reason: 'STALE_COMMENT' };
    }

    const choiceIndex = parseTikTokAnswer(comment.text);
    if (choiceIndex === null) {
      return { accepted: false, reason: 'NOT_AN_ANSWER' };
    }

    const userId = comment.userId.trim();
    const eventId = typeof comment.eventId === 'string' ? comment.eventId.trim() : '';

    if (eventId.length > 0 && this.seenEventIds.has(eventId)) {
      return { accepted: false, reason: 'DUPLICATE_EVENT' };
    }

    const questionId = context.questionId;
    const answered = this.answeredByQuestion.get(questionId);
    if (answered?.has(userId)) {
      return { accepted: false, reason: 'ALREADY_ANSWERED' };
    }

    if (!context.knownViewer && context.viewerCount >= context.maxViewers) {
      return { accepted: false, reason: 'ROOM_FULL' };
    }

    if (eventId.length > 0) {
      this.rememberEventId(eventId);
    }

    const questionAnswers = answered ?? new Set<string>();
    questionAnswers.add(userId);
    this.answeredByQuestion.set(questionId, questionAnswers);

    const displayName = cleanDisplayName(comment.displayName, userId);
    const viewer = {
      externalId: userId,
      pseudo: displayName,
      displayName,
    };

    return {
      accepted: true,
      answer: {
        questionId,
        viewer,
        choiceIndex,
        receivedAt: comment.receivedAt,
        shouldCreatePlayer: !context.knownViewer,
      },
    };
  }

  /** Remove a finished question's answer lock once its room no longer needs it. */
  forgetQuestion(questionId: string): void {
    this.answeredByQuestion.delete(questionId);
  }

  /** Release room-scoped deduplication state when the room closes. */
  clear(): void {
    this.seenEventIds.clear();
    this.answeredByQuestion.clear();
  }

  private rememberEventId(eventId: string): void {
    this.seenEventIds.add(eventId);

    if (this.seenEventIds.size > this.maxRememberedEventIds) {
      const oldest = this.seenEventIds.values().next().value as string | undefined;
      if (oldest !== undefined) {
        this.seenEventIds.delete(oldest);
      }
    }
  }
}
