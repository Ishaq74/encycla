import { afterEach, describe, expect, it } from 'vitest';
import { startHarness, type Harness, type TestPlayer } from '../fixtures/harness';

let harness: Harness | null = null;

afterEach(async () => {
  await harness?.close();
  harness = null;
});

function nextEvent<T>(player: TestPlayer, name: string): Promise<T> {
  return new Promise((resolve) => player.socket.once(name, resolve));
}

function queue(h: Harness, player: TestPlayer, body: unknown) {
  return h.api('/api/queue', { token: player.token, body });
}

describe('public matchmaking', () => {
  it('matches two CONTEST players immediately and auto-starts the countdown', async () => {
    harness = await startHarness();
    const h = harness;
    const alice = await h.newPlayer('Alice');
    const bob = await h.newPlayer('Bob');
    const aliceFound = nextEvent<{ roomCode: string }>(alice, 'MATCH_FOUND');
    const bobFound = nextEvent<{ roomCode: string }>(bob, 'MATCH_FOUND');

    const first = await queue(h, alice, { mode: 'CONTEST' });
    expect(first.status).toBe(202);
    expect(first.body).toMatchObject({ queued: true, position: 1, targetPlayers: 2 });
    expect((await queue(h, alice, { mode: 'CONTEST' })).body.error.code).toBe(
      'QUEUE_ALREADY_JOINED',
    );
    expect((await queue(h, bob, { mode: 'CONTEST' })).status).toBe(202);

    const [a, b] = await Promise.all([aliceFound, bobFound]);
    expect(a.roomCode).toBe(b.roomCode);
    const state = await alice.waitFor((s) => s.phase === 'COUNTDOWN');
    expect(state).toMatchObject({ isPublic: true, mode: 'CONTEST', roomCode: a.roomCode });

    // Public rooms are not joinable by code, and cannot be started by a player.
    const carol = await h.newPlayer('Carol');
    expect(await carol.emit('ROOM_JOIN', { code: a.roomCode })).toMatchObject({
      ok: false,
      error: { code: 'ROOM_NOT_FOUND' },
    });
    expect(await alice.emit('GAME_START')).toMatchObject({ ok: false });
    expect((await queue(h, alice, { mode: 'CONTEST' })).body.error.code).toBe('ALREADY_IN_ROOM');
  });

  it('matches a subject duel with the selected category', async () => {
    harness = await startHarness();
    const h = harness;
    const [alice, bob] = await Promise.all(['Alice', 'Bob'].map((name) => h.newPlayer(name)));
    const found = [alice!, bob!].map((player) =>
      nextEvent<{ roomCode: string }>(player, 'MATCH_FOUND'),
    );
    for (const player of [alice!, bob!]) {
      await queue(h, player, {
        mode: 'CONTEST',
        category: 'Dogs & Cats',
        difficulty: 'Novice',
        language: 'fr',
      });
    }
    const [roomA, roomB] = await Promise.all(found);
    expect(roomA!.roomCode).toBe(roomB!.roomCode);
    const state = await alice!.waitFor((snapshot) => snapshot.phase === 'COUNTDOWN');
    expect(state).toMatchObject({
      mode: 'CONTEST',
      category: 'Dogs & Cats',
      difficulty: 'Novice',
    });
  });

  it('requires a connected socket and supports leaving the queue', async () => {
    harness = await startHarness();
    const h = harness;
    const offline = await h.api('/api/sessions', { body: { pseudo: 'Ghost' } });
    expect(
      (await h.api('/api/queue', { token: offline.body.token, body: { mode: 'CLASSIC' } })).body
        .error.code,
    ).toBe('NOT_CONNECTED');

    const alice = await h.newPlayer('Alice');
    await queue(h, alice, { mode: 'CLASSIC' });
    expect(h.server.queue.size()).toBe(1);
    expect((await h.api('/api/queue', { method: 'DELETE', token: alice.token })).status).toBe(204);
    expect((await h.api('/api/queue', { method: 'DELETE', token: alice.token })).status).toBe(204);
    expect(h.server.queue.size()).toBe(0);
  });

  it('removes a player from the queue when the socket drops', async () => {
    harness = await startHarness();
    const h = harness;
    const alice = await h.newPlayer('Alice');
    await queue(h, alice, { mode: 'CLASSIC' });
    alice.disconnect();
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(h.server.queue.size()).toBe(0);
  });

  it('starts a classic room with 3 players at once', async () => {
    harness = await startHarness();
    const h = harness;
    const players = await Promise.all(['A1', 'B2', 'C3'].map((n) => h.newPlayer(n)));
    const found = players.map((p) => nextEvent<{ roomCode: string }>(p, 'MATCH_FOUND'));
    for (const player of players) {
      await queue(h, player, { mode: 'CLASSIC' });
    }
    const codes = await Promise.all(found);
    expect(new Set(codes.map((c) => c.roomCode)).size).toBe(1);
  });

  it('does not start an online room with fewer than three players', async () => {
    harness = await startHarness();
    const h = harness;
    const [alice, bob] = await Promise.all(['Alice', 'Bob'].map((name) => h.newPlayer(name)));
    await queue(h, alice!, { mode: 'CLASSIC' });
    await queue(h, bob!, { mode: 'CLASSIC' });
    h.clock.advance(180_000);
    h.server.queue.sweep();
    expect(h.server.queue.size()).toBe(2);
    expect(h.server.queue.isQueued(alice!.playerId)).toBe(true);
    expect(h.server.queue.isQueued(bob!.playerId)).toBe(true);
  });
});
