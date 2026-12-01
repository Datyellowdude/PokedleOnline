import { useCallback, useEffect, useState } from 'react';
import {
  getClientToken,
  getOnlineSocket,
  loadSavedPlayerName,
  savePlayerName,
} from '../online/socket';
import type {
  OnlineMode,
  OnlineRoomState,
  PublicRoomSummary,
  RoomActionAck,
  UpdateRoomSettingsPayload,
} from '../types/online';
import { OnlineDuelPick } from './OnlineDuelPick';
import { OnlineLobby } from './OnlineLobby';
import { OnlineMatchView } from './OnlineMatchView';
import { OnlineRoomLobby } from './OnlineRoomLobby';

interface OnlineArenaProps {
  initialInviteCode: string | null;
  showDirectionArrows: boolean;
  onConnectionChange: (connected: boolean) => void;
  onRoomCodeChange: (code: string | null) => void;
}

export function OnlineArena({
  initialInviteCode,
  showDirectionArrows,
  onConnectionChange,
  onRoomCodeChange,
}: OnlineArenaProps) {
  const [playerName, setPlayerName] = useState<string>(loadSavedPlayerName);
  const [connected, setConnected] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [publicRooms, setPublicRooms] = useState<PublicRoomSummary[]>([]);
  const [room, setRoom] = useState<OnlineRoomState | null>(null);

  useEffect(() => {
    const socket = getOnlineSocket();

    const handleConnect = () => {
      setConnected(true);
      onConnectionChange(true);
      socket.emit('rooms:get');
    };

    const handleDisconnect = () => {
      setConnected(false);
      onConnectionChange(false);
    };

    const handleRoomsList = (list: PublicRoomSummary[]) => {
      setPublicRooms(list);
    };

    const handleRoomState = (nextState: OnlineRoomState) => {
      setRoom(nextState);
      setError(null);
      onRoomCodeChange(nextState.code);
    };

    const handleRoomLeft = () => {
      setRoom(null);
      onRoomCodeChange(null);
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('rooms:list', handleRoomsList);
    socket.on('room:state', handleRoomState);
    socket.on('room:left', handleRoomLeft);

    if (!socket.connected) {
      socket.connect();
    } else {
      handleConnect();
    }

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('rooms:list', handleRoomsList);
      socket.off('room:state', handleRoomState);
      socket.off('room:left', handleRoomLeft);
    };
  }, [onConnectionChange, onRoomCodeChange]);

  const handleChangePlayerName = useCallback((name: string) => {
    setPlayerName(name);
    savePlayerName(name);
  }, []);

  const handleAck = useCallback((res: RoomActionAck) => {
    setBusy(false);
    if (!res.ok && res.error) {
      setError(res.error);
    } else {
      setError(null);
    }
  }, []);

  const handleCreateRoom = useCallback(
    (options: {
      mode: OnlineMode;
      generations: number[];
      isPublic: boolean;
      maxPlayers?: number;
      turnDurationMs?: number;
    }) => {
      const socket = getOnlineSocket();
      setBusy(true);
      setError(null);
      socket.emit(
        'room:create',
        {
          playerName: playerName || 'Treinador',
          clientToken: getClientToken(),
          mode: options.mode,
          generations: options.generations,
          isPublic: options.isPublic,
          maxPlayers: options.maxPlayers,
          turnDurationMs: options.turnDurationMs,
        },
        handleAck
      );
    },
    [playerName, handleAck]
  );

  const handleJoinRoom = useCallback(
    (code: string) => {
      const socket = getOnlineSocket();
      setBusy(true);
      setError(null);
      socket.emit(
        'room:join',
        {
          roomCode: code,
          playerName: playerName || 'Treinador',
          clientToken: getClientToken(),
        },
        handleAck
      );
    },
    [playerName, handleAck]
  );

  const handleRefreshRooms = useCallback(() => {
    getOnlineSocket().emit('rooms:get');
  }, []);

  const handleUpdateSettings = useCallback(
    (updates: UpdateRoomSettingsPayload) => {
      getOnlineSocket().emit('room:settings', updates, handleAck);
    },
    [handleAck]
  );

  const handleStartMatch = useCallback(() => {
    getOnlineSocket().emit('room:start', handleAck);
  }, [handleAck]);

  const handlePickDuelPokemon = useCallback(
    (pokemonId: number) => {
      getOnlineSocket().emit('duel:pick', { pokemonId }, handleAck);
    },
    [handleAck]
  );

  const handleGuess = useCallback(
    (pokemonId: number) => {
      getOnlineSocket().emit('game:guess', { pokemonId }, handleAck);
    },
    [handleAck]
  );

  const handleForfeit = useCallback(() => {
    getOnlineSocket().emit('game:forfeit', handleAck);
  }, [handleAck]);

  const handleReturnToLobby = useCallback(() => {
    getOnlineSocket().emit('room:return_lobby', handleAck);
  }, [handleAck]);

  const handleLeaveRoom = useCallback(() => {
    getOnlineSocket().emit('room:leave');
    setRoom(null);
    setError(null);
    onRoomCodeChange(null);
  }, [onRoomCodeChange]);

  if (!room) {
    return (
      <OnlineLobby
        playerName={playerName}
        onChangePlayerName={handleChangePlayerName}
        publicRooms={publicRooms}
        initialInviteCode={initialInviteCode}
        connected={connected}
        busy={busy}
        error={error}
        onCreateRoom={handleCreateRoom}
        onJoinRoom={handleJoinRoom}
        onRefreshRooms={handleRefreshRooms}
      />
    );
  }

  if (room.phase === 'lobby') {
    return (
      <OnlineRoomLobby
        room={room}
        error={error}
        onUpdateSettings={handleUpdateSettings}
        onStartMatch={handleStartMatch}
        onLeaveRoom={handleLeaveRoom}
      />
    );
  }

  if (room.mode === 'duel' && room.phase === 'picking') {
    return (
      <OnlineDuelPick
        room={room}
        error={error}
        onPickPokemon={handlePickDuelPokemon}
        onForfeit={handleForfeit}
        onLeaveRoom={handleLeaveRoom}
      />
    );
  }

  return (
    <OnlineMatchView
      room={room}
      showDirectionArrows={showDirectionArrows}
      error={error}
      onGuess={handleGuess}
      onForfeit={handleForfeit}
      onPlayAgain={handleStartMatch}
      onReturnToLobby={handleReturnToLobby}
      onLeaveRoom={handleLeaveRoom}
    />
  );
}
