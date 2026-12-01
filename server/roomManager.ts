import crypto from 'node:crypto';
import { evaluateGuess, pickRandomPokemon } from '../src/engine/comparison.ts';
import type {
  CreateRoomPayload,
  JoinRoomPayload,
  MiniSquareRow,
  OnlineMode,
  OnlinePlayerView,
  OnlineRoomState,
  PublicRoomSummary,
  RevealedSecrets,
  RoomActionAck,
  RoomPhase,
  TurnGuessEntry,
  UpdateRoomSettingsPayload,
  WinReason,
} from '../src/types/online.ts';
import {
  DUEL_PICK_DURATION_MS,
  MAX_RACE_PLAYERS,
  MAX_TURN_DURATION_MS,
  MIN_RACE_PLAYERS,
  MIN_TURN_DURATION_MS,
  PLAYER_COLORS,
  TURN_DURATION_MS,
} from '../src/types/online.ts';
import type { GuessEvaluation, Pokemon } from '../src/types/pokemon.ts';
import { POKEMON_BY_ID, getPoolForGenerations } from './pokedex.ts';

interface InternalPlayer {
  id: string;
  clientToken: string;
  socketId: string;
  name: string;
  color: string;
  isConnected: boolean;
  ready: boolean;
  pickedPokemon: Pokemon | null;
  targetSecret: Pokemon | null;
  myGuesses: GuessEvaluation[];
  miniSquares: MiniSquareRow[];
  attemptsCount: number;
  score: number;
  solvedAtAttempt: number | null;
  solvedAtMs: number | null;
  eliminated: boolean;
  disconnectTimer: ReturnType<typeof setTimeout> | null;
}

interface InternalRoom {
  code: string;
  mode: OnlineMode;
  isPublic: boolean;
  generations: number[];
  phase: RoomPhase;
  maxPlayers: number;
  turnDurationMs: number;
  hostId: string;
  players: InternalPlayer[];
  turnOrder: string[];
  currentTurnIndex: number;
  turnNumber: number;
  turnStartedAtMs: number | null;
  turnTimer: ReturnType<typeof setTimeout> | null;
  consecutiveTimeouts: number;
  pickStartedAtMs: number | null;
  pickTimer: ReturnType<typeof setTimeout> | null;
  matchStartedAtMs: number | null;
  sharedSecret: Pokemon | null;
  sharedGuesses: TurnGuessEntry[];
  lastEventText: string | null;
  winnerIds: string[];
  winReason: WinReason | null;
}

export interface RoomManagerOptions {
  turnDurationMs?: number;
  pickDurationMs?: number;
  disconnectGraceMs?: number;
  onRoomUpdated?: (roomCode: string) => void;
  onPublicRoomsChanged?: () => void;
}

const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_CONSECUTIVE_TIMEOUTS = 16;

function sanitizeName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 20);
  return cleaned || 'Treinador';
}

function sanitizeGenerations(raw: number[]): number[] {
  const valid = Array.from(
    new Set(raw.filter((g) => Number.isInteger(g) && g >= 1 && g <= 9))
  ).sort((a, b) => a - b);
  return valid.length > 0 ? valid : [1, 2, 3, 4, 5, 6, 7, 8, 9];
}

function sanitizeMaxPlayers(mode: OnlineMode, requested?: number): number {
  if (mode === 'duel') return 2;
  if (
    typeof requested === 'number' &&
    Number.isInteger(requested) &&
    requested >= MIN_RACE_PLAYERS &&
    requested <= MAX_RACE_PLAYERS
  ) {
    return requested;
  }
  return MIN_RACE_PLAYERS;
}

function sanitizeTurnDurationMs(
  requested: number | undefined,
  fallbackMs: number
): number {
  if (typeof requested === 'number' && Number.isFinite(requested)) {
    const rounded = Math.round(requested);
    return Math.min(MAX_TURN_DURATION_MS, Math.max(MIN_TURN_DURATION_MS, rounded));
  }
  return fallbackMs;
}

function shuffleIds(ids: string[]): string[] {
  const copy = [...ids];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function toMiniSquareRow(ev: GuessEvaluation): MiniSquareRow {
  return [
    ev.types.status,
    ev.generation.status,
    ev.stage.status,
    ev.evolution.status,
    ev.habitat.status,
    ev.color.status,
  ];
}

export class RoomManager {
  private rooms = new Map<string, InternalRoom>();
  private socketToRoom = new Map<string, string>();
  private readonly turnDurationMs: number;
  private readonly pickDurationMs: number;
  private readonly disconnectGraceMs: number;
  private readonly onRoomUpdated?: (roomCode: string) => void;
  private readonly onPublicRoomsChanged?: () => void;

  constructor(options: RoomManagerOptions = {}) {
    this.turnDurationMs = options.turnDurationMs ?? TURN_DURATION_MS;
    this.pickDurationMs = options.pickDurationMs ?? DUEL_PICK_DURATION_MS;
    this.disconnectGraceMs = options.disconnectGraceMs ?? 15_000;
    this.onRoomUpdated = options.onRoomUpdated;
    this.onPublicRoomsChanged = options.onPublicRoomsChanged;
  }

  private generateCode(): string {
    for (let attempt = 0; attempt < 20; attempt++) {
      let code = '';
      for (let i = 0; i < 5; i++) {
        code +=
          ROOM_CODE_CHARS[Math.floor(Math.random() * ROOM_CODE_CHARS.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    return crypto.randomBytes(3).toString('hex').toUpperCase();
  }

  private clearTimers(room: InternalRoom) {
    if (room.turnTimer) {
      clearTimeout(room.turnTimer);
      room.turnTimer = null;
    }
    if (room.pickTimer) {
      clearTimeout(room.pickTimer);
      room.pickTimer = null;
    }
    room.turnStartedAtMs = null;
    room.pickStartedAtMs = null;
  }

  private nextAvailableColor(room: InternalRoom): string {
    const used = new Set(room.players.map((p) => p.color));
    return (
      PLAYER_COLORS.find((c) => !used.has(c)) ??
      PLAYER_COLORS[room.players.length % PLAYER_COLORS.length]
    );
  }

  private emitRoom(room: InternalRoom) {
    this.onRoomUpdated?.(room.code);
  }

  private emitPublicList() {
    this.onPublicRoomsChanged?.();
  }

  public getPublicRooms(): PublicRoomSummary[] {
    const list: PublicRoomSummary[] = [];
    for (const room of this.rooms.values()) {
      if (!room.isPublic || room.phase !== 'lobby') continue;
      if (room.players.length >= room.maxPlayers) continue;
      const host = room.players.find((p) => p.id === room.hostId) ?? room.players[0];
      list.push({
        code: room.code,
        mode: room.mode,
        hostName: host?.name ?? 'Host',
        playerCount: room.players.length,
        maxPlayers: room.maxPlayers,
        turnDurationMs: room.turnDurationMs,
        generations: room.generations,
        phase: room.phase,
      });
    }
    return list;
  }

  public getRoomSocketIds(roomCode: string): Array<{ socketId: string; playerId: string }> {
    const room = this.rooms.get(roomCode);
    if (!room) return [];
    return room.players
      .filter((p) => p.isConnected && p.socketId)
      .map((p) => ({ socketId: p.socketId, playerId: p.id }));
  }

  public getRoomCodeForSocket(socketId: string): string | null {
    return this.socketToRoom.get(socketId) ?? null;
  }

  public getStateForPlayer(roomCode: string, playerId: string): OnlineRoomState | null {
    const room = this.rooms.get(roomCode);
    if (!room) return null;
    const viewer = room.players.find((p) => p.id === playerId);
    if (!viewer) return null;

    const now = Date.now();
    const currentTurnPlayerId =
      room.phase === 'playing' && room.mode === 'race'
        ? (room.turnOrder[room.currentTurnIndex] ?? null)
        : null;

    const turnRemainingMs =
      currentTurnPlayerId && room.turnStartedAtMs !== null
        ? Math.max(0, room.turnDurationMs - (now - room.turnStartedAtMs))
        : null;

    const pickRemainingMs =
      room.phase === 'picking' && room.pickStartedAtMs !== null
        ? Math.max(0, this.pickDurationMs - (now - room.pickStartedAtMs))
        : null;

    let revealedSecrets: RevealedSecrets | null = null;
    if (room.phase === 'finished') {
      if (room.mode === 'duel') {
        const byTargetPlayerId: Record<string, Pokemon> = {};
        for (const p of room.players) {
          if (p.targetSecret) {
            byTargetPlayerId[p.id] = p.targetSecret;
          }
        }
        revealedSecrets = { byTargetPlayerId };
      } else if (room.sharedSecret) {
        revealedSecrets = { shared: room.sharedSecret };
      }
    }

    const players: OnlinePlayerView[] = room.players.map((p) => ({
      id: p.id,
      name: p.name,
      isHost: p.id === room.hostId,
      isConnected: p.isConnected,
      color: p.color,
      ready: p.ready,
      hasPicked: p.pickedPokemon !== null,
      attemptsCount: p.attemptsCount,
      score: p.score,
      solvedAtAttempt: p.solvedAtAttempt,
      solvedAtMs: p.solvedAtMs,
      miniSquares: p.miniSquares,
    }));

    return {
      code: room.code,
      mode: room.mode,
      isPublic: room.isPublic,
      generations: room.generations,
      phase: room.phase,
      maxPlayers: room.maxPlayers,
      hostId: room.hostId,
      myPlayerId: viewer.id,
      players,
      turnOrder: room.turnOrder,
      currentTurnPlayerId,
      turnDurationMs: room.turnDurationMs,
      turnRemainingMs,
      turnStartedAtServerMs: room.turnStartedAtMs,
      pickRemainingMs,
      serverNowMs: now,
      lastEventText: room.lastEventText,
      sharedGuesses: room.sharedGuesses,
      myGuesses: viewer.myGuesses,
      myPickedPokemonId: viewer.pickedPokemon?.id ?? null,
      winnerIds: room.winnerIds,
      winReason: room.winReason,
      revealedSecrets,
    };
  }

  public createRoom(socketId: string, payload: CreateRoomPayload): RoomActionAck {
    this.leaveRoom(socketId);

    const code = this.generateCode();
    const playerId = crypto.randomUUID();
    const player: InternalPlayer = {
      id: playerId,
      clientToken: payload.clientToken || crypto.randomUUID(),
      socketId,
      name: sanitizeName(payload.playerName),
      color: PLAYER_COLORS[0],
      isConnected: true,
      ready: false,
      pickedPokemon: null,
      targetSecret: null,
      myGuesses: [],
      miniSquares: [],
      attemptsCount: 0,
      score: 0,
      solvedAtAttempt: null,
      solvedAtMs: null,
      eliminated: false,
      disconnectTimer: null,
    };

    const mode: OnlineMode = payload.mode === 'duel' ? 'duel' : 'race';
    const room: InternalRoom = {
      code,
      mode,
      isPublic: Boolean(payload.isPublic),
      generations: sanitizeGenerations(payload.generations),
      phase: 'lobby',
      maxPlayers: sanitizeMaxPlayers(mode, payload.maxPlayers),
      turnDurationMs: sanitizeTurnDurationMs(
        payload.turnDurationMs,
        this.turnDurationMs
      ),
      hostId: playerId,
      players: [player],
      turnOrder: [],
      currentTurnIndex: 0,
      turnNumber: 0,
      turnStartedAtMs: null,
      turnTimer: null,
      consecutiveTimeouts: 0,
      pickStartedAtMs: null,
      pickTimer: null,
      matchStartedAtMs: null,
      sharedSecret: null,
      sharedGuesses: [],
      lastEventText: null,
      winnerIds: [],
      winReason: null,
    };

    this.rooms.set(code, room);
    this.socketToRoom.set(socketId, code);
    this.emitRoom(room);
    if (room.isPublic) this.emitPublicList();

    return { ok: true, roomCode: code };
  }

  public joinRoom(socketId: string, payload: JoinRoomPayload): RoomActionAck {
    const code = payload.roomCode.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, error: 'Sala não encontrada. Verifique o código.' };
    }

    // Check reconnection via clientToken
    const existing = room.players.find(
      (p) => payload.clientToken && p.clientToken === payload.clientToken
    );
    if (existing) {
      const prevRoomCode = this.socketToRoom.get(socketId);
      if (prevRoomCode && prevRoomCode !== code) {
        this.leaveRoom(socketId);
      }
      if (existing.disconnectTimer) {
        clearTimeout(existing.disconnectTimer);
        existing.disconnectTimer = null;
      }
      if (existing.socketId && existing.socketId !== socketId) {
        this.socketToRoom.delete(existing.socketId);
      }
      existing.socketId = socketId;
      existing.isConnected = true;
      if (payload.playerName.trim()) {
        existing.name = sanitizeName(payload.playerName);
      }
      this.socketToRoom.set(socketId, code);
      this.emitRoom(room);
      return { ok: true, roomCode: code };
    }

    if (room.phase !== 'lobby') {
      return {
        ok: false,
        error: 'Esta partida já está em andamento.',
      };
    }

    if (room.players.length >= room.maxPlayers) {
      return {
        ok: false,
        error: 'Esta sala já está cheia.',
      };
    }

    this.leaveRoom(socketId);

    const player: InternalPlayer = {
      id: crypto.randomUUID(),
      clientToken: payload.clientToken || crypto.randomUUID(),
      socketId,
      name: sanitizeName(payload.playerName),
      color: this.nextAvailableColor(room),
      isConnected: true,
      ready: false,
      pickedPokemon: null,
      targetSecret: null,
      myGuesses: [],
      miniSquares: [],
      attemptsCount: 0,
      score: 0,
      solvedAtAttempt: null,
      solvedAtMs: null,
      eliminated: false,
      disconnectTimer: null,
    };

    room.players.push(player);
    this.socketToRoom.set(socketId, code);
    room.lastEventText = `${player.name} entrou na sala.`;
    this.emitRoom(room);
    if (room.isPublic) this.emitPublicList();

    return { ok: true, roomCode: code };
  }

  public updateSettings(
    socketId: string,
    updates: UpdateRoomSettingsPayload
  ): RoomActionAck {
    const room = this.getRoomBySocket(socketId);
    if (!room) return { ok: false, error: 'Sala não encontrada.' };
    const player = room.players.find((p) => p.socketId === socketId);
    if (!player || player.id !== room.hostId) {
      return { ok: false, error: 'Apenas o anfitrião pode alterar configurações.' };
    }
    if (room.phase !== 'lobby') {
      return { ok: false, error: 'Não é possível alterar durante a partida.' };
    }

    const nextMode: OnlineMode = updates.mode
      ? updates.mode === 'duel'
        ? 'duel'
        : 'race'
      : room.mode;
    const requestedMax =
      updates.maxPlayers !== undefined ? updates.maxPlayers : room.maxPlayers;
    const nextMax = sanitizeMaxPlayers(nextMode, requestedMax);

    if (room.players.length > nextMax) {
      return {
        ok: false,
        error: `A sala tem ${room.players.length} jogadores; essa configuração comporta no máximo ${nextMax}.`,
      };
    }

    room.mode = nextMode;
    room.maxPlayers = nextMax;

    if (updates.turnDurationMs !== undefined) {
      room.turnDurationMs = sanitizeTurnDurationMs(
        updates.turnDurationMs,
        room.turnDurationMs
      );
    }

    if (updates.generations) {
      room.generations = sanitizeGenerations(updates.generations);
    }

    if (typeof updates.isPublic === 'boolean') {
      room.isPublic = updates.isPublic;
    }

    this.emitRoom(room);
    this.emitPublicList();
    return { ok: true, roomCode: room.code };
  }

  public startMatch(socketId: string): RoomActionAck {
    const room = this.getRoomBySocket(socketId);
    if (!room) return { ok: false, error: 'Sala não encontrada.' };
    const actor = room.players.find((p) => p.socketId === socketId);
    if (!actor || actor.id !== room.hostId) {
      return { ok: false, error: 'Apenas o anfitrião pode iniciar a partida.' };
    }
    if (room.phase !== 'lobby' && room.phase !== 'finished') {
      return { ok: false, error: 'A partida já está em andamento.' };
    }

    const connectedPlayers = room.players.filter((p) => p.isConnected);
    if (connectedPlayers.length < 2) {
      return {
        ok: false,
        error: 'São necessários pelo menos 2 jogadores conectados para iniciar.',
      };
    }

    if (room.mode === 'duel' && room.players.length !== 2) {
      return {
        ok: false,
        error: 'O modo Duelo 1v1 exige exatamente 2 jogadores na sala.',
      };
    }

    this.clearTimers(room);
    room.sharedGuesses = [];
    room.sharedSecret = null;
    room.winnerIds = [];
    room.winReason = null;
    room.consecutiveTimeouts = 0;
    room.turnNumber = 1;
    room.matchStartedAtMs = Date.now();

    for (const p of room.players) {
      p.ready = false;
      p.pickedPokemon = null;
      p.targetSecret = null;
      p.myGuesses = [];
      p.miniSquares = [];
      p.attemptsCount = 0;
      p.solvedAtAttempt = null;
      p.solvedAtMs = null;
      p.eliminated = !p.isConnected;
    }

    if (room.mode === 'duel') {
      room.phase = 'picking';
      room.turnOrder = [];
      room.currentTurnIndex = 0;
      room.lastEventText =
        'Fase de escolha! Selecione o Pokémon secreto para o seu oponente descobrir.';
      this.startDuelPickTimer(room);
    } else {
      const pool = getPoolForGenerations(room.generations);
      room.sharedSecret = pickRandomPokemon(pool);
      room.phase = 'playing';
      room.turnOrder = shuffleIds(connectedPlayers.map((p) => p.id));
      room.currentTurnIndex = 0;
      const firstPlayer = room.players.find((p) => p.id === room.turnOrder[0]);
      room.lastEventText = `Partida iniciada! Vez de ${firstPlayer?.name ?? 'Jogador 1'} (${Math.round(room.turnDurationMs / 1000)}s).`;
      this.startTurnTimer(room);
    }

    this.emitRoom(room);
    if (room.isPublic) this.emitPublicList();
    return { ok: true, roomCode: room.code };
  }

  private startDuelPickTimer(room: InternalRoom) {
    if (room.pickTimer) clearTimeout(room.pickTimer);
    room.pickStartedAtMs = Date.now();
    room.pickTimer = setTimeout(() => {
      if (room.phase !== 'picking' || room.mode !== 'duel') return;
      const pool = getPoolForGenerations(room.generations);
      for (const p of room.players) {
        if (!p.pickedPokemon) {
          p.pickedPokemon = pickRandomPokemon(pool);
        }
      }
      this.beginDuelGuessingPhase(room, true);
    }, this.pickDurationMs);
  }

  private beginDuelGuessingPhase(room: InternalRoom, autoPicked: boolean) {
    if (room.pickTimer) {
      clearTimeout(room.pickTimer);
      room.pickTimer = null;
    }
    room.pickStartedAtMs = null;

    if (room.players.length < 2) return;
    const [p0, p1] = room.players;
    p0.targetSecret = p1.pickedPokemon;
    p1.targetSecret = p0.pickedPokemon;

    room.phase = 'playing';
    room.matchStartedAtMs = Date.now();
    room.lastEventText = autoPicked
      ? 'Tempo de escolha esgotado — escolhas aleatórias aplicadas! Descubram quem acerta em menos tentativas.'
      : 'Ambos os Pokémon foram escolhidos! Descubra o do oponente em menos tentativas.';

    this.emitRoom(room);
  }

  public pickDuelPokemon(socketId: string, pokemonId: number): RoomActionAck {
    const room = this.getRoomBySocket(socketId);
    if (!room) return { ok: false, error: 'Sala não encontrada.' };
    if (room.mode !== 'duel' || room.phase !== 'picking') {
      return { ok: false, error: 'A escolha de Pokémon não está ativa.' };
    }

    const player = room.players.find((p) => p.socketId === socketId);
    if (!player) return { ok: false, error: 'Jogador não encontrado.' };
    if (player.pickedPokemon) {
      return { ok: false, error: 'Você já confirmou sua escolha.' };
    }

    const pool = getPoolForGenerations(room.generations);
    const chosen = POKEMON_BY_ID.get(pokemonId);
    if (!chosen || !pool.some((p) => p.id === chosen.id)) {
      return { ok: false, error: 'Pokémon inválido para as gerações da sala.' };
    }

    player.pickedPokemon = chosen;
    room.lastEventText = `${player.name} já escolheu o Pokémon secreto!`;

    if (room.players.every((p) => p.pickedPokemon !== null)) {
      this.beginDuelGuessingPhase(room, false);
    } else {
      this.emitRoom(room);
    }

    return { ok: true, roomCode: room.code };
  }

  private startTurnTimer(room: InternalRoom) {
    if (room.turnTimer) clearTimeout(room.turnTimer);
    room.turnStartedAtMs = Date.now();

    room.turnTimer = setTimeout(() => {
      if (room.phase !== 'playing' || room.mode !== 'race') {
        return;
      }

      const timedOutId = room.turnOrder[room.currentTurnIndex];
      const timedOutPlayer = room.players.find((p) => p.id === timedOutId);
      room.consecutiveTimeouts += 1;

      if (room.consecutiveTimeouts >= MAX_CONSECUTIVE_TIMEOUTS) {
        this.clearTimers(room);
        room.phase = 'finished';
        room.winnerIds = [];
        room.winReason = 'tie';
        room.lastEventText =
          'Partida encerrada por inatividade (muitos turnos sem palpite).';
        this.emitRoom(room);
        return;
      }

      this.advanceTurn(
        room,
        `⏱ Tempo esgotado para ${timedOutPlayer?.name ?? 'Jogador'}!`
      );
    }, room.turnDurationMs);
  }

  private advanceTurn(room: InternalRoom, prefixMessage: string) {
    if (room.turnOrder.length === 0) return;

    const total = room.turnOrder.length;
    let nextIdx = room.currentTurnIndex;
    let found = false;

    for (let step = 1; step <= total; step++) {
      const candidateIdx = (room.currentTurnIndex + step) % total;
      const candidateId = room.turnOrder[candidateIdx];
      const candidate = room.players.find((p) => p.id === candidateId);
      if (candidate && !candidate.eliminated) {
        nextIdx = candidateIdx;
        found = true;
        break;
      }
    }

    if (!found) return;

    room.currentTurnIndex = nextIdx;
    room.turnNumber += 1;
    const nextPlayer = room.players.find(
      (p) => p.id === room.turnOrder[room.currentTurnIndex]
    );
    room.lastEventText = `${prefixMessage} Vez de ${nextPlayer?.name ?? 'Próximo'}.`;
    this.startTurnTimer(room);
    this.emitRoom(room);
  }

  public submitGuess(socketId: string, pokemonId: number): RoomActionAck {
    const room = this.getRoomBySocket(socketId);
    if (!room) return { ok: false, error: 'Sala não encontrada.' };
    if (room.phase !== 'playing') {
      return { ok: false, error: 'A partida não está aceitando palpites.' };
    }

    const player = room.players.find((p) => p.socketId === socketId);
    if (!player) return { ok: false, error: 'Jogador não encontrado.' };

    const pool = getPoolForGenerations(room.generations);
    const guess = POKEMON_BY_ID.get(pokemonId);
    if (!guess || !pool.some((p) => p.id === guess.id)) {
      return { ok: false, error: 'Pokémon fora do conjunto da sala.' };
    }

    if (room.mode === 'race') {
      return this.handleTurnBasedGuess(room, player, guess);
    }

    return this.handleDuelGuess(room, player, guess);
  }

  private handleTurnBasedGuess(
    room: InternalRoom,
    player: InternalPlayer,
    guess: Pokemon
  ): RoomActionAck {
    const activePlayerId = room.turnOrder[room.currentTurnIndex];
    if (activePlayerId !== player.id) {
      return { ok: false, error: 'Aguarde a sua vez para jogar!' };
    }
    if (!room.sharedSecret) {
      return { ok: false, error: 'Pokémon secreto não definido.' };
    }
    if (room.sharedGuesses.some((g) => g.evaluation.guess.id === guess.id)) {
      return { ok: false, error: 'Esse Pokémon já foi tentado nesta partida.' };
    }

    if (room.turnTimer) {
      clearTimeout(room.turnTimer);
      room.turnTimer = null;
    }

    const evaluation = evaluateGuess(guess, room.sharedSecret);
    const entry: TurnGuessEntry = {
      id: `${room.turnNumber}-${guess.id}`,
      playerId: player.id,
      playerName: player.name,
      playerColor: player.color,
      evaluation,
      turnNumber: room.turnNumber,
    };

    room.sharedGuesses = [entry, ...room.sharedGuesses];
    player.attemptsCount += 1;
    room.consecutiveTimeouts = 0;

    if (evaluation.isWin) {
      this.clearTimers(room);
      room.phase = 'finished';
      room.winnerIds = [player.id];
      room.winReason = 'guessed';
      player.score += 1;
      player.solvedAtAttempt = player.attemptsCount;
      player.solvedAtMs =
        room.matchStartedAtMs !== null ? Date.now() - room.matchStartedAtMs : null;
      room.lastEventText = `🏆 ${player.name} descobriu ${room.sharedSecret.name}!`;
      this.emitRoom(room);
      return { ok: true, roomCode: room.code };
    }

    this.advanceTurn(room, `${player.name} tentou ${guess.name}.`);
    return { ok: true, roomCode: room.code };
  }

  private handleDuelGuess(
    room: InternalRoom,
    player: InternalPlayer,
    guess: Pokemon
  ): RoomActionAck {
    if (player.solvedAtAttempt !== null) {
      return {
        ok: false,
        error: 'Você já descobriu! Aguarde o resultado do oponente.',
      };
    }
    if (!player.targetSecret) {
      return { ok: false, error: 'Alvo do duelo não encontrado.' };
    }
    if (player.myGuesses.some((ev) => ev.guess.id === guess.id)) {
      return { ok: false, error: 'Você já tentou este Pokémon.' };
    }

    const evaluation = evaluateGuess(guess, player.targetSecret);
    player.myGuesses = [evaluation, ...player.myGuesses];
    player.attemptsCount += 1;
    player.miniSquares = [toMiniSquareRow(evaluation), ...player.miniSquares];

    const opponent = room.players.find((p) => p.id !== player.id);

    if (evaluation.isWin) {
      player.score += 1;
      player.solvedAtAttempt = player.attemptsCount;
      player.solvedAtMs =
        room.matchStartedAtMs !== null ? Date.now() - room.matchStartedAtMs : null;

      if (!opponent) {
        room.phase = 'finished';
        room.winnerIds = [player.id];
        room.winReason = 'fewer_attempts';
        room.lastEventText = `🏆 ${player.name} venceu o duelo!`;
      } else if (opponent.solvedAtAttempt !== null) {
        room.phase = 'finished';
        if (player.solvedAtAttempt < opponent.solvedAtAttempt) {
          room.winnerIds = [player.id];
          room.winReason = 'fewer_attempts';
          room.lastEventText = `🏆 ${player.name} venceu (${player.solvedAtAttempt} vs ${opponent.solvedAtAttempt} tentativas)!`;
        } else if (player.solvedAtAttempt > opponent.solvedAtAttempt) {
          room.winnerIds = [opponent.id];
          room.winReason = 'fewer_attempts';
          room.lastEventText = `🏆 ${opponent.name} venceu (${opponent.solvedAtAttempt} vs ${player.solvedAtAttempt} tentativas)!`;
        } else {
          room.winnerIds = [player.id, opponent.id];
          room.winReason = 'tie';
          room.lastEventText = `🤝 Empate! Ambos descobriram em ${player.solvedAtAttempt} tentativas.`;
        }
      } else if (opponent.attemptsCount >= player.solvedAtAttempt) {
        // Opponent already failed at least as many guesses as player needed to win
        room.phase = 'finished';
        room.winnerIds = [player.id];
        room.winReason = 'fewer_attempts';
        room.lastEventText = `🏆 ${player.name} descobriu em ${player.solvedAtAttempt} ${player.solvedAtAttempt === 1 ? 'tentativa' : 'tentativas'} e venceu!`;
      } else {
        room.lastEventText = `⚡ ${player.name} descobriu em ${player.solvedAtAttempt} ${player.solvedAtAttempt === 1 ? 'tentativa' : 'tentativas'}! ${opponent.name} tem até a ${player.solvedAtAttempt}ª tentativa para empatar ou vencer.`;
      }

      this.emitRoom(room);
      return { ok: true, roomCode: room.code };
    }

    // Player missed: check if opponent already solved and player just ran out of tying chances
    if (
      opponent &&
      opponent.solvedAtAttempt !== null &&
      player.attemptsCount >= opponent.solvedAtAttempt
    ) {
      room.phase = 'finished';
      room.winnerIds = [opponent.id];
      room.winReason = 'fewer_attempts';
      room.lastEventText = `🏆 ${opponent.name} venceu o duelo com ${opponent.solvedAtAttempt} ${opponent.solvedAtAttempt === 1 ? 'tentativa' : 'tentativas'}!`;
    }

    this.emitRoom(room);
    return { ok: true, roomCode: room.code };
  }

  public forfeitMatch(socketId: string): RoomActionAck {
    const room = this.getRoomBySocket(socketId);
    if (!room) return { ok: false, error: 'Sala não encontrada.' };
    if (room.phase !== 'playing' && room.phase !== 'picking') {
      return { ok: false, error: 'Não há partida em andamento.' };
    }

    const player = room.players.find((p) => p.socketId === socketId);
    if (!player) return { ok: false, error: 'Jogador não encontrado.' };

    this.eliminatePlayerFromMatch(room, player, `${player.name} desistiu.`);
    return { ok: true, roomCode: room.code };
  }

  public returnToLobby(socketId: string): RoomActionAck {
    const room = this.getRoomBySocket(socketId);
    if (!room) return { ok: false, error: 'Sala não encontrada.' };
    const player = room.players.find((p) => p.socketId === socketId);
    if (!player || player.id !== room.hostId) {
      return { ok: false, error: 'Apenas o anfitrião pode voltar ao lobby.' };
    }

    this.clearTimers(room);
    room.phase = 'lobby';
    room.turnOrder = [];
    room.sharedSecret = null;
    room.sharedGuesses = [];
    room.winnerIds = [];
    room.winReason = null;
    room.lastEventText = 'Anfitrião retornou para a sala de espera.';
    for (const p of room.players) {
      p.ready = false;
      p.pickedPokemon = null;
      p.targetSecret = null;
      p.myGuesses = [];
      p.miniSquares = [];
      p.attemptsCount = 0;
      p.solvedAtAttempt = null;
      p.solvedAtMs = null;
      p.eliminated = false;
    }

    this.emitRoom(room);
    if (room.isPublic) this.emitPublicList();
    return { ok: true, roomCode: room.code };
  }

  private eliminatePlayerFromMatch(
    room: InternalRoom,
    player: InternalPlayer,
    reasonText: string
  ) {
    player.eliminated = true;

    if (room.mode === 'duel') {
      const remaining = room.players.filter((p) => !p.eliminated);
      this.clearTimers(room);
      room.phase = 'finished';
      room.winnerIds = remaining.map((p) => p.id);
      room.winReason = 'forfeit';
      room.lastEventText = `${reasonText} ${remaining[0] ? `${remaining[0].name} venceu por W.O.!` : ''}`;
      this.emitRoom(room);
      return;
    }

    // Race mode (2 to 4 players): check remaining active players
    const activeTurnIds = room.turnOrder.filter((id) => {
      const p = room.players.find((x) => x.id === id);
      return p && !p.eliminated;
    });

    if (activeTurnIds.length <= 1) {
      this.clearTimers(room);
      room.phase = 'finished';
      room.winnerIds = activeTurnIds;
      room.winReason = 'forfeit';
      const survivor = room.players.find((p) => p.id === activeTurnIds[0]);
      const winLabel =
        room.players.length <= 2 ? 'venceu por W.O.!' : 'venceu por sobrevivência!';
      room.lastEventText = `${reasonText} ${survivor ? `🏆 ${survivor.name} ${winLabel}` : ''}`;
      this.emitRoom(room);
      return;
    }

    const wasTheirTurn = room.turnOrder[room.currentTurnIndex] === player.id;
    if (wasTheirTurn) {
      if (room.turnTimer) {
        clearTimeout(room.turnTimer);
        room.turnTimer = null;
      }
      this.advanceTurn(room, reasonText);
    } else {
      room.lastEventText = reasonText;
      this.emitRoom(room);
    }
  }

  public handleDisconnect(socketId: string) {
    const code = this.socketToRoom.get(socketId);
    if (!code) return;
    const room = this.rooms.get(code);
    if (!room) {
      this.socketToRoom.delete(socketId);
      return;
    }

    const player = room.players.find((p) => p.socketId === socketId);
    if (!player) {
      this.socketToRoom.delete(socketId);
      return;
    }

    player.isConnected = false;
    this.socketToRoom.delete(socketId);
    room.lastEventText = `${player.name} perdeu a conexão...`;
    this.emitRoom(room);

    player.disconnectTimer = setTimeout(() => {
      this.removePlayerFromRoom(room, player.id, `${player.name} desconectou.`);
    }, this.disconnectGraceMs);
  }

  public leaveRoom(socketId: string) {
    const code = this.socketToRoom.get(socketId);
    if (!code) return;
    this.socketToRoom.delete(socketId);

    const room = this.rooms.get(code);
    if (!room) return;
    const player = room.players.find((p) => p.socketId === socketId);
    if (!player) return;

    if (player.disconnectTimer) {
      clearTimeout(player.disconnectTimer);
      player.disconnectTimer = null;
    }

    this.removePlayerFromRoom(room, player.id, `${player.name} saiu da sala.`);
  }

  private removePlayerFromRoom(
    room: InternalRoom,
    playerId: string,
    reasonText: string
  ) {
    const idx = room.players.findIndex((p) => p.id === playerId);
    if (idx === -1) return;

    const [removed] = room.players.splice(idx, 1);
    if (removed.disconnectTimer) {
      clearTimeout(removed.disconnectTimer);
      removed.disconnectTimer = null;
    }
    if (removed.socketId) {
      this.socketToRoom.delete(removed.socketId);
    }

    if (room.players.length === 0) {
      this.clearTimers(room);
      this.rooms.delete(room.code);
      if (room.isPublic) this.emitPublicList();
      return;
    }

    if (room.hostId === playerId) {
      const nextHost =
        room.players.find((p) => p.isConnected) ?? room.players[0];
      room.hostId = nextHost.id;
    }

    if (room.phase === 'playing' || room.phase === 'picking') {
      // For active match, handle elimination / W.O. cleanly
      if (room.mode === 'duel') {
        const remaining = room.players[0];
        this.clearTimers(room);
        room.phase = 'finished';
        room.winnerIds = remaining ? [remaining.id] : [];
        room.winReason = 'forfeit';
        room.lastEventText = `${reasonText} ${remaining ? `${remaining.name} venceu por W.O.!` : ''}`;
      } else {
        // Race (2 to 4 players)
        const wasTheirTurn = room.turnOrder[room.currentTurnIndex] === playerId;
        room.turnOrder = room.turnOrder.filter((id) => id !== playerId);
        if (room.currentTurnIndex >= room.turnOrder.length) {
          room.currentTurnIndex = 0;
        }
        const activeRemaining = room.turnOrder.filter((id) => {
          const p = room.players.find((x) => x.id === id);
          return p && !p.eliminated;
        });

        if (activeRemaining.length <= 1) {
          this.clearTimers(room);
          room.phase = 'finished';
          room.winnerIds = activeRemaining;
          room.winReason = 'forfeit';
          const survivor = room.players.find((p) => p.id === activeRemaining[0]);
          room.lastEventText = `${reasonText} ${survivor ? `🏆 ${survivor.name} venceu!` : ''}`;
        } else if (wasTheirTurn) {
          if (room.turnTimer) {
            clearTimeout(room.turnTimer);
            room.turnTimer = null;
          }
          room.currentTurnIndex =
            (room.currentTurnIndex - 1 + room.turnOrder.length) %
            room.turnOrder.length;
          this.advanceTurn(room, reasonText);
          return;
        } else {
          room.lastEventText = reasonText;
        }
      }
    } else {
      room.lastEventText = reasonText;
    }

    this.emitRoom(room);
    if (room.isPublic) this.emitPublicList();
  }

  private getRoomBySocket(socketId: string): InternalRoom | null {
    const code = this.socketToRoom.get(socketId);
    if (!code) return null;
    return this.rooms.get(code) ?? null;
  }

  public disposeAll() {
    for (const room of this.rooms.values()) {
      this.clearTimers(room);
      for (const p of room.players) {
        if (p.disconnectTimer) clearTimeout(p.disconnectTimer);
      }
    }
    this.rooms.clear();
    this.socketToRoom.clear();
  }
}
