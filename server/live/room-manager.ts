import { randomBytes, randomUUID } from 'node:crypto';
import { CATEGORY_VALUES, type QuestionCategory, type QuestionRecord } from '../../shared/schemas';
import type { GameMode, PublicRoomState } from '../../shared/types';
import { createGameState, reduce, tick, toPublicState } from '../game/engine';
import type { GameEvent } from '../game/events';
import type { EngineDeps, GameState } from '../game/types';
import type { Persistence, PlayerRecord } from '../persistence/repositories';
import { generateOpaqueToken, hashToken, tokenHashesEqual } from '../security/tokens';
import { validatePseudo, pseudoNormalized } from '../services/session-service';
import { parseTikTokAnswer } from '../tiktok/parse-answer';
import { TikTokVoteGate } from '../tiktok/vote-gate';
import { TikRelayChatAdapter } from '../tiktok/tikrelay-adapter';
import type { TikTokChatAdapter, TikTokChatMessage, TikTokChatStatus } from '../tiktok/types';

export type LiveRoomAction = 'start' | 'pause' | 'resume' | 'skip' | 'close';

export interface CreateLiveRoomInput {
  tiktokUsername: string;
  mode?: 'CLASSIC' | 'SUBJECT';
  category?: string | null;
  difficulty?: 'Novice' | 'Adventurer' | 'Wizard' | null;
  timerMs?: number;
}

export interface CreatedLiveRoom {
  roomCode: string;
  controlToken: string;
  stagePath: string;
  state: PublicRoomState;
  chat: Pick<TikTokChatStatus, 'state' | 'sampleData'>;
}

export interface LiveRoomManagerOptions {
  persistence: Persistence;
  questions: readonly QuestionRecord[];
  tikrelayApiKey: string;
  now?: () => number;
  random?: () => number;
  idFactory?: () => string;
  adapterFactory?: () => TikTokChatAdapter;
}

interface LiveRoom {
  state: GameState;
  controlTokenHash: string;
  adapter: TikTokChatAdapter;
  voteGate: TikTokVoteGate;
  currentQuestionId: string | null;
  timer: ReturnType<typeof setTimeout> | null;
  unsubscribe: Array<() => void>;
}

export class LiveRoomError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly statusCode = 400,
  ) {
    super(message);
    this.name = 'LiveRoomError';
  }
}

function makeRoomCode(): string {
  return randomBytes(3).toString('hex').toUpperCase();
}

function normalizeViewerPseudo(message: TikTokChatMessage): string {
  try {
    return validatePseudo(message.displayName || message.uniqueId);
  } catch {
    const suffix = message.userId.replace(/[^A-Za-z0-9]/g, '').slice(-8) || 'viewer';
    return `Viewer ${suffix}`.slice(0, 24);
  }
}

function normalizeDisplayName(value: string, fallback: string): string {
  const clean = value
    .normalize('NFKC')
    .replace(/[\p{Cc}\p{Cf}]/gu, '')
    .trim();
  return (clean || fallback).slice(0, 40);
}

/**
 * Server-side runtime for TikTok rooms. The game engine remains authoritative;
 * the TikTok adapter only delivers normalized comments to this manager.
 */
export class LiveRoomManager {
  private readonly rooms = new Map<string, LiveRoom>();
  private readonly now: () => number;
  private readonly random: () => number;
  private readonly idFactory: () => string;
  private readonly adapterFactory: () => TikTokChatAdapter;

  constructor(private readonly options: LiveRoomManagerOptions) {
    this.now = options.now ?? Date.now;
    this.random = options.random ?? Math.random;
    this.idFactory = options.idFactory ?? randomUUID;
    this.adapterFactory =
      options.adapterFactory ?? (() => new TikRelayChatAdapter({ apiKey: options.tikrelayApiKey }));
  }

  async createRoom(input: CreateLiveRoomInput): Promise<CreatedLiveRoom> {
    if (!input || typeof input !== 'object' || typeof input.tiktokUsername !== 'string') {
      throw new LiveRoomError('VALIDATION_ERROR', 'A TikTok username is required.');
    }

    const username = input.tiktokUsername.trim().replace(/^@/, '');
    if (!/^[A-Za-z0-9._]{2,24}$/.test(username)) {
      throw new LiveRoomError('VALIDATION_ERROR', 'A valid TikTok username is required.');
    }

    if (input.mode !== undefined && input.mode !== 'CLASSIC' && input.mode !== 'SUBJECT') {
      throw new LiveRoomError(
        'VALIDATION_ERROR',
        'The TikTok room mode must be CLASSIC or SUBJECT.',
      );
    }
    const mode: GameMode = input.mode ?? 'CLASSIC';
    const category = input.category ?? null;
    const difficulty = input.difficulty ?? null;
    const timerMs = input.timerMs ?? 15_000;

    if (
      category !== null &&
      (typeof category !== 'string' || !CATEGORY_VALUES.includes(category as QuestionCategory))
    ) {
      throw new LiveRoomError('VALIDATION_ERROR', 'The selected category is not supported.');
    }
    if (
      difficulty !== null &&
      difficulty !== 'Novice' &&
      difficulty !== 'Adventurer' &&
      difficulty !== 'Wizard'
    ) {
      throw new LiveRoomError('VALIDATION_ERROR', 'The selected difficulty is not supported.');
    }

    if (!Number.isInteger(timerMs) || timerMs < 10_000 || timerMs > 30_000) {
      throw new LiveRoomError(
        'VALIDATION_ERROR',
        'The question timer must be between 10 and 30 seconds.',
      );
    }
    if (mode === 'CLASSIC' && (category !== null || difficulty !== null)) {
      throw new LiveRoomError(
        'VALIDATION_ERROR',
        'CLASSIC does not accept a category or difficulty.',
      );
    }
    if (mode === 'SUBJECT') {
      if (!category || !difficulty) {
        throw new LiveRoomError('VALIDATION_ERROR', 'SUBJECT requires a category and difficulty.');
      }
      const available = this.options.questions.filter(
        (question) => question.category === category,
      ).length;
      if (available < 20) {
        throw new LiveRoomError(
          'CATEGORY_INSUFFICIENT_QUESTIONS',
          'This category needs at least 20 approved questions.',
          409,
        );
      }
    }

    let roomCode = makeRoomCode();
    while (this.rooms.has(roomCode)) {
      roomCode = makeRoomCode();
    }

    const controlToken = generateOpaqueToken('ctl_');
    const adapter = this.adapterFactory();
    const now = this.now();
    const state = createGameState({
      roomCode,
      mode,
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

    const room: LiveRoom = {
      state,
      controlTokenHash: hashToken(controlToken),
      adapter,
      voteGate: new TikTokVoteGate(),
      currentQuestionId: null,
      timer: null,
      unsubscribe: [],
    };
    this.rooms.set(roomCode, room);

    room.unsubscribe.push(
      adapter.onStatus((status) => this.handleChatStatus(roomCode, status)),
      adapter.onMessage((message) => this.handleChatMessage(roomCode, message)),
    );

    try {
      await adapter.connect(username);
    } catch {
      // The room remains available in a reconnecting state. Start is rejected
      // by the engine until the provider confirms a real (non-sample) connection.
    }

    return {
      roomCode,
      controlToken,
      stagePath: `/live/${roomCode}`,
      state: this.getPublicState(roomCode),
      chat: this.publicChatStatus(roomCode),
    };
  }

  getPublicState(roomCode: string): PublicRoomState {
    const room = this.rooms.get(roomCode);
    if (!room) {
      throw new LiveRoomError('ROOM_NOT_FOUND', 'LIVE room not found.', 404);
    }
    return toPublicState(room.state, this.now());
  }

  getControlState(
    roomCode: string,
    token: string,
  ): {
    state: PublicRoomState;
    chat: Pick<TikTokChatStatus, 'state' | 'sampleData'>;
  } {
    const room = this.authorize(roomCode, token);
    return {
      state: toPublicState(room.state, this.now()),
      chat: this.safeChatStatus(room.adapter.getStatus()),
    };
  }

  async command(roomCode: string, token: string, action: LiveRoomAction): Promise<PublicRoomState> {
    const room = this.authorize(roomCode, token);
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
      throw new LiveRoomError(result.error.code, result.error.message, 409);
    }

    if (action === 'close') {
      for (const unsubscribe of room.unsubscribe) {
        unsubscribe();
      }
      room.unsubscribe = [];
      await room.adapter.disconnect();
      this.clearTimer(room);
    }

    return toPublicState(room.state, this.now());
  }

  /**
   * Public tick entry point, also used by deterministic tests. Production ticks
   * are scheduled from engine SCHEDULE_PHASE effects.
   */
  tickRoom(roomCode: string, at = this.now()): PublicRoomState {
    const room = this.rooms.get(roomCode);
    if (!room) {
      throw new LiveRoomError('ROOM_NOT_FOUND', 'LIVE room not found.', 404);
    }

    const result = tick(room.state, at, this.engineDeps());
    room.state = result.state;
    this.applyEffects(room, result.effects);
    this.syncQuestionGate(room);
    return toPublicState(room.state, at);
  }

  async closeAll(): Promise<void> {
    const rooms = [...this.rooms.values()];
    this.rooms.clear();

    await Promise.all(
      rooms.map(async (room) => {
        this.clearTimer(room);
        for (const unsubscribe of room.unsubscribe) {
          unsubscribe();
        }
        room.unsubscribe = [];
        await room.adapter.disconnect().catch(() => undefined);
      }),
    );
  }

  private authorize(roomCode: string, token: string): LiveRoom {
    const room = this.rooms.get(roomCode);
    if (!room) {
      throw new LiveRoomError('ROOM_NOT_FOUND', 'LIVE room not found.', 404);
    }
    if (!token || !tokenHashesEqual(room.controlTokenHash, hashToken(token))) {
      throw new LiveRoomError('AUTH_INVALID', 'The control token is invalid.', 401);
    }
    return room;
  }

  private publicChatStatus(roomCode: string): Pick<TikTokChatStatus, 'state' | 'sampleData'> {
    const room = this.rooms.get(roomCode);
    return room
      ? this.safeChatStatus(room.adapter.getStatus())
      : { state: 'disconnected', sampleData: false };
  }

  private safeChatStatus(status: TikTokChatStatus): Pick<TikTokChatStatus, 'state' | 'sampleData'> {
    return {
      state: status.state,
      sampleData: status.sampleData,
    };
  }

  private engineDeps(): EngineDeps {
    return {
      now: this.now,
      random: this.random,
      idFactory: this.idFactory,
      questions: { getQuestions: () => this.options.questions },
    };
  }

  private dispatch(roomCode: string, event: GameEvent) {
    const room = this.rooms.get(roomCode);
    if (!room) {
      throw new LiveRoomError('ROOM_NOT_FOUND', 'LIVE room not found.', 404);
    }

    const result = reduce(room.state, event, this.engineDeps());
    room.state = result.state;
    this.applyEffects(room, result.effects);
    this.syncQuestionGate(room);
    return result;
  }

  private applyEffects(room: LiveRoom, effects: ReturnType<typeof reduce>['effects']): void {
    for (const effect of effects) {
      switch (effect.type) {
        case 'CANCEL_SCHEDULE':
          this.clearTimer(room);
          break;
        case 'SCHEDULE_PHASE': {
          this.clearTimer(room);
          const delay = Math.max(0, effect.at - this.now());
          room.timer = setTimeout(() => {
            room.timer = null;
            this.tickRoom(room.state.roomCode);
          }, delay);
          room.timer.unref?.();
          break;
        }
        case 'PERSIST_MATCH_STARTED':
          this.options.persistence.matches.create(effect.match, effect.players, this.now());
          break;
        case 'PERSIST_SCORES':
          if (room.state.matchId) {
            this.options.persistence.matches.updateScores(
              room.state.matchId,
              effect.scores,
              this.now(),
            );
          }
          break;
        case 'PERSIST_MATCH_COMPLETED':
          this.options.persistence.matches.complete(effect.matchId, effect.results, this.now());
          break;
        case 'PERSIST_MATCH_ABANDONED':
          this.options.persistence.matches.abandon(effect.matchId, this.now());
          break;
        case 'EMIT_ROOM_CLOSED':
          this.clearTimer(room);
          break;
        case 'BROADCAST_STATE':
        case 'EMIT_PLAYER_LOCKED':
        case 'REQUEUE_PUBLIC_PLAYERS':
        case 'LOG':
          break;
      }
    }
  }

  private clearTimer(room: LiveRoom): void {
    if (room.timer) {
      clearTimeout(room.timer);
      room.timer = null;
    }
  }

  private syncQuestionGate(room: LiveRoom): void {
    const questionId =
      room.state.phase === 'QUESTION' ? (room.state.question?.question.id ?? null) : null;
    if (questionId && questionId !== room.currentQuestionId) {
      room.currentQuestionId = questionId;
      room.voteGate.beginQuestion(questionId);
    } else if (!questionId) {
      room.currentQuestionId = null;
    }
  }

  private handleChatStatus(roomCode: string, status: TikTokChatStatus): void {
    const room = this.rooms.get(roomCode);
    if (!room) {
      return;
    }

    const connected = status.state === 'connected' && !status.sampleData;
    if (room.state.tiktokConnected !== connected) {
      this.dispatch(roomCode, { type: 'TIKTOK_CONNECTION_CHANGED', connected });
    }
  }

  private handleChatMessage(roomCode: string, message: TikTokChatMessage): void {
    const room = this.rooms.get(roomCode);
    if (!room || room.state.phase !== 'QUESTION' || !room.state.question) {
      return;
    }

    const parsed = parseTikTokAnswer(message.comment);
    if (!parsed) {
      return;
    }

    const questionId = room.state.question.question.id;
    if (room.currentQuestionId !== questionId) {
      this.syncQuestionGate(room);
    }

    if (room.state.joinedPlayerCount >= room.state.settings.maxPlayers) {
      return;
    }

    const decision = room.voteGate.claim(questionId, message.userId, message.eventId);
    if (decision !== 'accepted') {
      return;
    }

    const player = this.getOrCreateViewer(message);
    if (!room.state.players[player.id]) {
      this.dispatch(roomCode, {
        type: 'PLAYER_JOIN',
        player: {
          id: player.id,
          pseudo: player.pseudo,
          displayName: normalizeDisplayName(message.displayName, player.pseudo),
          avatar: player.avatar,
        },
      });
    }

    if (!room.state.players[player.id]) {
      return;
    }

    this.dispatch(roomCode, {
      type: 'ANSWER',
      playerId: player.id,
      questionId,
      choiceIndex: parsed.choiceIndex,
    });
  }

  private getOrCreateViewer(message: TikTokChatMessage): PlayerRecord {
    const existing = this.options.persistence.players.findByProviderExternal(
      'tiktok',
      message.userId,
    );
    if (existing) {
      return existing;
    }

    const pseudo = normalizeViewerPseudo(message);
    const now = this.now();
    return this.options.persistence.players.create({
      id: this.idFactory(),
      provider: 'tiktok',
      externalId: message.userId,
      pseudo,
      pseudoNormalized: pseudoNormalized(pseudo),
      avatar: '🎮',
      createdAt: now,
      updatedAt: now,
    });
  }
}
