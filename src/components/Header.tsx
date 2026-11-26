import { Flame, Globe, HelpCircle, RotateCcw, Settings, User } from 'lucide-react';

export type AppMode = 'solo' | 'online';

interface HeaderProps {
  appMode: AppMode;
  onChangeAppMode: (mode: AppMode) => void;
  attempts: number;
  streak: number;
  poolCount: number;
  generationsLabel: string;
  onlineConnected: boolean;
  onlineRoomCode: string | null;
  onNewGame: () => void;
  onOpenHelp: () => void;
  onOpenSettings: () => void;
}

export function Header({
  appMode,
  onChangeAppMode,
  attempts,
  streak,
  poolCount,
  generationsLabel,
  onlineConnected,
  onlineRoomCode,
  onNewGame,
  onOpenHelp,
  onOpenSettings,
}: HeaderProps) {
  return (
    <header className="site-header">
      <div className="header-inner">
        <div className="brand-group">
          <div className="brand-logo">
            <svg width="32" height="32" viewBox="0 0 36 36" fill="none" aria-hidden="true">
              <circle cx="18" cy="18" r="16" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.4" />
              <path
                d="M2.6 18A15.4 15.4 0 0 1 33.4 18H2.6Z"
                fill="#DC2626"
                stroke="#0F172A"
                strokeWidth="2.2"
              />
              <rect x="2" y="16.5" width="32" height="3" fill="#0F172A" />
              <circle cx="18" cy="18" r="5.5" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.4" />
              <circle cx="18" cy="18" r="2.2" fill="#0F172A" />
            </svg>
            <div className="brand-title">
              Poké<span>Dle</span>
            </div>
          </div>

          <div className="mode-switch" role="tablist" aria-label="Modo de jogo">
            <button
              type="button"
              role="tab"
              aria-selected={appMode === 'solo'}
              className={`mode-switch-btn ${appMode === 'solo' ? 'active' : ''}`}
              onClick={() => onChangeAppMode('solo')}
            >
              <User size={14} />
              <span>Solo</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={appMode === 'online'}
              className={`mode-switch-btn ${appMode === 'online' ? 'active' : ''}`}
              onClick={() => onChangeAppMode('online')}
            >
              <Globe size={14} />
              <span>Online</span>
            </button>
          </div>

          {appMode === 'solo' && (
            <span className="scope-pill" title="Gerações e Pokémon ativos na partida">
              {generationsLabel} · {poolCount}
            </span>
          )}
        </div>

        <div className="header-actions">
          {appMode === 'solo' ? (
            <>
              <div className="stat-pill" aria-label={`Tentativas: ${attempts}`}>
                <span className="btn-label-hide-sm">Tentativas:</span>
                <span className="mono">{attempts}</span>
              </div>

              {streak > 0 && (
                <div className="stat-pill streak" title="Sequência atual de vitórias">
                  <Flame size={14} />
                  <span className="mono">{streak}</span>
                </div>
              )}

              <button
                type="button"
                className="icon-btn primary"
                onClick={onNewGame}
                title="Iniciar nova partida aleatória"
              >
                <RotateCcw size={15} />
                <span className="btn-label-hide-sm">Nova Partida</span>
              </button>
            </>
          ) : (
            <div className="header-online-pills">
              {onlineRoomCode && (
                <span className="stat-pill mono" title="Código da sala atual">
                  Sala: {onlineRoomCode}
                </span>
              )}
              <span
                className={`conn-pill ${onlineConnected ? 'online' : 'offline'}`}
                title={
                  onlineConnected
                    ? 'Conectado ao servidor multiplayer'
                    : 'Conectando ao servidor...'
                }
              >
                <span className="conn-dot" />
                <span className="btn-label-hide-sm">
                  {onlineConnected ? 'Conectado' : 'Conectando...'}
                </span>
              </span>
            </div>
          )}

          <button
            type="button"
            className="icon-btn square"
            onClick={onOpenHelp}
            aria-label="Ajuda e regras"
            title="Como jogar"
          >
            <HelpCircle size={18} />
          </button>

          <button
            type="button"
            className="icon-btn square"
            onClick={onOpenSettings}
            aria-label="Configurações"
            title="Configurações"
          >
            <Settings size={18} />
          </button>
        </div>
      </div>
    </header>
  );
}
