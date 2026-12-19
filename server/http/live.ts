import { Router, type Request, type Response } from 'express';
import { extractBearerToken, hashToken, tokenHashesEqual } from '../security/tokens';
import {
  LiveRoomError,
  LiveRoomManager,
  type CreateLiveRoomInput,
  type LiveRoomAction,
} from '../live/room-manager';
import { sendError } from './errors';

function getRoomCode(request: Request): string {
  const value = request.params.roomCode;
  return Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
}

function sendLiveError(response: Response, error: unknown): void {
  if (error instanceof LiveRoomError) {
    sendError(response, error.statusCode, error.code, error.message);
    return;
  }
  sendError(response, 500, 'INTERNAL_ERROR', 'An unexpected LIVE error occurred.');
}

function requireOperator(
  request: Request,
  response: Response,
  operatorToken: string | null,
): boolean {
  const supplied = extractBearerToken(request.get('authorization'));
  if (
    !operatorToken ||
    !supplied ||
    !tokenHashesEqual(hashToken(operatorToken), hashToken(supplied))
  ) {
    sendError(response, 401, 'AUTH_INVALID', 'The operator token is invalid.');
    return false;
  }
  return true;
}

export function createLiveRouter(
  manager: LiveRoomManager | null,
  operatorToken: string | null,
): Router {
  const router = Router();

  router.post('/rooms', async (request: Request, response: Response) => {
    if (!requireOperator(request, response, operatorToken)) {
      return;
    }
    if (!manager) {
      sendError(response, 503, 'TIKTOK_DISABLED', 'TikTok LIVE is not configured on the server.');
      return;
    }

    try {
      const body = request.body as CreateLiveRoomInput;
      const created = await manager.createRoom(body);
      response.status(201).json(created);
    } catch (error) {
      sendLiveError(response, error);
    }
  });

  router.get('/rooms/:roomCode/state', (request: Request, response: Response) => {
    if (!manager) {
      sendError(response, 503, 'TIKTOK_DISABLED', 'TikTok LIVE is not configured on the server.');
      return;
    }
    try {
      response.status(200).json({ state: manager.getPublicState(getRoomCode(request)) });
    } catch (error) {
      sendLiveError(response, error);
    }
  });

  router.get('/rooms/:roomCode/control', (request: Request, response: Response) => {
    if (!manager) {
      sendError(response, 503, 'TIKTOK_DISABLED', 'TikTok LIVE is not configured on the server.');
      return;
    }
    const token = extractBearerToken(request.get('authorization'));
    if (!token) {
      sendError(response, 401, 'AUTH_REQUIRED', 'A control token is required.');
      return;
    }
    try {
      response.status(200).json(manager.getControlState(getRoomCode(request), token));
    } catch (error) {
      sendLiveError(response, error);
    }
  });

  router.post('/rooms/:roomCode/actions', async (request: Request, response: Response) => {
    if (!manager) {
      sendError(response, 503, 'TIKTOK_DISABLED', 'TikTok LIVE is not configured on the server.');
      return;
    }
    const token = extractBearerToken(request.get('authorization'));
    if (!token) {
      sendError(response, 401, 'AUTH_REQUIRED', 'A control token is required.');
      return;
    }

    try {
      const action = (request.body as { action?: unknown } | undefined)?.action;
      if (
        action !== 'start' &&
        action !== 'pause' &&
        action !== 'resume' &&
        action !== 'skip' &&
        action !== 'close'
      ) {
        sendError(response, 400, 'VALIDATION_ERROR', 'Unknown LIVE control action.');
        return;
      }
      const state = await manager.command(
        getRoomCode(request),
        token,
        action as LiveRoomAction,
      );
      response.status(200).json({ state });
    } catch (error) {
      sendLiveError(response, error);
    }
  });

  return router;
}
