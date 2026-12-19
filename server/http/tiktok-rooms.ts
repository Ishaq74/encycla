import { Router, type Request, type Response } from 'express';
import { extractBearerToken, hashToken, tokenHashesEqual } from '../security/tokens';
import { sendError } from './errors';
import { TikTokRoomError, TikTokRoomManager } from '../rooms/TikTokRoomManager';

function statusFor(error: TikTokRoomError): number {
  switch (error.code) {
    case 'ROOM_NOT_FOUND':
      return 404;
    case 'AUTH_INVALID':
      return 401;
    case 'VALIDATION_ERROR':
      return 400;
    case 'CATEGORY_INSUFFICIENT_QUESTIONS':
      return 409;
    case 'TIKTOK_NOT_CONNECTED':
      return 503;
    case 'ROOM_FULL':
      return 409;
    default:
      return 409;
  }
}

function handleRoomError(response: Response, error: unknown): void {
  if (error instanceof TikTokRoomError) {
    sendError(response, statusFor(error), error.code, error.message);
    return;
  }
  sendError(response, 500, 'INTERNAL_ERROR', 'An unexpected error occurred.');
}

function requireCreator(request: Request, creatorPassword: string | null): boolean {
  if (!creatorPassword) {
    return false;
  }
  const supplied = extractBearerToken(request.header('authorization'));
  return supplied !== null && tokenHashesEqual(hashToken(supplied), hashToken(creatorPassword));
}

function controlToken(request: Request): string | null {
  return extractBearerToken(request.header('authorization'));
}

export function createTikTokRoomsRouter(
  rooms: TikTokRoomManager,
  creatorPassword: string | null,
  publicOrigin: string | null,
): Router {
  const router = Router();

  router.post('/rooms', (request, response) => {
    if (!requireCreator(request, creatorPassword)) {
      sendError(
        response,
        creatorPassword ? 401 : 503,
        creatorPassword ? 'AUTH_REQUIRED' : 'TIKTOK_DISABLED',
        creatorPassword
          ? 'TikTok room creation authentication is required.'
          : 'TikTok room creation is disabled.',
      );
      return;
    }

    try {
      const body = request.body as Record<string, unknown>;
      const created = rooms.createRoom({
        mode: body.mode as 'CLASSIC' | 'SUBJECT',
        ...(body.category === undefined ? {} : { category: body.category as string | null }),
        ...(body.difficulty === undefined
          ? {}
          : { difficulty: body.difficulty as 'Novice' | 'Adventurer' | 'Wizard' | null }),
        ...(body.timerMs === undefined ? {} : { timerMs: body.timerMs as number }),
        ...(body.tiktokUsername === undefined
          ? {}
          : { tiktokUsername: body.tiktokUsername as string }),
      });
      const origin = publicOrigin ?? '';
      response.status(201).json({
        roomCode: created.roomCode,
        controlToken: created.controlToken,
        stageUrl: origin
          ? `${origin}/?mode=stage&room=${encodeURIComponent(created.roomCode)}`
          : `/?mode=stage&room=${encodeURIComponent(created.roomCode)}`,
        controlUrl: origin
          ? `${origin}/?mode=control&room=${encodeURIComponent(created.roomCode)}`
          : `/?mode=control&room=${encodeURIComponent(created.roomCode)}`,
      });
    } catch (error) {
      handleRoomError(response, error);
    }
  });

  router.get('/rooms/:code/stage', (request, response) => {
    try {
      response.json(rooms.getStageState(request.params.code ?? ''));
    } catch (error) {
      handleRoomError(response, error);
    }
  });

  router.get('/rooms/:code/control', (request, response) => {
    try {
      const token = controlToken(request);
      if (!token) {
        sendError(response, 401, 'AUTH_REQUIRED', 'A control token is required.');
        return;
      }
      response.json(rooms.getControlState(request.params.code ?? '', token));
    } catch (error) {
      handleRoomError(response, error);
    }
  });

  router.post('/rooms/:code/control', (request, response) => {
    try {
      const token = controlToken(request);
      if (!token) {
        sendError(response, 401, 'AUTH_REQUIRED', 'A control token is required.');
        return;
      }
      const action = (request.body as Record<string, unknown>).action;
      if (
        action !== 'start' &&
        action !== 'pause' &&
        action !== 'resume' &&
        action !== 'skip' &&
        action !== 'close'
      ) {
        sendError(response, 400, 'VALIDATION_ERROR', 'Unsupported control action.');
        return;
      }
      response.json(rooms.control(request.params.code ?? '', token, action));
    } catch (error) {
      handleRoomError(response, error);
    }
  });

  return router;
}
