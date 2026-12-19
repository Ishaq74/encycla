import type { PublicRoomState } from '../../shared/types';
import { OPTION_LETTERS } from './format';

export interface LiveAnswer {
  playerId: string;
  name: string;
  /** Known only after the reveal (`room.results`). */
  letter: string | null;
  correct: boolean | null;
}

/**
 * Latest TikTok viewer answers to show on the phone live stage: letters after the
 * reveal, otherwise the viewers who have already locked an answer this question.
 */
export function latestAnswers(room: PublicRoomState, limit = 6): LiveAnswer[] {
  const names = new Map(room.players.map((player) => [player.id, player.displayName]));
  if (room.results && room.results.length > 0) {
    return room.results
      .filter((result) => result.choiceIndex !== null)
      .slice(-limit)
      .reverse()
      .map((result) => ({
        playerId: result.playerId,
        name: names.get(result.playerId) ?? result.playerId,
        letter: result.choiceIndex !== null ? (OPTION_LETTERS[result.choiceIndex] ?? null) : null,
        correct: result.correct,
      }));
  }
  const questionId = room.question?.id;
  if (!questionId) return [];
  return room.players
    .filter((player) => player.hasAnsweredQuestionId === questionId)
    .sort((a, b) => b.joinedAt - a.joinedAt)
    .slice(0, limit)
    .map((player) => ({
      playerId: player.id,
      name: player.displayName,
      letter: null,
      correct: null,
    }));
}
