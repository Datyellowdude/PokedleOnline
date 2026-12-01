import { useEffect } from 'react';
import { Trash2, X } from 'lucide-react';
import { GENERATION_META } from '../data/pokedex';
import type { GameSettings, GameStats } from '../types/pokemon';

interface SettingsModalProps {
  isOpen: boolean;
  settings: GameSettings;
  stats: GameStats;
  onClose: () => void;
  onUpdateSettings: (next: GameSettings, generationsChanged: boolean) => void;
  onResetStats: () => void;
}

const ALL_GENS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

function arraysEqual(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  const sa = [...a].sort((x, y) => x - y);
  const sb = [...b].sort((x, y) => x - y);
  return sa.every((val, idx) => val === sb[idx]);
}

export function SettingsModal({
  isOpen,
  settings,
  stats,
  onClose,
  onUpdateSettings,
  onResetStats,
}: SettingsModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const setGenerations = (nextGens: number[]) => {
    if (nextGens.length === 0) return;
    const sorted = [...nextGens].sort((a, b) => a - b);
    const changed = !arraysEqual(sorted, settings.generations);
    onUpdateSettings({ ...settings, generations: sorted }, changed);
  };

  const toggleGeneration = (gen: number) => {
    const exists = settings.generations.includes(gen);
    if (exists && settings.generations.length === 1) return;
    const next = exists
      ? settings.generations.filter((g) => g !== gen)
      : [...settings.generations, gen];
    setGenerations(next);
  };

  const winRate =
    stats.gamesPlayed > 0
      ? Math.round((stats.gamesWon / stats.gamesPlayed) * 100)
      : 0;
  const avgAttempts =
    stats.gamesWon > 0
      ? (stats.totalAttemptsOnWins / stats.gamesWon).toFixed(1)
      : '—';

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={onClose}
    >
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 id="settings-modal-title" className="modal-title">
            Configurações e Estatísticas
          </h2>
          <button
            type="button"
            className="icon-btn square"
            onClick={onClose}
            aria-label="Fechar configurações"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-section">
          <h3 className="modal-section-title">Gerações ativas</h3>
          <p style={{ margin: '0 0 10px', fontSize: '0.78rem', color: '#64748b' }}>
            Alterar as gerações inicia uma nova partida aleatória com o filtro escolhido.
          </p>

          <div className="preset-grid">
            <button
              type="button"
              className={`preset-btn ${arraysEqual(settings.generations, ALL_GENS) ? 'active' : ''}`}
              onClick={() => setGenerations(ALL_GENS)}
            >
              <span className="preset-name">Nacional (I–IX)</span>
              <span className="preset-desc">Todos os 1.025 Pokémon</span>
            </button>

            <button
              type="button"
              className={`preset-btn ${arraysEqual(settings.generations, [1, 2, 3]) ? 'active' : ''}`}
              onClick={() => setGenerations([1, 2, 3])}
            >
              <span className="preset-name">Com Habitat Oficial</span>
              <span className="preset-desc">Gen I–III · 386 Pokémon</span>
            </button>

            <button
              type="button"
              className={`preset-btn ${arraysEqual(settings.generations, [1]) ? 'active' : ''}`}
              onClick={() => setGenerations([1])}
            >
              <span className="preset-name">Kanto Clássico</span>
              <span className="preset-desc">Gen I · 151 Pokémon</span>
            </button>
          </div>

          <div className="gen-chip-grid">
            {ALL_GENS.map((gen) => {
              const active = settings.generations.includes(gen);
              const meta = GENERATION_META[gen];
              return (
                <button
                  key={gen}
                  type="button"
                  className={`gen-chip ${active ? 'active' : ''}`}
                  onClick={() => toggleGeneration(gen)}
                >
                  <span>{meta.label}</span>
                  <span style={{ fontSize: '0.72rem', opacity: 0.8 }}>{meta.region}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="modal-section">
          <h3 className="modal-section-title">Preferências da partida</h3>

          <label className="toggle-row" style={{ cursor: 'pointer' }}>
            <div>
              <div className="toggle-label">Setas de direção (↑ / ↓)</div>
              <div className="toggle-sub">
                Indica se a geração ou estágio secreto é maior ou menor.
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.showDirectionArrows}
              onChange={(e) =>
                onUpdateSettings(
                  { ...settings, showDirectionArrows: e.target.checked },
                  false
                )
              }
              style={{ width: 18, height: 18, accentColor: '#DC2626' }}
            />
          </label>

          <label className="toggle-row" style={{ cursor: 'pointer' }}>
            <div>
              <div className="toggle-label">Botão de dica após 5 erros</div>
              <div className="toggle-sub">
                Permite revelar a categoria da Pokédex e a letra inicial.
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.showHintsButton}
              onChange={(e) =>
                onUpdateSettings(
                  { ...settings, showHintsButton: e.target.checked },
                  false
                )
              }
              style={{ width: 18, height: 18, accentColor: '#DC2626' }}
            />
          </label>
        </div>

        <div className="modal-section">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 8,
            }}
          >
            <h3 className="modal-section-title" style={{ margin: 0 }}>
              Suas estatísticas
            </h3>
            {stats.gamesPlayed > 0 && (
              <button
                type="button"
                className="icon-btn"
                style={{ height: 30, fontSize: '0.75rem', padding: '0 10px' }}
                onClick={onResetStats}
              >
                <Trash2 size={13} />
                <span>Zerar</span>
              </button>
            )}
          </div>

          <div className="stats-grid">
            <div className="stat-box">
              <div className="stat-box-val mono">{stats.gamesWon}</div>
              <div className="stat-box-lbl">Vitórias</div>
            </div>
            <div className="stat-box">
              <div className="stat-box-val mono">{winRate}%</div>
              <div className="stat-box-lbl">Aproveitamento</div>
            </div>
            <div className="stat-box">
              <div className="stat-box-val mono">{stats.bestStreak}</div>
              <div className="stat-box-lbl">Melhor seq.</div>
            </div>
            <div className="stat-box">
              <div className="stat-box-val mono">{avgAttempts}</div>
              <div className="stat-box-lbl">Média tent.</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
