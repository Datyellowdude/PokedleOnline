import type { GuessEvaluation, MatchStatus, Pokemon } from './pokemon.ts';

export type OnlineMode = 'race' | 'duel' | 'battle_royale';

export type RoomPhase = 'lobby' | 'picking' | 'playing' | 'finished';

export type WinReason = 'guessed' | 'fewer_attempts' | 'tie' | 'forfeit';

export const TURN_DURATION_MS = 15_000;
export const DUEL_PICK_DURATION_MS = 60_000;

export const PLAYER_COLORS = ['#dc2626', '#2563eb', '#16a34a', '#9333ea'] as const;

export interface TurnGuessEntry {
  id: string;
  playerId: string;
  playerName: string;
  playerColor: string;
  evaluation: GuessEvaluation;
  turnNumber: number;
}

export type MiniSquareRow = [
  MatchStatus,
  MatchStatus,
  MatchStatus,
  MatchStatus,
  MatchStatus,
  MatchStatus,
];

export interface OnlinePlayerView {
  id: string;
  name: string;
  isHost: boolean;
  isConnected: boolean;
  color: string;
  ready: boolean;
  hasPicked: boolean;
  attemptsCount: number;
  solvedAtAttempt: number | null;
  solvedAtMs: number | null;
  miniSquares: MiniSquareRow[];
}

export interface PublicRoomSummary {
  code: string;
  mode: OnlineMode;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  generations: number[];
  phase: RoomPhase;
}

export interface RevealedSecrets {
  shared?: Pokemon;
  byTargetPlayerId?: Record<string, Pokemon>;
}

export interface OnlineRoomState {
  code: string;
  mode: OnlineMode;
  isPublic: boolean;
  generations: number[];
  phase: RoomPhase;
  maxPlayers: number;
  hostId: string;
  myPlayerId: string;
  players: OnlinePlayerView[];
  turnOrder: string[];
  currentTurnPlayerId: string | null;
  turnDurationMs: number;
  turnRemainingMs: number | null;
  turnStartedAtServerMs: number | null;
  pickRemainingMs: number | null;
  serverNowMs: number;
  lastEventText: string | null;
  sharedGuesses: TurnGuessEntry[];
  myGuesses: GuessEvaluation[];
  myPickedPokemonId: number | null;
  winnerIds: string[];
  winReason: WinReason | null;
  revealedSecrets: RevealedSecrets | null;
}

export interface CreateRoomPayload {
  playerName: string;
  clientToken: string;
  mode: OnlineMode;
  generations: number[];
  isPublic: boolean;
}

export interface JoinRoomPayload {
  roomCode: string;
  playerName: string;
  clientToken: string;
}

export interface RoomActionAck {
  ok: boolean;
  roomCode?: string;
  error?: string;
}
