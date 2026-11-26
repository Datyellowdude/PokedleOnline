import type { CSSProperties } from 'react';
import { ArrowDown, ArrowRight, ArrowUp } from 'lucide-react';
import {
  COLOR_META,
  GENERATION_META,
  HABITAT_LABELS,
  STAGE_LABELS,
} from '../data/pokedex';
import type { ComparisonDirection, GuessEvaluation, MatchStatus } from '../types/pokemon';
import { PokemonSprite } from './PokemonSprite';
import { TypeBadge } from './TypeBadge';

export interface GuessAuthorMeta {
  playerName: string;
  playerColor: string;
  turnNumber: number;
}

interface GuessTableProps {
  evaluations: GuessEvaluation[];
  latestGuessId: number | null;
  showDirectionArrows: boolean;
  guessAuthors?: Record<number, GuessAuthorMeta>;
}

function statusClass(status: MatchStatus): string {
  if (status === 'correct') return 'cell-status-correct';
  if (status === 'partial') return 'cell-status-partial';
  return 'cell-status-wrong';
}

function DirectionArrow({
  direction,
  show,
}: {
  direction: ComparisonDirection;
  show: boolean;
}) {
  if (!show || direction === 'equal') return null;
  return (
    <span
      className="direction-badge"
      title={
        direction === 'higher'
          ? 'O Pokémon secreto tem valor maior'
          : 'O Pokémon secreto tem valor menor'
      }
      aria-label={direction === 'higher' ? 'Maior' : 'Menor'}
    >
      {direction === 'higher' ? (
        <ArrowUp size={13} strokeWidth={3} />
      ) : (
        <ArrowDown size={13} strokeWidth={3} />
      )}
    </span>
  );
}

export function GuessTable({
  evaluations,
  latestGuessId,
  showDirectionArrows,
  guessAuthors,
}: GuessTableProps) {
  return (
    <section aria-label="Tabela de tentativas">
      <div className="legend-bar">
        <div className="legend-items">
          <span className="legend-item">
            <span className="legend-dot green" />
            Verde = Correto
          </span>
          <span className="legend-item">
            <span className="legend-dot yellow" />
            Amarelo = Próximo / Parcial
          </span>
          <span className="legend-item">
            <span className="legend-dot red" />
            Vermelho = Incorreto
          </span>
        </div>
        {evaluations.length > 0 && (
          <span className="scroll-hint">
            Deslize a tabela <ArrowRight size={12} />
          </span>
        )}
      </div>

      <div className="table-card">
        {evaluations.length === 0 ? (
          <div className="empty-board">
            <svg width="46" height="46" viewBox="0 0 36 36" fill="none" aria-hidden="true">
              <circle cx="18" cy="18" r="16" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="2" />
              <path d="M2.5 18A15.5 15.5 0 0 1 33.5 18H2.5Z" fill="#FEE2E2" stroke="#CBD5E1" strokeWidth="1.8" />
              <rect x="2" y="16.8" width="32" height="2.4" fill="#CBD5E1" />
              <circle cx="18" cy="18" r="4.8" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="2" />
            </svg>
            <p className="empty-board-title">Nenhuma tentativa ainda</p>
            <p className="empty-board-sub">
              Escolha um Pokémon na barra de pesquisa acima para iniciar a comparação.
            </p>
          </div>
        ) : (
          <div className="table-scroll">
            <div className="guess-grid-table" role="table">
              <div className="guess-header-row" role="row">
                <div className="guess-header-cell" role="columnheader">
                  Pokémon
                </div>
                <div className="guess-header-cell" role="columnheader">
                  Tipo
                </div>
                <div className="guess-header-cell" role="columnheader">
                  Geração
                </div>
                <div className="guess-header-cell" role="columnheader">
                  Estágio evolutivo
                </div>
                <div className="guess-header-cell" role="columnheader">
                  Última evolução
                </div>
                <div className="guess-header-cell" role="columnheader">
                  Habitat
                </div>
                <div className="guess-header-cell" role="columnheader">
                  Cor
                </div>
              </div>

              {evaluations.map((ev) => {
                const { guess } = ev;
                const isNew = guess.id === latestGuessId;
                const genMeta = GENERATION_META[guess.generation];
                const colorMeta = COLOR_META[guess.color];
                const author = guessAuthors?.[guess.id];
                const typeCellClass =
                  ev.types.status === 'partial'
                    ? 'cell-types-partial'
                    : statusClass(ev.types.status);

                return (
                  <div
                    key={guess.id}
                    className={`guess-row ${isNew ? 'is-new' : ''}`}
                    role="row"
                  >
                    {/* 1. Pokémon */}
                    <div
                      className={`cell-card cell-pokemon ${ev.isWin ? 'win-cell' : ''}`}
                      style={{ '--col-idx': 0 } as CSSProperties}
                      role="cell"
                    >
                      <PokemonSprite
                        src={guess.sprite}
                        fallbackSrc={guess.spriteFallback}
                        alt={guess.name}
                        size={54}
                      />
                      <div className="pokemon-cell-info">
                        <span className="pokemon-cell-id mono">
                          #{String(guess.id).padStart(4, '0')}
                        </span>
                        <span className="pokemon-cell-name">{guess.name}</span>
                        {author && (
                          <span
                            className="guess-author-pill"
                            style={{
                              borderColor: author.playerColor,
                              color: author.playerColor,
                            }}
                          >
                            <span
                              className="guess-author-dot"
                              style={{ backgroundColor: author.playerColor }}
                            />
                            <span>{author.playerName}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* 2. Tipo */}
                    <div
                      className={`cell-card ${typeCellClass}`}
                      style={{ '--col-idx': 1 } as CSSProperties}
                      role="cell"
                    >
                      <div className="type-stack">
                        {ev.types.badges.map((b) => (
                          <TypeBadge
                            key={b.type}
                            type={b.type}
                            matched={b.matched}
                            showEvaluation={ev.types.status === 'partial'}
                          />
                        ))}
                        {ev.types.missingSecondType && (
                          <span className="missing-type-note">+ 2º tipo</span>
                        )}
                      </div>
                    </div>

                    {/* 3. Geração */}
                    <div
                      className={`cell-card ${statusClass(ev.generation.status)}`}
                      style={{ '--col-idx': 2 } as CSSProperties}
                      role="cell"
                    >
                      <div className="cell-main-value">
                        <span>{genMeta?.label ?? `Gen ${guess.generation}`}</span>
                        <DirectionArrow
                          direction={ev.generation.direction}
                          show={showDirectionArrows}
                        />
                      </div>
                      <span className="cell-sub-value">{genMeta?.region}</span>
                    </div>

                    {/* 4. Estágio evolutivo */}
                    <div
                      className={`cell-card ${statusClass(ev.stage.status)}`}
                      style={{ '--col-idx': 3 } as CSSProperties}
                      role="cell"
                    >
                      <div className="cell-main-value">
                        <span>{STAGE_LABELS[guess.stage]}</span>
                        <DirectionArrow
                          direction={ev.stage.direction}
                          show={showDirectionArrows}
                        />
                      </div>
                    </div>

                    {/* 5. Última evolução */}
                    <div
                      className={`cell-card ${statusClass(ev.evolution.status)}`}
                      style={{ '--col-idx': 4 } as CSSProperties}
                      role="cell"
                    >
                      <span className="cell-main-value">
                        {ev.evolution.isFinalEvolution ? 'Sim' : 'Não'}
                      </span>
                    </div>

                    {/* 6. Habitat */}
                    <div
                      className={`cell-card ${statusClass(ev.habitat.status)}`}
                      style={{ '--col-idx': 5 } as CSSProperties}
                      role="cell"
                    >
                      <span className="cell-main-value">
                        {HABITAT_LABELS[guess.habitat]}
                      </span>
                    </div>

                    {/* 7. Cor */}
                    <div
                      className={`cell-card ${statusClass(ev.color.status)}`}
                      style={{ '--col-idx': 6 } as CSSProperties}
                      role="cell"
                    >
                      <div className="color-swatch-wrap">
                        <span
                          className="color-swatch-dot"
                          style={{ backgroundColor: colorMeta.hex }}
                          aria-hidden="true"
                        />
                        <span className="cell-main-value">{colorMeta.label}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
