export type TikTokVoteDecision =
  | 'accepted'
  | 'stale-question'
  | 'duplicate-event'
  | 'already-answered';

/**
 * In-memory idempotency guard for the current question in one room.
 *
 * Call beginQuestion whenever the engine advances to another question.
 * The room runtime remains responsible for checking the game phase and
 * forwarding accepted answers to the authoritative game engine.
 */
export class TikTokVoteGate {
  private questionId: string | null = null;
  private readonly eventIds = new Set<string>();
  private readonly voterIds = new Set<string>();

  beginQuestion(questionId: string): void {
    if (!questionId.trim()) {
      throw new Error('A question ID is required.');
    }

    if (this.questionId === questionId) {
      return;
    }

    this.questionId = questionId;
    this.eventIds.clear();
    this.voterIds.clear();
  }

  claim(questionId: string, userId: string, eventId: string): TikTokVoteDecision {
    if (this.questionId === null || questionId !== this.questionId) {
      return 'stale-question';
    }

    if (!userId.trim() || !eventId.trim()) {
      throw new Error('A TikTok user ID and event ID are required.');
    }

    if (this.eventIds.has(eventId)) {
      return 'duplicate-event';
    }
    this.eventIds.add(eventId);

    if (this.voterIds.has(userId)) {
      return 'already-answered';
    }
    this.voterIds.add(userId);

    return 'accepted';
  }
}
