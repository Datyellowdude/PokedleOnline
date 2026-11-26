import assert from 'node:assert/strict';
import test from 'node:test';
import { io as ioClient } from 'socket.io-client';
import { createPokedleServer } from '../server/index.ts';
import { RoomManager } from '../server/roomManager.ts';
import type { OnlineRoomState, RoomActionAck } from '../src/types/online.ts';

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

test('Race 1v1: enforces turn order, 15s timeout advance, and hides secret until win', async () => {
  const manager = new RoomManager({ turnDurationMs: 60, disconnectGraceMs: 50 });

  const c1 = manager.createRoom('sock-1', {
    playerName: 'Ash',
    clientToken: 'tok-1',
    mode: 'race',
    generations: [1],
    isPublic: true,
  });
  assert.equal(c1.ok, true);
  const code = c1.roomCode!;

  const j2 = manager.joinRoom('sock-2', {
    roomCode: code,
    playerName: 'Gary',
    clientToken: 'tok-2',
  });
  assert.equal(j2.ok, true);
  assert.equal(manager.getPublicRooms().length, 0); // Room is now 2/2 full

  const start = manager.startMatch('sock-1');
  assert.equal(start.ok, true);

  const p1Id = manager
    .getRoomSocketIds(code)
    .find((s) => s.socketId === 'sock-1')!.playerId;
  const p2Id = manager
    .getRoomSocketIds(code)
    .find((s) => s.socketId === 'sock-2')!.playerId;

  const state1 = manager.getStateForPlayer(code, p1Id)!;
  assert.equal(state1.phase, 'playing');
  assert.equal(state1.revealedSecrets, null);

  const firstTurnSocket =
    state1.currentTurnPlayerId === p1Id ? 'sock-1' : 'sock-2';
  const secondTurnSocket =
    firstTurnSocket === 'sock-1' ? 'sock-2' : 'sock-1';

  // Wrong player cannot guess
  const outOfTurn = manager.submitGuess(secondTurnSocket, 1);
  assert.equal(outOfTurn.ok, false);

  // Active player guesses Bulbasaur (#1)
  const validGuess = manager.submitGuess(firstTurnSocket, 1);
  assert.equal(validGuess.ok, true);

  const afterGuess = manager.getStateForPlayer(code, p1Id)!;
  if (afterGuess.phase === 'playing') {
    // Turn passed to second player
    assert.equal(
      afterGuess.currentTurnPlayerId,
      secondTurnSocket === 'sock-1' ? p1Id : p2Id
    );
    // Duplicate guess rejected
    const dup = manager.submitGuess(secondTurnSocket, 1);
    assert.equal(dup.ok, false);

    // Wait for turn timeout (60ms in test) -> should advance back to first player
    await delay(95);
    const afterTimeout = manager.getStateForPlayer(code, p1Id)!;
    assert.equal(
      afterTimeout.currentTurnPlayerId,
      firstTurnSocket === 'sock-1' ? p1Id : p2Id
    );
    assert.ok(afterTimeout.lastEventText?.includes('Tempo esgotado'));
  }

  manager.disposeAll();
});

test('Battle Royale (1v1v1v1): supports 4 players, rejects 5th, and rotates turns', () => {
  const manager = new RoomManager({ turnDurationMs: 5000 });

  const c1 = manager.createRoom('s1', {
    playerName: 'Red',
    clientToken: 't1',
    mode: 'battle_royale',
    generations: [1],
    isPublic: false,
  });
  const code = c1.roomCode!;
  assert.equal(
    manager.joinRoom('s2', { roomCode: code, playerName: 'Blue', clientToken: 't2' }).ok,
    true
  );
  assert.equal(
    manager.joinRoom('s3', { roomCode: code, playerName: 'Green', clientToken: 't3' }).ok,
    true
  );
  assert.equal(
    manager.joinRoom('s4', { roomCode: code, playerName: 'Yellow', clientToken: 't4' }).ok,
    true
  );
  // 5th player rejected
  const fifth = manager.joinRoom('s5', {
    roomCode: code,
    playerName: 'Silver',
    clientToken: 't5',
  });
  assert.equal(fifth.ok, false);

  assert.equal(manager.startMatch('s1').ok, true);

  const sockets = manager.getRoomSocketIds(code);
  assert.equal(sockets.length, 4);

  const state = manager.getStateForPlayer(code, sockets[0].playerId)!;
  assert.equal(state.turnOrder.length, 4);

  const seenTurnIds = new Set<string>();
  const sampleIds = [1, 4, 7, 25];
  for (let i = 0; i < 4; i++) {
    const curState = manager.getStateForPlayer(code, sockets[0].playerId)!;
    if (curState.phase === 'finished') break;
    const activePlayerId = curState.currentTurnPlayerId!;
    seenTurnIds.add(activePlayerId);
    const activeSocket = sockets.find((s) => s.playerId === activePlayerId)!.socketId;
    const res = manager.submitGuess(activeSocket, sampleIds[i]);
    assert.equal(res.ok, true);
  }
  assert.ok(seenTurnIds.size >= 2);

  manager.disposeAll();
});

test('Duel 1v1: picking phase hides picks and awards winner with fewer attempts', () => {
  const manager = new RoomManager();
  const c1 = manager.createRoom('d1', {
    playerName: 'P1',
    clientToken: 'dt1',
    mode: 'duel',
    generations: [1],
    isPublic: false,
  });
  const code = c1.roomCode!;
  manager.joinRoom('d2', { roomCode: code, playerName: 'P2', clientToken: 'dt2' });
  assert.equal(manager.startMatch('d1').ok, true);

  const sockets = manager.getRoomSocketIds(code);
  const p1Id = sockets.find((s) => s.socketId === 'd1')!.playerId;
  const p2Id = sockets.find((s) => s.socketId === 'd2')!.playerId;

  // P1 picks Pikachu (25) for P2; P2 picks Charmander (4) for P1
  assert.equal(manager.pickDuelPokemon('d1', 25).ok, true);
  const midPick = manager.getStateForPlayer(code, p2Id)!;
  assert.equal(midPick.phase, 'picking');
  assert.equal(midPick.revealedSecrets, null);

  assert.equal(manager.pickDuelPokemon('d2', 4).ok, true);
  const playingState = manager.getStateForPlayer(code, p1Id)!;
  assert.equal(playingState.phase, 'playing');

  // P1 guesses Charmander (#4) on 1st attempt! P2 has 0 attempts so P2 gets 1 chance to tie.
  assert.equal(manager.submitGuess('d1', 4).ok, true);
  const afterP1Win = manager.getStateForPlayer(code, p2Id)!;
  assert.equal(afterP1Win.phase, 'playing');

  // P2 guesses Bulbasaur (#1) -> misses on attempt 1 -> P1 wins 1 vs >1!
  assert.equal(manager.submitGuess('d2', 1).ok, true);
  const finished = manager.getStateForPlayer(code, p1Id)!;
  assert.equal(finished.phase, 'finished');
  assert.deepEqual(finished.winnerIds, [p1Id]);
  assert.equal(finished.winReason, 'fewer_attempts');
  assert.equal(finished.revealedSecrets?.byTargetPlayerId?.[p1Id]?.id, 4);
  assert.equal(finished.revealedSecrets?.byTargetPlayerId?.[p2Id]?.id, 25);

  manager.disposeAll();
});

test('Duel 1v1: equal attempts results in a tie', () => {
  const manager = new RoomManager();
  const c1 = manager.createRoom('e1', {
    playerName: 'A',
    clientToken: 'et1',
    mode: 'duel',
    generations: [1],
    isPublic: false,
  });
  const code = c1.roomCode!;
  manager.joinRoom('e2', { roomCode: code, playerName: 'B', clientToken: 'et2' });
  manager.startMatch('e1');

  const sockets = manager.getRoomSocketIds(code);
  const p1Id = sockets.find((s) => s.socketId === 'e1')!.playerId;
  const p2Id = sockets.find((s) => s.socketId === 'e2')!.playerId;

  manager.pickDuelPokemon('e1', 25);
  manager.pickDuelPokemon('e2', 4);

  manager.submitGuess('e1', 4); // P1 solves in 1
  manager.submitGuess('e2', 25); // P2 also solves in 1 -> tie!

  const finished = manager.getStateForPlayer(code, p1Id)!;
  assert.equal(finished.phase, 'finished');
  assert.equal(finished.winReason, 'tie');
  assert.equal(finished.winnerIds.includes(p1Id), true);
  assert.equal(finished.winnerIds.includes(p2Id), true);

  manager.disposeAll();
});

test('Socket.IO server + health endpoint work end-to-end', async () => {
  const { httpServer, io, roomManager } = createPokedleServer();
  await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  const address = httpServer.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const healthRes = await fetch(`${baseUrl}/api/health`);
  assert.equal(healthRes.status, 200);
  const healthJson = (await healthRes.json()) as { ok: boolean; pokemonCount: number };
  assert.equal(healthJson.ok, true);
  assert.equal(healthJson.pokemonCount, 1025);

  const clientA = ioClient(baseUrl, { transports: ['websocket'] });
  const clientB = ioClient(baseUrl, { transports: ['websocket'] });

  await Promise.all([
    new Promise<void>((res) => clientA.on('connect', () => res())),
    new Promise<void>((res) => clientB.on('connect', () => res())),
  ]);

  const latestStates: { a?: OnlineRoomState; b?: OnlineRoomState } = {};
  clientA.on('room:state', (s: OnlineRoomState) => {
    latestStates.a = s;
  });
  clientB.on('room:state', (s: OnlineRoomState) => {
    latestStates.b = s;
  });

  const createAck = await new Promise<RoomActionAck>((resolve) => {
    clientA.emit(
      'room:create',
      {
        playerName: 'HostTest',
        clientToken: 'sock-tok-a',
        mode: 'race',
        generations: [1],
        isPublic: true,
      },
      resolve
    );
  });
  assert.equal(createAck.ok, true);
  assert.ok(createAck.roomCode);

  const joinAck = await new Promise<RoomActionAck>((resolve) => {
    clientB.emit(
      'room:join',
      {
        roomCode: createAck.roomCode!,
        playerName: 'GuestTest',
        clientToken: 'sock-tok-b',
      },
      resolve
    );
  });
  assert.equal(joinAck.ok, true);

  const startAck = await new Promise<RoomActionAck>((resolve) => {
    clientA.emit('room:start', resolve);
  });
  assert.equal(startAck.ok, true);

  await delay(60);
  assert.equal(latestStates.a?.phase, 'playing');
  assert.equal(latestStates.b?.phase, 'playing');
  assert.equal(latestStates.a?.players.length, 2);

  clientA.disconnect();
  clientB.disconnect();
  roomManager.disposeAll();
  await new Promise<void>((resolve) => io.close(() => resolve()));
});
