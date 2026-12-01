import { useState } from 'react';
import {
  Clock,
  Flame,
  Globe,
  Hash,
  Lock,
  Plus,
  RefreshCw,
  Swords,
  Users,
} from 'lucide-react';
import {
  TURN_DURATION_OPTIONS_SEC,
  type OnlineMode,
  type PublicRoomSummary,
} from '../types/online';
import {
  ONLINE_MODE_META,
  formatModeLabel,
  formatRaceMatchup,
  formatRoomGenerations,
} from './onlineMeta';

interface OnlineLobbyProps {
  playerName: string;
  onChangePlayerName: (name: string) => void;
  publicRooms: PublicRoomSummary[];
  initialInviteCode: string | null;
  connected: boolean;
  busy: boolean;
  error: string | null;
  onCreateRoom: (options: {
    mode: OnlineMode;
    generations: number[];
    isPublic: boolean;
    maxPlayers?: number;
    turnDurationMs?: number;
  }) => void;
  onJoinRoom: (code: string) => void;
  onRefreshRooms: () => void;
}

const GEN_PRESETS: Array<{ label: string; gens: number[] }> = [
  { label: 'Todas (I–IX)', gens: [1, 2, 3, 4, 5, 6, 7, 8, 9] },
  { label: 'Gen I–III', gens: [1, 2, 3] },
  { label: 'Kanto (Gen I)', gens: [1] },
];

const RACE_PLAYER_COUNTS = [2, 3, 4] as const;

const MODE_ICONS: Record<OnlineMode, typeof Flame> = {
  race: Flame,
  duel: Swords,
};

export function OnlineLobby({
  playerName,
  onChangePlayerName,
  publicRooms,
  initialInviteCode,
  connected,
  busy,
  error,
  onCreateRoom,
  onJoinRoom,
  onRefreshRooms,
}: OnlineLobbyProps) {
  const [selectedMode, setSelectedMode] = useState<OnlineMode>('race');
  const [raceMaxPlayers, setRaceMaxPlayers] = useState<number>(2);
  const [turnDurationSec, setTurnDurationSec] = useState<number>(15);
  const [selectedGens, setSelectedGens] = useState<number[]>([
    1, 2, 3, 4, 5, 6, 7, 8, 9,
  ]);
  const [isPublic, setIsPublic] = useState(true);
  const [joinCode, setJoinCode] = useState(initialInviteCode ?? '');

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim() || !connected || busy) return;
    onJoinRoom(joinCode.trim().toUpperCase());
  };

  const selectedModeLabel = formatModeLabel(
    selectedMode,
    selectedMode === 'race' ? raceMaxPlayers : 2
  );

  return (
    <div className="online-stack">
      {/* Player Name + Invite Banner */}
      <section className="online-card">
        <div className="online-card-header">
          <div>
            <span className="hero-eyebrow">Multiplayer Online</span>
            <h1 className="online-title">Arena Pokedle Online</h1>
            <p className="online-subtitle">
              Desafie outros treinadores em tempo real no modo Corrida (de 1v1 até
              1v1v1v1) ou no Duelo 1v1!
            </p>
          </div>
        </div>

        <div className="nickname-row">
          <label className="nickname-field">
            <span className="field-label">Seu nome de treinador</span>
            <input
              type="text"
              className="online-input"
              maxLength={20}
              placeholder="Ex.: Ash Ketchum"
              value={playerName}
              onChange={(e) => onChangePlayerName(e.target.value)}
            />
          </label>
        </div>

        {initialInviteCode && (
          <div className="invite-banner">
            <div>
              <strong>Convite recebido!</strong> Sala{' '}
              <span className="mono">{initialInviteCode}</span> pronta para entrar.
            </div>
            <button
              type="button"
              className="btn-online-primary"
              disabled={!connected || busy}
              onClick={() => onJoinRoom(initialInviteCode)}
            >
              Entrar na Sala {initialInviteCode}
            </button>
          </div>
        )}

        {error && (
          <div className="online-alert error" role="alert">
            {error}
          </div>
        )}
      </section>

      <div className="online-two-col">
        {/* Create Room */}
        <section className="online-card">
          <div className="online-section-head">
            <Plus size={18} />
            <h2>Criar Nova Sala</h2>
          </div>

          <div className="mode-card-grid">
            {(['race', 'duel'] as OnlineMode[]).map((mode) => {
              const meta = ONLINE_MODE_META[mode];
              const Icon = MODE_ICONS[mode];
              const active = selectedMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  className={`online-mode-card ${active ? 'active' : ''}`}
                  onClick={() => setSelectedMode(mode)}
                >
                  <div className="online-mode-top">
                    <span className="online-mode-icon">
                      <Icon size={16} />
                    </span>
                    <span className="online-mode-tag">{meta.shortTag}</span>
                  </div>
                  <div className="online-mode-name">{meta.label}</div>
                  <p className="online-mode-desc">{meta.description}</p>
                </button>
              );
            })}
          </div>

          {selectedMode === 'race' && (
            <>
              <div className="online-sub-group">
                <span className="field-label">Quantidade de jogadores</span>
                <div className="chip-row">
                  {RACE_PLAYER_COUNTS.map((count) => (
                    <button
                      key={count}
                      type="button"
                      className={`online-chip ${raceMaxPlayers === count ? 'active' : ''}`}
                      onClick={() => setRaceMaxPlayers(count)}
                    >
                      <Users size={14} />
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
                      className={`online-chip ${turnDurationSec === sec ? 'active' : ''}`}
                      onClick={() => setTurnDurationSec(sec)}
                    >
                      <Clock size={14} />
                      <span>{sec}s</span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          <div className="online-sub-group">
            <span className="field-label">Gerações permitidas</span>
            <div className="chip-row">
              {GEN_PRESETS.map((preset) => {
                const active =
                  preset.gens.length === selectedGens.length &&
                  preset.gens.every((g, i) => g === selectedGens[i]);
                return (
                  <button
                    key={preset.label}
                    type="button"
                    className={`online-chip ${active ? 'active' : ''}`}
                    onClick={() => setSelectedGens(preset.gens)}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="online-sub-group">
            <span className="field-label">Visibilidade da sala</span>
            <div className="chip-row">
              <button
                type="button"
                className={`online-chip ${isPublic ? 'active' : ''}`}
                onClick={() => setIsPublic(true)}
              >
                <Globe size={14} />
                <span>Pública (aparece na lista)</span>
              </button>
              <button
                type="button"
                className={`online-chip ${!isPublic ? 'active' : ''}`}
                onClick={() => setIsPublic(false)}
              >
                <Lock size={14} />
                <span>Privada (só por código)</span>
              </button>
            </div>
          </div>

          <button
            type="button"
            className="btn-online-primary full"
            disabled={!connected || busy}
            onClick={() =>
              onCreateRoom({
                mode: selectedMode,
                generations: selectedGens,
                isPublic,
                maxPlayers: selectedMode === 'race' ? raceMaxPlayers : 2,
                turnDurationMs: turnDurationSec * 1000,
              })
            }
          >
            <Plus size={16} />
            <span>
              {busy
                ? 'Criando sala...'
                : `Criar Sala (${selectedModeLabel})`}
            </span>
          </button>
        </section>

        {/* Join by code + Public rooms */}
        <div className="online-stack">
          <section className="online-card">
            <div className="online-section-head">
              <Hash size={18} />
              <h2>Entrar com Código</h2>
            </div>

            <form className="join-code-form" onSubmit={handleJoinSubmit}>
              <input
                type="text"
                className="online-input mono code-input"
                maxLength={8}
                placeholder="Ex.: A7K2M"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              />
              <button
                type="submit"
                className="btn-online-primary"
                disabled={!connected || busy || !joinCode.trim()}
              >
                Entrar
              </button>
            </form>
          </section>

          <section className="online-card">
            <div className="online-section-head space-between">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Users size={18} />
                <h2>Salas Públicas Abertas</h2>
              </div>
              <button
                type="button"
                className="icon-btn"
                style={{ height: 32, padding: '0 10px', fontSize: '0.78rem' }}
                onClick={onRefreshRooms}
                disabled={!connected}
              >
                <RefreshCw size={13} />
                <span>Atualizar</span>
              </button>
            </div>

            {publicRooms.length === 0 ? (
              <div className="public-rooms-empty">
                Nenhuma sala pública aguardando jogadores no momento. Crie uma ao
                lado para jogar!
              </div>
            ) : (
              <div className="public-rooms-list">
                {publicRooms.map((r) => (
                  <div key={r.code} className="public-room-row">
                    <div>
                      <div className="public-room-title">
                        <span>{formatModeLabel(r.mode, r.maxPlayers)}</span>
                        <span className="scope-pill mono">{r.code}</span>
                      </div>
                      <div className="public-room-sub">
                        Host: <strong>{r.hostName}</strong> ·{' '}
                        {formatRoomGenerations(r.generations)}
                        {r.mode === 'race'
                          ? ` · ${Math.round(r.turnDurationMs / 1000)}s/turno`
                          : ''}{' '}
                        ·{' '}
                        <span className="mono">
                          {r.playerCount}/{r.maxPlayers}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn-online-primary"
                      disabled={!connected || busy}
                      onClick={() => onJoinRoom(r.code)}
                    >
                      Entrar
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
