import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { Server } from 'socket.io';
import type {
  CreateRoomPayload,
  JoinRoomPayload,
  OnlineMode,
  RoomActionAck,
} from '../src/types/online.ts';
import { ALL_POKEMON } from './pokedex.ts';
import { RoomManager } from './roomManager.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolveDistDir(): string | null {
  const candidates = [
    path.resolve(process.cwd(), 'dist'),
    path.resolve(__dirname, '../dist'),
    path.resolve(__dirname, '../../dist'),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'index.html'))) {
      return dir;
    }
  }
  return null;
}

export function createPokedleServer() {
  const app = express();
  const httpServer = http.createServer(app);
  const io = new Server(httpServer, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },
    pingInterval: 25_000,
    pingTimeout: 20_000,
  });

  const roomManager = new RoomManager({
    onRoomUpdated: (roomCode) => {
      const targets = roomManager.getRoomSocketIds(roomCode);
      for (const { socketId, playerId } of targets) {
        const state = roomManager.getStateForPlayer(roomCode, playerId);
        if (state) {
          io.to(socketId).emit('room:state', state);
        }
      }
    },
    onPublicRoomsChanged: () => {
      io.emit('rooms:list', roomManager.getPublicRooms());
    },
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      pokemonCount: ALL_POKEMON.length,
      publicRooms: roomManager.getPublicRooms().length,
    });
  });

  const distDir = resolveDistDir();
  if (distDir) {
    app.use(express.static(distDir));
    app.get(/^(?!\/api\/|\/socket\.io\/).*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  io.on('connection', (socket) => {
    socket.emit('rooms:list', roomManager.getPublicRooms());

    socket.on('rooms:get', () => {
      socket.emit('rooms:list', roomManager.getPublicRooms());
    });

    socket.on(
      'room:create',
      (payload: CreateRoomPayload, ack?: (res: RoomActionAck) => void) => {
        const res = roomManager.createRoom(socket.id, payload);
        ack?.(res);
      }
    );

    socket.on(
      'room:join',
      (payload: JoinRoomPayload, ack?: (res: RoomActionAck) => void) => {
        const res = roomManager.joinRoom(socket.id, payload);
        ack?.(res);
      }
    );

    socket.on(
      'room:settings',
      (
        updates: { mode?: OnlineMode; generations?: number[]; isPublic?: boolean },
        ack?: (res: RoomActionAck) => void
      ) => {
        const res = roomManager.updateSettings(socket.id, updates);
        ack?.(res);
      }
    );

    socket.on('room:start', (ack?: (res: RoomActionAck) => void) => {
      const res = roomManager.startMatch(socket.id);
      ack?.(res);
    });

    socket.on(
      'duel:pick',
      (
        payload: { pokemonId: number },
        ack?: (res: RoomActionAck) => void
      ) => {
        const res = roomManager.pickDuelPokemon(socket.id, payload.pokemonId);
        ack?.(res);
      }
    );

    socket.on(
      'game:guess',
      (
        payload: { pokemonId: number },
        ack?: (res: RoomActionAck) => void
      ) => {
        const res = roomManager.submitGuess(socket.id, payload.pokemonId);
        ack?.(res);
      }
    );

    socket.on('game:forfeit', (ack?: (res: RoomActionAck) => void) => {
      const res = roomManager.forfeitMatch(socket.id);
      ack?.(res);
    });

    socket.on('room:return_lobby', (ack?: (res: RoomActionAck) => void) => {
      const res = roomManager.returnToLobby(socket.id);
      ack?.(res);
    });

    socket.on('room:leave', () => {
      roomManager.leaveRoom(socket.id);
      socket.emit('room:left');
    });

    socket.on('disconnect', () => {
      roomManager.handleDisconnect(socket.id);
    });
  });

  return { app, httpServer, io, roomManager };
}

const isMainModule =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(__filename);

if (isMainModule) {
  const port = Number(process.env.PORT) || 3001;
  const { httpServer } = createPokedleServer();
  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`PokéDle Online Server rodando em http://0.0.0.0:${port}`);
  });
}
