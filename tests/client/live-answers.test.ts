import { describe, expect, it } from 'vitest';
import { latestAnswers } from '../../client/lib/liveAnswers';
import type { PublicPlayer, PublicRoomState, PlayerResult } from '../../shared/types';

function player(
  partial: Partial<PublicPlayer> & Pick<PublicPlayer, 'id' | 'displayName'>,
): PublicPlayer {
  return {
    pseudo: partial.displayName,
    avatar: '🦊',
    score: 0,
    lives: 3,
    streak: 0,
    bestStreak: 0,
    correctCount: 0,
    wrongCount: 0,
    timeoutCount: 0,
    totalResponseMs: 0,
    isReady: false,
    status: 'CONNECTED',
    isHost: false,
    joinedAt: 1,
    hasAnsweredQuestionId: null,
    ...partial,
  };
}

function room(partial: Partial<PublicRoomState>): PublicRoomState {
  return {
    stateVersion: 1,
    serverNow: 0,
    roomCode: 'ABC123',
    mode: 'CLASSIC',
    difficulty: null,
    category: null,
    language: 'fr',
    isPublic: false,
    isTikTok: true,
    isSolo: false,
    tiktokConnected: true,
    phase: 'QUESTION',
    pausedFrom: null,
    level: 1,
    totalLevels: 4,
    questionIndex: 0,
    questionsPerLevel: 5,
    totalQuestionsAnswered: 0,
    phaseStartedAt: null,
    phaseEndsAt: null,
    pausedAt: null,
    remainingMs: null,
    phaseToken: null,
    hostId: null,
    matchId: null,
    settings: {
      maxPlayers: 100,
      timerMs: 15000,
      lifePolicy: 'persist',
      articlePolicy: 'auto',
      autoAdvanceMs: 8000,
      isTikTok: true,
      isPublic: false,
    },
    players: [],
    question: null,
    reveal: null,
    results: null,
    finalRanking: null,
    winnerId: null,
    ...partial,
  };
}

describe('latestAnswers', () => {
  it('lists viewers who have already locked an answer during the question', () => {
    const state = room({
      question: {
        id: 'q1',
        questionText: '?',
        options: ['a', 'b', 'c', 'd'],
        image: null,
      },
      players: [
        player({ id: '1', displayName: 'camille_live', hasAnsweredQuestionId: 'q1', joinedAt: 2 }),
        player({ id: '2', displayName: 'waiting', hasAnsweredQuestionId: null, joinedAt: 3 }),
        player({ id: '3', displayName: 'yanis.tv', hasAnsweredQuestionId: 'q1', joinedAt: 1 }),
      ],
    });
    expect(latestAnswers(state).map((row) => row.name)).toEqual(['camille_live', 'yanis.tv']);
    expect(latestAnswers(state)[0]?.letter).toBeNull();
  });

  it('shows letters after the reveal, most recent first, and ignores timeouts', () => {
    const results: PlayerResult[] = [
      {
        playerId: '1',
        choiceIndex: 0,
        correct: true,
        timedOut: false,
        responseTimeMs: 400,
        pointsAwarded: 100,
      },
      {
        playerId: '2',
        choiceIndex: null,
        correct: false,
        timedOut: true,
        responseTimeMs: null,
        pointsAwarded: 0,
      },
      {
        playerId: '3',
        choiceIndex: 2,
        correct: false,
        timedOut: false,
        responseTimeMs: 800,
        pointsAwarded: 0,
      },
    ];
    const state = room({
      phase: 'REVEAL',
      results,
      players: [
        player({ id: '1', displayName: 'camille_live' }),
        player({ id: '2', displayName: 'late' }),
        player({ id: '3', displayName: 'yanis.tv' }),
      ],
    });
    expect(latestAnswers(state)).toEqual([
      { playerId: '3', name: 'yanis.tv', letter: 'C', correct: false },
      { playerId: '1', name: 'camille_live', letter: 'A', correct: true },
    ]);
  });
});
