import type { Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../server/app';
import { createMemoryPersistence } from '../../server/persistence/db';
import { TikTokRoomManager } from '../../server/rooms/TikTokRoomManager';
import { TEST_QUESTIONS } from '../fixtures/questions';

let server: Server;
let baseUrl: string;
let manager: TikTokRoomManager;

const ADMIN_TOKEN = 'test-admin-token';

beforeAll(async () => {
  const persistence = createMemoryPersistence(TEST_QUESTIONS);
  manager = new TikTokRoomManager(persistence);
  server = createApp({
    persistence,
    tiktokRooms: manager,
    adminToken: ADMIN_TOKEN,
    publicOrigin: 'https://encycla.test',
  }).listen(0);

  await new Promise<void>((resolve) => server.once('listening', resolve));
  const address = server.address();
  if (address === null || typeof address === 'string') {
    throw new Error('Server did not expose a TCP address.');
  }
  baseUrl = `http://127.0.0.1:${address.port}`;
});

afterAll(async () => {
  manager.close();
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

describe('TikTok room HTTP API', () => {
  it('requires administrator authentication to create a room', async () => {
    const response = await fetch(`${baseUrl}/api/tiktok/rooms`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ mode: 'CLASSIC' }),
    });

    expect(response.status).toBe(401);
  });

  it('creates a room and exposes a public Stage snapshot', async () => {
    const response = await fetch(`${baseUrl}/api/tiktok/rooms`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${ADMIN_TOKEN}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ mode: 'CLASSIC' }),
    });

    expect(response.status).toBe(201);
    const created = (await response.json()) as {
      roomCode: string;
      controlToken: string;
      stageUrl: string;
      controlUrl: string;
    };

    expect(created.roomCode).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    expect(created.controlToken).toMatch(/^ctl_/);
    expect(created.stageUrl).toBe(
      `https://encycla.test/?mode=stage&room=${created.roomCode}`,
    );
    expect(created.controlUrl).toBe(
      `https://encycla.test/?mode=control&room=${created.roomCode}`,
    );

    const stage = await fetch(
      `${baseUrl}/api/tiktok/rooms/${created.roomCode}/stage`,
    );
    expect(stage.status).toBe(200);
    expect(await stage.json()).toMatchObject({
      roomCode: created.roomCode,
      mode: 'CLASSIC',
      isTikTok: true,
      tiktokConnected: false,
      phase: 'LOBBY',
    });

    const controlWithoutToken = await fetch(
      `${baseUrl}/api/tiktok/rooms/${created.roomCode}/control`,
    );
    expect(controlWithoutToken.status).toBe(401);

    const control = await fetch(
      `${baseUrl}/api/tiktok/rooms/${created.roomCode}/control`,
      { headers: { authorization: `Bearer ${created.controlToken}` } },
    );
    expect(control.status).toBe(200);
  });

  it('does not start while the chat provider is offline', async () => {
    const createdResponse = await fetch(`${baseUrl}/api/tiktok/rooms`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${ADMIN_TOKEN}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ mode: 'CLASSIC' }),
    });
    const created = (await createdResponse.json()) as {
      roomCode: string;
      controlToken: string;
    };

    const start = await fetch(
      `${baseUrl}/api/tiktok/rooms/${created.roomCode}/control`,
      {
        method: 'POST',
        headers: {
          authorization: `Bearer ${created.controlToken}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ action: 'start' }),
      },
    );

    expect(start.status).toBe(503);
    expect(await start.json()).toMatchObject({
      error: { code: 'TIKTOK_NOT_CONNECTED' },
    });
  });
});
