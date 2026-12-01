import { useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  Crown,
  Globe,
  Link2,
  Lock,
  LogOut,
  Play,
  Trophy,
  Users,
} from 'lucide-react';
import {
  TURN_DURATION_OPTIONS_SEC,
  type OnlineMode,
  type OnlineRoomState,
  type UpdateRoomSettingsPayload,
} from '../types/online';
import {
  ONLINE_MODE_META,
  formatModeLabel,
  formatRaceMatchup,
  formatRoomGenerations,
} from './onlineMeta';

interface OnlineRoomLobbyProps {
  room: OnlineRoomState;
  error: string | null;
  onUpdateSettings: (updates: UpdateRoomSettingsPayload) => void;
  onStartMatch: () => void;
  onLeaveRoom: () => void;
}

const RACE_PLAYER_COUNTS = [2, 3, 4] as const;

export function OnlineRoomLobby({
  room,
  error,
  onUpdateSettings,
  onStartMatch,
  onLeaveRoom,
}: OnlineRoomLobbyProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const isHost = room.hostId === room.myPlayerId;
  const connectedCount = room.players.filter((p) => p.isConnected).length;
  const canStart =
    isHost &&
    (room.mode === 'race'
      ? connectedCount >= 2
      : connectedCount === 2 && room.players.length === 2);

  const modeMeta = ONLINE_MODE_META[room.mode];
  const modeLabel = formatModeLabel(room.mode, room.maxPlayers);
  const turnSeconds = Math.round(room.turnDurationMs / 1000);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      setCopiedCode(false);
    }
  };

  const handleCopyLink = async () => {
    const url = `${window.location.origin}${window.location.pathname}?room=${room.code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setCopiedLink(false);
    }
  };

  const slots = Array.from({ length: room.maxPlayers }, (_, idx) => {
    return room.players[idx] ?? null;
  });

  return (
    <div className="online-stack">
      <section className="online-card">
        <div className="room-lobby-top">
          <div>
            <div className="room-badges-row">
              <span className="hero-eyebrow">{modeLabel}</span>
              <span className="scope-pill">
                {room.isPublic ? <Globe size={12} /> : <Lock size={12} />}
                <span>{room.isPublic ? 'Sala Pública' : 'Sala Privada'}</span>
              </span>
              <span className="scope-pill">
                {formatRoomGenerations(room.generations)}
              </span>
              {room.mode === 'race' && (
                <span className="scope-pill">
                  <Clock size={12} />
                  <span>{turnSeconds}s por palpite</span>
                </span>
              )}
            </div>
            <h1 className="online-title" style={{ marginTop: 6 }}>
              Sala de Espera · <span className="mono">{room.code}</span>
            </h1>
            <p className="online-subtitle">{modeMeta.description}</p>
          </div>

          <div className="room-share-actions">
            <button type="button" className="icon-btn" onClick={handleCopyCode}>
              {copiedCode ? <Check size={15} color="#16a34a" /> : <Copy size={15} />}
              <span>{copiedCode ? 'Código copiado' : `Copiar ${room.code}`}</span>
            </button>
            <button type="button" className="icon-btn" onClick={handleCopyLink}>
              {copiedLink ? <Check size={15} color="#16a34a" /> : <Link2 size={15} />}
              <span>{copiedLink ? 'Link copiado!' : 'Copiar Link'}</span>
            </button>
            <button
              type="button"
              className="icon-btn danger-outline"
              onClick={onLeaveRoom}
            >
              <LogOut size={15} />
              <span>Sair</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="online-alert error" role="alert">
            {error}
          </div>
        )}

        {room.lastEventText && (
          <div className="online-alert info">{room.lastEventText}</div>
        )}

        {/* Players Grid */}
        <div className="online-sub-group">
          <div className="online-section-head">
            <Users size={17} />
            <h2>
              Jogadores ({room.players.length}/{room.maxPlayers})
            </h2>
          </div>

          <div className="player-slots-grid">
            {slots.map((player, idx) =>
              player ? (
                <div
                  key={player.id}
                  className={`player-slot-card occupied ${
                    player.id === room.myPlayerId ? 'is-me' : ''
                  }`}
                >
                  <div className="player-slot-main">
                    <span
                      className="player-color-badge"
                      style={{ backgroundColor: player.color }}
                    >
                      P{idx + 1}
                    </span>
                    <div>
                      <div className="player-slot-name">
                        {player.name}
                        {player.id === room.myPlayerId && (
                          <span className="me-tag">Você</span>
                        )}
                      </div>
                      <div className="player-slot-status">
                        {player.isConnected ? 'Pronto na sala' : 'Reconectando...'}
                      </div>
                    </div>
                  </div>
                  <div className="player-slot-badges">
                    <span className="score-pill mono" title="Pontos na sala">
                      <Trophy size={12} />
                      <span>
                        {player.score} {player.score === 1 ? 'pt' : 'pts'}
                      </span>
                    </span>
                    {player.isHost && (
                      <span className="host-pill" title="Anfitrião da sala">
                        <Crown size={13} />
                        <span>Host</span>
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <div key={`empty-${idx}`} className="player-slot-card empty">
                  <span className="player-color-badge muted">P{idx + 1}</span>
                  <span className="empty-slot-text">Aguardando jogador...</span>
                </div>
              )
            )}
          </div>
        </div>

        {/* Host Controls */}
        {isHost ? (
          <div className="host-controls-box">
            <div className="online-sub-group">
              <span className="field-label">Alterar modo da sala</span>
              <div className="chip-row">
                {(['race', 'duel'] as OnlineMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`online-chip ${room.mode === m ? 'active' : ''}`}
                    onClick={() => onUpdateSettings({ mode: m })}
                  >
                    {ONLINE_MODE_META[m].label}
                  </button>
                ))}
                <button
                  type="button"
                  className="online-chip"
                  onClick={() => onUpdateSettings({ isPublic: !room.isPublic })}
                >
                  {room.isPublic ? 'Tornar Privada' : 'Tornar Pública'}
                </button>
              </div>
            </div>

            {room.mode === 'race' && (
              <>
                <div className="online-sub-group">
                  <span className="field-label">Quantidade de jogadores</span>
                  <div className="chip-row">
                    {RACE_PLAYER_COUNTS.map((count) => (
                      <button
                        key={count}
                        type="button"
                        disabled={room.players.length > count}
                        className={`online-chip ${room.maxPlayers === count ? 'active' : ''}`}
                        onClick={() => onUpdateSettings({ maxPlayers: count })}
                      >
                        <Users size={13} />
                        <span>
                          {count} jogadores ({formatRaceMatchup(count)})
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="online-sub-group">
                  <span className="field-label">Tempo para adivinhar (por turno)</span>
                  <div className="chip-row">
                    {TURN_DURATION_OPTIONS_SEC.map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        className={`online-chip ${turnSeconds === sec ? 'active' : ''}`}
                        onClick={() =>
                          onUpdateSettings({ turnDurationMs: sec * 1000 })
                        }
                      >
                        <Clock size={13} />
                        <span>{sec}s</span>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            <div className="start-match-bar">
              <span className="start-hint">
                {canStart
                  ? room.mode === 'race' && room.players.length < room.maxPlayers
                    ? `Você pode iniciar agora com ${room.players.length} jogadores ou aguardar até ${room.maxPlayers}.`
                    : 'Tudo pronto para começar!'
                  : 'Aguardando pelo menos 2 jogadores conectados para iniciar.'}
              </span>
              <button
                type="button"
                className="btn-online-primary lg"
                disabled={!canStart}
                onClick={onStartMatch}
              >
                <Play size={17} />
                <span>Iniciar Partida</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="waiting-host-bar">
            Aguardando o anfitrião iniciar a partida...
          </div>
        )}
      </section>
    </div>
  );
}
