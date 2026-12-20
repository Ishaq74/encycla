import { DEFAULT_LANGUAGE, type Language } from '../../shared/languages';
import type {
  Difficulty,
  GameMode,
  LabelForm,
  PublicPlayer,
  PublicRoomState,
  RoomPhase,
} from '../../shared/types';
import type { PlayerIdentity } from './events';
import { localizeQuestion, optionFormsOf, textLanguageOf } from './questions';
import { MAX_LIVES, difficultyForClassicLevel } from './scoring';
import type { GameState, PlayerState, QuestionRuntime } from './types';
import { publicQuestionId } from './types';

export const COUNTDOWN_MS = 3000;
export const REVEAL_MS = 2500;
export const ARTICLE_MS = 30_000; // Keep article reading time; Continue unlocks after 5 seconds.
export const TIKTOK_ARTICLE_MS = 8000;
export const LEVEL_COMPLETE_MS = 15_000;
export const MATCH_OVER_TTL_MS = 10 * 60_000;
export const PAUSE_AUTO_RESUME_MS = 2 * 60_000;
export const DISCONNECT_GRACE_MS = 30_000;
export const ROOM_INACTIVITY_MS = 10 * 60_000;

export interface CreateRoomOptions {
  roomCode: string;
  mode: GameMode;
  difficulty: Difficulty | null;
  category: string | null;
  /** Default content language; CONTEST projects each player's selected language. */
  language?: Language;
  isPublic: boolean;
  isTikTok: boolean;
  isSolo: boolean;
  host: PlayerIdentity | null;
  maxPlayers?: number;
  timerMs?: number;
  now: number;
}

export function modeShape(mode: GameMode): { totalLevels: number; questionsPerLevel: number } {
  switch (mode) {
    case 'CLASSIC':
      return { totalLevels: 10, questionsPerLevel: 20 };
    case 'SUBJECT':
      return { totalLevels: 1, questionsPerLevel: 20 };
    case 'CONTEST':
      return { totalLevels: 1, questionsPerLevel: 10 };
  }
}

export function createPlayer(
  identity: PlayerIdentity,
  joinedAt: number,
  lives: number,
  fallbackLanguage: Language = DEFAULT_LANGUAGE,
): PlayerState {
  return {
    id: identity.id,
    pseudo: identity.pseudo,
    displayName: identity.displayName ?? identity.pseudo,
    avatar: identity.avatar ?? '?',
    language: identity.language ?? fallbackLanguage,
    score: 0,
    lives,
    streak: 0,
    bestStreak: 0,
    correctCount: 0,
    wrongCount: 0,
    timeoutCount: 0,
    totalResponseMs: 0,
    isReady: false,
    status: 'CONNECTED',
    joinedAt,
    disconnectedAt: null,
    answer: null,
  };
}

export function createGameState(options: CreateRoomOptions): GameState {
  const shape = modeShape(options.mode);
  const isTikTok = options.isTikTok;
  const maxPlayers = options.maxPlayers ?? (isTikTok ? 100 : options.mode === 'CONTEST' ? 2 : 8);
  const timerMs = options.timerMs ?? 15_000;
  const players: Record<string, PlayerState> = {};

  if (options.host) {
    players[options.host.id] = createPlayer(
      options.host,
      options.now,
      options.mode === 'CONTEST' ? 0 : MAX_LIVES,
      options.language ?? DEFAULT_LANGUAGE,
    );
  }

  return {
    roomCode: options.roomCode,
    mode: options.mode,
    difficulty: options.difficulty,
    category: options.category,
    language: options.language ?? DEFAULT_LANGUAGE,
    isPublic: options.isPublic,
    isTikTok,
    isSolo: options.isSolo,
    tiktokConnected: false,
    hostId: isTikTok ? null : (options.host?.id ?? null),
    settings: {
      maxPlayers,
      timerMs,
      lifePolicy: options.isSolo ? 'refill_on_level' : 'persist',
      articlePolicy: isTikTok ? 'auto' : 'manual',
      autoAdvanceMs: isTikTok ? TIKTOK_ARTICLE_MS : null,
      isTikTok,
      isPublic: options.isPublic,
    },
    phase: 'LOBBY',
    pausedFrom: null,
    phaseStartedAt: null,
    phaseEndsAt: null,
    pausedAt: null,
    remainingMsWhenPaused: null,
    phaseToken: null,
    stateVersion: 1,
    level: 1,
    totalLevels: shape.totalLevels,
    questionIndex: 0,
    questionsPerLevel: shape.questionsPerLevel,
    questionsResolvedThisLevel: 0,
    totalQuestionsAnswered: 0,
    players,
    question: null,
    preloadedQuestion: null,
    usedQuestionIds: [],
    questionParticipantIds: [],
    continueReady: [],
    lastReveal: null,
    lastQuestion: null,
    lastResults: null,
    matchId: null,
    matchStartedAt: null,
    matchStatus: null,
    joinedPlayerCount: options.host ? 1 : 0,
    finalRanking: null,
    winnerId: null,
    shouldEndAfterReveal: false,
    tiktokPausePending: false,
    lastActivityAt: options.now,
    closedReason: null,
  };
}

export function isActive(player: PlayerState): boolean {
  return player.status === 'CONNECTED' || player.status === 'DISCONNECTED';
}

export function isConnectedActive(player: PlayerState): boolean {
  return player.status === 'CONNECTED';
}

export function activePlayers(state: GameState): PlayerState[] {
  return sortedPlayers(state).filter(isActive);
}

export function connectedActivePlayers(state: GameState): PlayerState[] {
  return sortedPlayers(state).filter(isConnectedActive);
}

export function activeCount(state: GameState): number {
  return activePlayers(state).length;
}

export function connectedCount(state: GameState): number {
  return connectedActivePlayers(state).length;
}

export function sortedPlayers(state: GameState): PlayerState[] {
  return Object.values(state.players).sort(
    (left, right) => left.joinedAt - right.joinedAt || left.id.localeCompare(right.id),
  );
}

export function difficultyForState(state: GameState): Difficulty {
  if (state.mode === 'CONTEST') {
    return 'Adventurer';
  }
  if (state.mode === 'SUBJECT') {
    return state.difficulty ?? 'Novice';
  }
  return difficultyForClassicLevel(state.level);
}

export function questionTimerMs(state: GameState): number {
  return state.settings.timerMs;
}

export function phaseDurationMs(state: GameState, phase: RoomPhase): number | null {
  switch (phase) {
    case 'COUNTDOWN':
      return COUNTDOWN_MS;
    case 'QUESTION':
      return questionTimerMs(state);
    case 'REVEAL':
      return REVEAL_MS;
    case 'ARTICLE':
      return state.isTikTok ? TIKTOK_ARTICLE_MS : ARTICLE_MS;
    case 'LEVEL_COMPLETE':
      return LEVEL_COMPLETE_MS;
    case 'MATCH_OVER':
      return MATCH_OVER_TTL_MS;
    case 'LOBBY':
    case 'PAUSED':
    case 'CLOSED':
      return null;
  }
}

export function isFinalQuestion(state: GameState): boolean {
  return (
    state.level >= state.totalLevels && state.questionsResolvedThisLevel >= state.questionsPerLevel
  );
}

export function phaseShowsReveal(phase: RoomPhase): boolean {
  return (
    phase === 'REVEAL' ||
    phase === 'ARTICLE' ||
    phase === 'LEVEL_COMPLETE' ||
    phase === 'MATCH_OVER'
  );
}

/** What players see during QUESTION: nothing that names the answer (no subject, no bank id). */
function publicQuestion(question: QuestionRuntime, language: Language) {
  const localized = localizeQuestion(question.question, language);
  const translatedForms = optionFormsOf(question.question, language);
  const options = question.optionOrder.map((index) => localized.options[index] as string);
  const optionForms = translatedForms
    ? question.optionOrder.map((index) => translatedForms[index] ?? null)
    : question.optionForms;
  return {
    id: publicQuestionId(question),
    questionText: localized.questionText,
    options,
    ...(optionForms ? { optionForms } : {}),
    // Only the picture and its generic alternative text: credit, licence and file page name the
    // file (and often the answer), so they wait for the reveal.
    image: localized.image ? { url: localized.image.url, alt: localized.image.alt } : null,
  };
}

function publicReveal(question: QuestionRuntime, language: Language) {
  const localized = localizeQuestion(question.question, language);
  const translatedForms = optionFormsOf(question.question, language);
  const optionForms = translatedForms
    ? question.optionOrder.map((index) => translatedForms[index] ?? null)
    : question.optionForms;
  const image = localized.image;
  const sourceLanguage = question.question.translations
    ? textLanguageOf(question.question, language)
    : (question.textLanguage ?? language);
  return {
    questionId: publicQuestionId(question),
    subject: localized.subject,
    ...(optionForms?.[question.correctIndex]
      ? { subjectForm: optionForms[question.correctIndex] as LabelForm }
      : {}),
    questionText: localized.questionText,
    options: question.optionOrder.map((index) => localized.options[index] as string),
    ...(optionForms ? { optionForms } : {}),
    correctIndex: question.correctIndex,
    explanation: localized.explanation,
    articleTitle: localized.articleTitle,
    articleBody: localized.articleBody,
    textLanguage: sourceLanguage,
    ...(localized.source ? { articleUrl: localized.source.url } : {}),
    image: image
      ? {
          url: image.url,
          alt: image.alt,
          ...(image.credit ? { credit: image.credit } : {}),
          ...(image.license ? { license: image.license } : {}),
          ...(image.sourceUrl ? { sourceUrl: image.sourceUrl } : {}),
        }
      : null,
  };
}

export function toPublicState(
  state: GameState,
  serverNow: number,
  language: Language = state.language,
): PublicRoomState {
  const players: PublicPlayer[] = sortedPlayers(state).map((player) => ({
    id: player.id,
    pseudo: player.pseudo,
    displayName: player.displayName,
    avatar: player.avatar,
    score: player.score,
    lives: player.lives,
    streak: player.streak,
    bestStreak: player.bestStreak,
    correctCount: player.correctCount,
    wrongCount: player.wrongCount,
    timeoutCount: player.timeoutCount,
    totalResponseMs: player.totalResponseMs,
    isReady: player.isReady,
    status: player.status,
    isHost: player.id === state.hostId,
    joinedAt: player.joinedAt,
    hasAnsweredQuestionId: player.answer?.questionId ?? null,
  }));

  const questionVisible =
    state.question !== null &&
    (state.phase === 'QUESTION' || (state.phase === 'PAUSED' && state.pausedFrom === 'QUESTION'));
  const revealVisible =
    state.lastReveal !== null &&
    (phaseShowsReveal(state.phase) ||
      (state.phase === 'PAUSED' &&
        state.pausedFrom !== null &&
        phaseShowsReveal(state.pausedFrom)));

  return {
    stateVersion: state.stateVersion,
    serverNow,
    roomCode: state.roomCode,
    mode: state.mode,
    difficulty: state.difficulty,
    category: state.category,
    language,
    isPublic: state.isPublic,
    isTikTok: state.isTikTok,
    isSolo: state.isSolo,
    tiktokConnected: state.tiktokConnected,
    phase: state.phase,
    pausedFrom: state.pausedFrom,
    level: state.level,
    totalLevels: state.totalLevels,
    questionIndex: state.questionIndex,
    questionsPerLevel: state.questionsPerLevel,
    totalQuestionsAnswered: state.totalQuestionsAnswered,
    phaseStartedAt: state.phaseStartedAt,
    phaseEndsAt: state.phaseEndsAt,
    pausedAt: state.pausedAt,
    remainingMs: state.phase === 'PAUSED' ? state.remainingMsWhenPaused : null,
    phaseToken: state.phaseToken,
    hostId: state.hostId,
    matchId: state.matchId,
    settings: { ...state.settings },
    players,
    question: questionVisible && state.question ? publicQuestion(state.question, language) : null,
    reveal:
      revealVisible && state.lastQuestion
        ? publicReveal(state.lastQuestion, language)
        : revealVisible && state.lastReveal
          ? { ...state.lastReveal }
          : null,
    results:
      revealVisible && state.lastResults
        ? state.lastResults.map((result) => ({ ...result }))
        : null,
    finalRanking:
      state.phase === 'MATCH_OVER' && state.finalRanking
        ? state.finalRanking.map((entry) => ({ ...entry }))
        : null,
    winnerId: state.phase === 'MATCH_OVER' ? state.winnerId : null,
  };
}
