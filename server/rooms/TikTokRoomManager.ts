import { randomUUID } from 'node:crypto';
import type { PublicRoomState } from '../../shared/types';
import { hashToken, generateOpaqueToken, tokenHashesEqual } from '../security/tokens';
import type { Persistence, NewPlayer } from '../persistence/repositories';
import { pseudoNormalized } from '../services/session-service';
import { reduce, tick, createGameState, toPublicState } from '../game/engine';
import type { GameEvent } from '../game/events';
import type {
  EngineDeps,
  EngineEffect,
  EngineError,
  GameState,
  MatchRecord,
  ScoreRecord,
} from '../game/types';
import { TikTokAnswerRouter, type TikTokAnswerDecision } from '../tiktok/answer-router';
import type { TikTokChatComment } from '../tiktok/types';
import type { TikTokChatAdapter, TikTokChatConnection } from '../tiktok/adapter';

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_CODE_LENGTH = 6;
const MAX_TIMER_MS = 30_000;
const MIN_TIMER_MS = 10_000;

export interface CreateTikTokRoomInput {
  mode: 'CLASSIC' | 'SUBJECT';
  category?: string | null;
  difficulty?: 'Novice' | 'Adventurer' | 'Wizard' | null;
  timerMs?: number;
  tiktokUsername?: string;
}

export interface CreatedTikTokRoom {
  roomCode: string;
  controlToken: string;
}

export type TikTokControlAction = 'start' | 'pause' | 'resume' | 'skip' | 'close';

export type TikTokRoomErrorCode =
  | 'ROOM_NOT_FOUND'
  | 'AUTH_INVALID'
  | 'VALIDATION_ERROR'
  | 'CATEGORY_INSUFFICIENT_QUESTIONS'
  | 'INVALID_PHASE'
  | 'NOT_CONNECTED'
  | 'ROOM_FULL'
  | 'ANSWER_REJECTED'
  | EngineError['code'];

export class TikTokRoomError extends Error {
  constructor(
    readonly code: TikTokRoomErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'TikTokRoomError';
  }
}

interface ManagedRoom {
  state: GameState;
  controlTokenHash: string;
  answerRouter: TikTokAnswerRouter;
  timer: NodeJS.Timeout | null;
  createdAt: number;
  closedAt: number | null;
  chatConnection: TikTokChatConnection | null;
}

type TikTokDifficulty = 'Novice' | 'Adventurer' | 'Wizard';

function isDifficulty(value: unknown): value is TikTokDifficulty {
  return value === 'Novice' || value === 'Adventurer' || value === 'Wizard';
}

function normalizeTikTokUsername(value: string): string {
  const cleaned = value.trim().replace(/^@/, '');
  if (!/^[a-zA-Z0-9._]{2,24}$/.test(cleaned)) {
    throw new TikTokRoomError(
      'VALIDATION_ERROR',
      'tiktokUsername must be a TikTok @username (2–24 letters, numbers, dots or underscores).',
    );
  }
  return cleaned;
}

function generateRoomCode(): string {
  let code = '';
  for (let index = 0; index < ROOM_CODE_LENGTH; index += 1) {
    code += ROOM_CODE_ALPHABET[Math.floor(Math.random() * ROOM_CODE_ALPHABET.length)];
  }
  return code;
}

function questionCountForCategory(
  questions: readonly { category: string }[],
  category: string,
): number {
  return questions.filter((question) => question.category === category).length;
}

/**
 * In-memory TikTok room runtime backed by the authoritative game engine.
 *
 * The manager is deliberately provider-neutral. A server-side TikTokChatAdapter
 * must call setConnectionState() and ingestComment(); no TikTok credential is
 * accepted by this class or returned to the browser.
 */
export class TikTokRoomManager {
  private readonly rooms = new Map<string, ManagedRoom>();
  private readonly deps: EngineDeps;

  constructor(
    private readonly persistence: Persistence,
    private readonly chatAdapter: TikTokChatAdapter | null = null,
  ) {
    this.deps = {
      now: Date.now,
      random: Math.random,
      idFactory: randomUUID,
      questions: {
        getQuestions: () => this.persistence.questions.listApproved(),
      },
    };
  }

  createRoom(input: CreateTikTokRoomInput): CreatedTikTokRoom {
    if (input.mode !== 'CLASSIC' && input.mode !== 'SUBJECT') {
      throw new TikTokRoomError('VALIDATION_ERROR', 'TikTok rooms support CLASSIC or SUBJECT.');
    }

    const timerMs = input.timerMs ?? 15_000;
    if (!Number.isInteger(timerMs) || timerMs < MIN_TIMER_MS || timerMs > MAX_TIMER_MS) {
      throw new TikTokRoomError(
        'VALIDATION_ERROR',
        'timerMs must be between 10000 and 30000 milliseconds.',
      );
    }

    let category: string | null = null;
    let difficulty: TikTokDifficulty | null = null;

    if (input.mode === 'SUBJECT') {
      if (
        typeof input.category !== 'string' ||
        input.category.trim().length === 0 ||
        !isDifficulty(input.difficulty)
      ) {
        throw new TikTokRoomError(
          'VALIDATION_ERROR',
          'SUBJECT rooms require a category and difficulty.',
        );
      }

      category = input.category.trim();
      difficulty = input.difficulty;
      if (questionCountForCategory(this.persistence.questions.listApproved(), category) < 20) {
        throw new TikTokRoomError(
          'CATEGORY_INSUFFICIENT_QUESTIONS',
          'The selected category needs at least 20 approved questions.',
        );
      }
    } else if (input.category != null || input.difficulty != null) {
      throw new TikTokRoomError(
        'VALIDATION_ERROR',
        'CLASSIC rooms do not accept category or difficulty overrides.',
      );
    }

    const tiktokUsername =
      this.chatAdapter === null
        ? null
        : typeof input.tiktokUsername === 'string'
          ? normalizeTikTokUsername(input.tiktokUsername)
          : (() => {
              throw new TikTokRoomError(
                'VALIDATION_ERROR',
                'tiktokUsername is required when the TikTok chat provider is configured.',
              );
            })();

    const roomCode = this.createUniqueRoomCode();
    const controlToken = generateOpaqueToken('ctl_');
    const now = Date.now();
    const state = createGameState({
      roomCode,
      mode: input.mode,
      difficulty,
      category,
      isPublic: false,
      isTikTok: true,
      isSolo: false,
      host: null,
      maxPlayers: 100,
      timerMs,
      now,
    });

    this.rooms.set(roomCode, {
      state,
      controlTokenHash: hashToken(controlToken),
      answerRouter: new TikTokAnswerRouter(),
      timer: null,
      createdAt: now,
      closedAt: null,
      chatConnection: null,
    });

    if (tiktokUsername) {
      void this.connectChat(roomCode, tiktokUsername);
    }

    return { roomCode, controlToken };
  }

  /** Whether a server-side provider has been configured. */
  hasChatProvider(): boolean {
    return this.chatAdapter !== null;
  }

  /** Mark the provider connection status; a TikTok room cannot start while offline. */
  setConnectionState(roomCode: string, connected: boolean): void {
    this.dispatch(roomCode, { type: 'TIKTOK_CONNECTION_CHANGED', connected });
  }

  getStageState(roomCode: string): PublicRoomState {
    const room = this.getRoom(roomCode);
    return toPublicState(room.state, Date.now());
  }

  getControlState(roomCode: string, controlToken: string): PublicRoomState {
    const room = this.getRoom(roomCode);
    this.assertControlToken(room, controlToken);
    return toPublicState(room.state, Date.now());
  }

  control(roomCode: string, controlToken: string, action: TikTokControlAction): PublicRoomState {
    const room = this.getRoom(roomCode);
    this.assertControlToken(room, controlToken);

    let event: GameEvent;
    switch (action) {
      case 'start':
        event = { type: 'GAME_START', actorId: null, isControl: true };
        break;
      case 'pause':
        event = { type: 'HOST_PAUSE', actorId: null, isControl: true };
        break;
      case 'resume':
        event = { type: 'HOST_RESUME', actorId: null, isControl: true };
        break;
      case 'skip':
        event = { type: 'HOST_SKIP', actorId: null, isControl: true };
        break;
      case 'close':
        event = { type: 'HOST_CLOSE', actorId: null, isControl: true };
        break;
    }

    const result = this.dispatch(roomCode, event);
    if (result.error) {
      throw new TikTokRoomError(result.error.code, result.error.message);
    }
    return toPublicState(result.state, Date.now());
  }

  /**
   * Route a normalized TikTok chat comment into the game.
   * The provider's external user id is resolved to a local Encycla player UUID.
   */
  ingestComment(roomCode: string, comment: TikTokChatComment): TikTokAnswerDecision {
    const room = this.getRoom(roomCode);
    const existing = this.persistence.players.findByProviderExternal('tiktok', comment.userId);
    const member = existing !== null && room.state.players[existing.id] !== undefined;

    const decision = room.answerRouter.route(comment, {
      phase: room.state.phase,
      questionId: room.state.question?.question.id ?? null,
      questionStartedAt: room.state.phaseStartedAt,
      viewerCount: room.state.joinedPlayerCount,
      maxViewers: room.state.settings.maxPlayers,
      knownViewer: member,
    });

    if (!decision.accepted) {
      return decision;
    }

    const player =
      existing ??
      this.createTikTokPlayer(decision.answer.viewer.externalId, decision.answer.viewer.pseudo);

    if (!room.state.players[player.id]) {
      const joined = this.dispatch(roomCode, {
        type: 'PLAYER_JOIN',
        player: {
          id: player.id,
          pseudo: player.pseudo,
          displayName: player.pseudo,
          avatar: player.avatar,
        },
      });
      if (!joined.state.players[player.id]) {
        return { accepted: false, reason: 'ROOM_FULL' };
      }
    }

    const answered = this.dispatch(
      roomCode,
      {
        type: 'ANSWER',
        playerId: player.id,
        questionId: decision.answer.questionId,
        choiceIndex: decision.answer.choiceIndex,
      },
      decision.answer.receivedAt,
    );

    if (answered.error) {
      throw new TikTokRoomError(answered.error.code, answered.error.message);
    }

    return decision;
  }

  close(): void {
    for (const room of this.rooms.values()) {
      if (room.timer) {
        clearTimeout(room.timer);
        room.timer = null;
      }
      room.answerRouter.clear();
      if (room.chatConnection) {
        void room.chatConnection.disconnect().catch(() => undefined);
        room.chatConnection = null;
      }
    }
    this.rooms.clear();
  }

  private async connectChat(roomCode: string, username: string): Promise<void> {
    if (!this.chatAdapter) return;
    try {
      const connection = await this.chatAdapter.connect(username, {
        onStatus: (status) => {
          const room = this.rooms.get(roomCode);
          if (!room || room.state.phase === 'CLOSED') return;
          this.setConnectionState(roomCode, status === 'connected');
        },
        onComment: (comment) => {
          const room = this.rooms.get(roomCode);
          if (!room || room.state.phase === 'CLOSED') return;
          try {
            this.ingestComment(roomCode, comment);
          } catch {
            // Invalid or out-of-phase comments must never crash the room runtime.
          }
        },
      });

      const room = this.rooms.get(roomCode);
      if (!room || room.state.phase === 'CLOSED') {
        await connection.disconnect();
        return;
      }
      room.chatConnection = connection;
    } catch {
      const room = this.rooms.get(roomCode);
      if (room && room.state.phase !== 'CLOSED') {
        this.setConnectionState(roomCode, false);
      }
    }
  }

  private createTikTokPlayer(externalId: string, pseudo: string) {
    const now = Date.now();
    const player: NewPlayer = {
      id: randomUUID(),
      provider: 'tiktok',
      externalId,
      pseudo,
      pseudoNormalized: pseudoNormalized(pseudo),
      avatar: '?',
      createdAt: now,
      updatedAt: now,
    };
    return this.persistence.players.create(player);
  }

  private createUniqueRoomCode(): string {
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const code = generateRoomCode();
      if (!this.rooms.has(code)) {
        return code;
      }
    }
    throw new TikTokRoomError('VALIDATION_ERROR', 'Unable to allocate a unique room code.');
  }

  private getRoom(roomCode: string): ManagedRoom {
    const room = this.rooms.get(roomCode.toUpperCase());
    if (!room || room.state.phase === 'CLOSED') {
      throw new TikTokRoomError('ROOM_NOT_FOUND', 'The TikTok room does not exist or is closed.');
    }
    return room;
  }

  private assertControlToken(room: ManagedRoom, token: string): void {
    if (!token || !tokenHashesEqual(hashToken(token), room.controlTokenHash)) {
      throw new TikTokRoomError('AUTH_INVALID', 'The control token is invalid.');
    }
  }

  private dispatch(roomCode: string, event: GameEvent, eventTime?: number) {
    const room = this.getRoom(roomCode);
    const previousQuestionId = room.state.question?.question.id ?? null;
    const deps = eventTime === undefined ? this.deps : { ...this.deps, now: () => eventTime };
    const result = reduce(room.state, event, deps);
    if (result.state !== room.state) {
      room.state = result.state;
      const nextQuestionId = room.state.question?.question.id ?? null;
      if (previousQuestionId && previousQuestionId !== nextQuestionId) {
        room.answerRouter.forgetQuestion(previousQuestionId);
      }
    }
    this.applyEffects(room, result.effects);
    return result;
  }

  private advance(roomCode: string): void {
    const room = this.rooms.get(roomCode);
    if (!room || room.state.phase === 'CLOSED') {
      return;
    }
    room.timer = null;
    const result = tick(room.state, Date.now(), this.deps);
    if (result.state !== room.state) {
      const previousQuestionId = room.state.question?.question.id ?? null;
      room.state = result.state;
      const nextQuestionId = room.state.question?.question.id ?? null;
      if (previousQuestionId && previousQuestionId !== nextQuestionId) {
        room.answerRouter.forgetQuestion(previousQuestionId);
      }
    }
    this.applyEffects(room, result.effects);
  }

  private applyEffects(room: ManagedRoom, effects: EngineEffect[]): void {
    for (const effect of effects) {
      switch (effect.type) {
        case 'CANCEL_SCHEDULE':
          if (room.timer) {
            clearTimeout(room.timer);
            room.timer = null;
          }
          break;
        case 'SCHEDULE_PHASE':
          if (room.timer) {
            clearTimeout(room.timer);
          }
          room.timer = setTimeout(
            () => this.advance(room.state.roomCode),
            Math.max(0, effect.at - Date.now()),
          );
          room.timer.unref();
          break;
        case 'PERSIST_MATCH_STARTED':
          this.persistMatchStarted(effect.match, effect.players);
          break;
        case 'PERSIST_SCORES':
          if (room.state.matchId) {
            this.persistence.matches.updateScores(room.state.matchId, effect.scores);
          }
          break;
        case 'PERSIST_MATCH_COMPLETED':
          this.persistence.matches.complete(room.state.matchId ?? '', effect.results, Date.now());
          break;
        case 'PERSIST_MATCH_ABANDONED':
          this.persistence.matches.abandon(effect.matchId, Date.now());
          break;
        case 'EMIT_ROOM_CLOSED':
          room.closedAt = Date.now();
          room.answerRouter.clear();
          if (room.chatConnection) {
            void room.chatConnection.disconnect().catch(() => undefined);
            room.chatConnection = null;
          }
          break;
        case 'BROADCAST_STATE':
        case 'EMIT_PLAYER_LOCKED':
        case 'LOG':
        case 'REQUEUE_PUBLIC_PLAYERS':
          break;
      }
    }
  }

  private persistMatchStarted(match: MatchRecord, scores: ScoreRecord[]): void {
    this.persistence.matches.create(match, scores, match.startedAt);
  }
}
