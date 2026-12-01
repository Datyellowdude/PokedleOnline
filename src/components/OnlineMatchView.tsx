import { useMemo } from 'react';
import {
  ArrowLeft,
  Clock,
  Crown,
  Flag,
  LogOut,
  RotateCcw,
  Swords,
  Trophy,
} from 'lucide-react';
import {
  ALL_POKEMON,
  COLOR_META,
  GENERATION_META,
  HABITAT_LABELS,
  POKEMON_BY_ID,
  STAGE_LABELS,
} from '../data/pokedex';
import type { OnlineRoomState } from '../types/online';
import type { GuessEvaluation, Pokemon } from '../types/pokemon';
import { GuessTable, type GuessAuthorMeta } from './GuessTable';
import { PokemonSprite } from './PokemonSprite';
import { SearchBar } from './SearchBar';
import { TypeBadge } from './TypeBadge';
import { formatModeLabel, useServerCountdown } from './onlineMeta';

interface OnlineMatchViewProps {
  room: OnlineRoomState;
  showDirectionArrows: boolean;
  error: string | null;
  onGuess: (pokemonId: number) => void;
  onForfeit: () => void;
  onPlayAgain: () => void;
  onReturnToLobby: () => void;
  onLeaveRoom: () => void;
}

function SecretSummaryCard({
  label,
  pokemon,
}: {
  label: string;
  pokemon: Pokemon;
}) {
  const genMeta = GENERATION_META[pokemon.generation];
  return (
    <div className="secret-reveal-box">
      <div className="secret-reveal-label">{label}</div>
      <div className="secret-reveal-body">
        <PokemonSprite
          src={pokemon.sprite}
          fallbackSrc={pokemon.spriteFallback}
          alt={pokemon.name}
          size={84}
        />
        <div>
          <div className="secret-reveal-name">
            {pokemon.name}{' '}
            <span className="mono" style={{ fontSize: '0.88rem', color: '#64748b' }}>
              #{String(pokemon.id).padStart(4, '0')}
            </span>
          </div>
          <div className="victory-meta" style={{ marginTop: 6, marginBottom: 0 }}>
            {pokemon.types.map((t) => (
              <TypeBadge key={t} type={t} compact />
            ))}
            <span className="scope-pill">
              {genMeta?.label} ({genMeta?.region})
            </span>
            <span className="scope-pill">{STAGE_LABELS[pokemon.stage]}</span>
            <span className="scope-pill">
              Habitat: {HABITAT_LABELS[pokemon.habitat]}
            </span>
            <span className="scope-pill">
              Cor: {COLOR_META[pokemon.color].label}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function OnlineMatchView({
  room,
  showDirectionArrows,
  error,
  onGuess,
  onForfeit,
  onPlayAgain,
  onReturnToLobby,
  onLeaveRoom,
}: OnlineMatchViewProps) {
  const isTurnMode = room.mode === 'race';
  const isFinished = room.phase === 'finished';
  const isHost = room.hostId === room.myPlayerId;
  const me = room.players.find((p) => p.id === room.myPlayerId);
  const opponent = room.players.find((p) => p.id !== room.myPlayerId);

  const activePool = useMemo(() => {
    const genSet = new Set(room.generations);
    const filtered = ALL_POKEMON.filter((p) => genSet.has(p.generation));
    return filtered.length > 0 ? filtered : ALL_POKEMON;
  }, [room.generations]);

  const poolIds = useMemo(
    () => new Set(activePool.map((p) => p.id)),
    [activePool]
  );

  // Sync countdown for turn-based mode
  const syncKey = `${room.code}-${room.currentTurnPlayerId ?? 'none'}-${room.sharedGuesses.length}-${room.turnStartedAtServerMs ?? 0}`;
  const turnRemainingMs = useServerCountdown(
    isTurnMode && !isFinished ? room.turnRemainingMs : null,
    syncKey
  );
  const turnSeconds =
    turnRemainingMs !== null
      ? Math.ceil(turnRemainingMs / 1000)
      : Math.round(room.turnDurationMs / 1000);
  const turnProgressPct =
    turnRemainingMs !== null
      ? Math.max(0, Math.min(100, (turnRemainingMs / room.turnDurationMs) * 100))
      : 0;

  const isMyTurn = isTurnMode
    ? !isFinished && room.currentTurnPlayerId === room.myPlayerId
    : !isFinished && me?.solvedAtAttempt === null;

  const activeTurnPlayer = room.players.find(
    (p) => p.id === room.currentTurnPlayerId
  );

  const evaluations: GuessEvaluation[] = useMemo(() => {
    if (isTurnMode) {
      return room.sharedGuesses.map((g) => g.evaluation);
    }
    return room.myGuesses;
  }, [isTurnMode, room.sharedGuesses, room.myGuesses]);

  const guessAuthors = useMemo(() => {
    if (!isTurnMode) return undefined;
    const map: Record<number, GuessAuthorMeta> = {};
    for (const entry of room.sharedGuesses) {
      map[entry.evaluation.guess.id] = {
        playerName: entry.playerName,
        playerColor: entry.playerColor,
        turnNumber: entry.turnNumber,
      };
    }
    return map;
  }, [isTurnMode, room.sharedGuesses]);

  const guessedIds = useMemo(
    () => new Set(evaluations.map((ev) => ev.guess.id)),
    [evaluations]
  );

  const latestGuessId = evaluations[0]?.guess.id ?? null;

  const orderedTurnPlayers = useMemo(() => {
    if (!isTurnMode || room.turnOrder.length === 0) return room.players;
    return room.turnOrder
      .map((id) => room.players.find((p) => p.id === id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));
  }, [isTurnMode, room.turnOrder, room.players]);

  const myPickedPokemon =
    room.mode === 'duel' && room.myPickedPokemonId !== null
      ? POKEMON_BY_ID.get(room.myPickedPokemonId) ?? null
      : null;

  const didIWin = room.winnerIds.includes(room.myPlayerId);
  const isTie = room.winReason === 'tie' && room.winnerIds.length > 1;
  const winnerNames = room.winnerIds
    .map((id) => room.players.find((p) => p.id === id)?.name)
    .filter(Boolean)
    .join(' & ');

  const modeLabel = formatModeLabel(room.mode, room.maxPlayers);

  return (
    <div className="online-stack">
      {/* Match HUD Card */}
      <section className="online-card">
        <div className="match-topbar">
          <div className="match-topbar-left">
            <span className="hero-eyebrow">{modeLabel}</span>
            <span className="scope-pill mono">Sala {room.code}</span>
          </div>

          <div className="match-topbar-actions">
            {!isFinished && (
              <button type="button" className="icon-btn" onClick={onForfeit}>
                <Flag size={14} />
                <span>Desistir</span>
              </button>
            )}
            <button
              type="button"
              className="icon-btn danger-outline"
              onClick={onLeaveRoom}
            >
              <LogOut size={14} />
              <span>Sair</span>
            </button>
          </div>
        </div>

        {/* Turn-based HUD (Corrida 1v1 até 1v1v1v1) */}
        {isTurnMode && !isFinished && (
          <div className="turn-hud">
            <div
              className={`turn-banner ${isMyTurn ? 'my-turn' : 'waiting-turn'} ${
                turnSeconds <= 5 ? 'urgent' : ''
              }`}
            >
              <div className="turn-banner-main">
                <span
                  className="turn-dot"
                  style={{
                    backgroundColor: activeTurnPlayer?.color ?? '#dc2626',
                  }}
                />
                <span>
                  {isMyTurn
                    ? '🔥 SUA VEZ! Envie um Pokémon antes do tempo acabar!'
                    : `⏳ Vez de ${activeTurnPlayer?.name ?? 'Oponente'} pensar...`}
                </span>
              </div>
              <div className={`timer-pill ${turnSeconds <= 5 ? 'urgent' : ''}`}>
                <Clock size={15} />
                <span className="mono">{turnSeconds}s</span>
              </div>
            </div>

            <div className="timer-bar-track" aria-hidden="true">
              <div
                className={`timer-bar-fill ${turnSeconds <= 5 ? 'urgent' : ''}`}
                style={{ width: `${turnProgressPct}%` }}
              />
            </div>

            <div className="turn-roster">
              {orderedTurnPlayers.map((p, idx) => {
                const isActive = p.id === room.currentTurnPlayerId;
                return (
                  <div
                    key={p.id}
                    className={`turn-player-pill ${isActive ? 'active' : ''}`}
                    style={
                      isActive
                        ? { borderColor: p.color, boxShadow: `0 0 0 2px ${p.color}22` }
                        : undefined
                    }
                  >
                    <span
                      className="guess-author-dot"
                      style={{ backgroundColor: p.color }}
                    />
                    <span className="turn-player-order mono">#{idx + 1}</span>
                    <span className="turn-player-name">
                      {p.name}
                      {p.id === room.myPlayerId ? ' (Você)' : ''}
                    </span>
                    <span
                      className="turn-player-score mono"
                      title="Pontos na sala"
                    >
                      <Trophy size={11} />
                      <span>{p.score}</span>
                    </span>
                    <span
                      className="turn-player-count mono"
                      title="Tentativas nesta rodada"
                    >
                      {p.attemptsCount} tent.
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Duel HUD */}
        {room.mode === 'duel' && !isFinished && (
          <div className="duel-hud-grid">
            <div className="duel-hud-box">
              <div className="duel-hud-head">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Swords size={15} color="#dc2626" />
                  <strong>Seu Progresso</strong>
                </span>
                <div className="duel-hud-pills">
                  <span className="score-pill mono" title="Seus pontos na sala">
                    <Trophy size={12} />
                    <span>
                      {me?.score ?? 0} {(me?.score ?? 0) === 1 ? 'pt' : 'pts'}
                    </span>
                  </span>
                  <span className="scope-pill mono">
                    {me?.attemptsCount ?? 0} tentativas
                  </span>
                </div>
              </div>
              {myPickedPokemon && (
                <div className="duel-secret-reminder">
                  <PokemonSprite
                    src={myPickedPokemon.sprite}
                    fallbackSrc={myPickedPokemon.spriteFallback}
                    alt={myPickedPokemon.name}
                    size={32}
                  />
                  <span>
                    Você escolheu <strong>{myPickedPokemon.name}</strong> para{' '}
                    {opponent?.name ?? 'seu oponente'} descobrir.
                  </span>
                </div>
              )}
              {me?.solvedAtAttempt !== null && (
                <div className="online-alert success" style={{ marginTop: 8 }}>
                  Você descobriu em <strong>{me?.solvedAtAttempt}</strong>{' '}
                  {me?.solvedAtAttempt === 1 ? 'tentativa' : 'tentativas'}! Aguardando
                  o oponente concluir...
                </div>
              )}
            </div>

            <div className="duel-hud-box">
              <div className="duel-hud-head">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <span
                    className="guess-author-dot"
                    style={{ backgroundColor: opponent?.color ?? '#2563eb' }}
                  />
                  <strong>{opponent?.name ?? 'Oponente'}</strong>
                </span>
                <div className="duel-hud-pills">
                  <span className="score-pill mono" title="Pontos na sala">
                    <Trophy size={12} />
                    <span>
                      {opponent?.score ?? 0}{' '}
                      {(opponent?.score ?? 0) === 1 ? 'pt' : 'pts'}
                    </span>
                  </span>
                  <span className="scope-pill mono">
                    {opponent?.solvedAtAttempt !== null
                      ? `Acertou em ${opponent?.solvedAtAttempt}!`
                      : `${opponent?.attemptsCount ?? 0} tentativas`}
                  </span>
                </div>
              </div>

              {opponent && opponent.miniSquares.length > 0 ? (
                <div className="mini-squares-list" aria-label="Progresso do oponente">
                  {opponent.miniSquares.slice(0, 6).map((row, rIdx) => (
                    <div key={rIdx} className="mini-square-row">
                      {row.map((st, cIdx) => (
                        <span key={cIdx} className={`mini-sq ${st}`} />
                      ))}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="online-subtitle" style={{ marginTop: 8, fontSize: '0.82rem' }}>
                  Nenhuma tentativa do oponente ainda.
                </p>
              )}
            </div>
          </div>
        )}

        {room.lastEventText && (
          <div className="online-alert info" style={{ marginTop: 10 }}>
            {room.lastEventText}
          </div>
        )}

        {error && (
          <div className="online-alert error" role="alert" style={{ marginTop: 10 }}>
            {error}
          </div>
        )}
      </section>

      {/* Finished Banner */}
      {isFinished && (
        <section
          className={`victory-card online-result-card ${
            isTie ? 'is-tie' : didIWin ? 'is-win' : 'is-loss'
          }`}
          aria-live="polite"
        >
          <div className="online-result-header">
            <span className="victory-badge">
              {isTie ? <Swords size={13} /> : <Trophy size={13} />}
              <span>
                {isTie
                  ? 'Empate!'
                  : didIWin
                    ? 'Vitória!'
                    : 'Fim de Partida'}
              </span>
            </span>

            <h2 className="victory-title">
              {isTie
                ? `Empate entre ${winnerNames}!`
                : winnerNames
                  ? `${winnerNames} venceu a partida!`
                  : 'Partida encerrada'}
            </h2>
            {room.lastEventText && (
              <p className="victory-subtitle">{room.lastEventText}</p>
            )}
          </div>

          {room.revealedSecrets?.shared && (
            <SecretSummaryCard
              label="Pokémon secreto da rodada"
              pokemon={room.revealedSecrets.shared}
            />
          )}

          {room.revealedSecrets?.byTargetPlayerId && (
            <div className="duel-reveal-grid">
              {me && room.revealedSecrets.byTargetPlayerId[me.id] && (
                <SecretSummaryCard
                  label={`O Pokémon que você tentava descobrir (${me.attemptsCount} tent.)`}
                  pokemon={room.revealedSecrets.byTargetPlayerId[me.id]}
                />
              )}
              {opponent && room.revealedSecrets.byTargetPlayerId[opponent.id] && (
                <SecretSummaryCard
                  label={`O Pokémon que você escolheu (${opponent.attemptsCount} tent. de ${opponent.name})`}
                  pokemon={room.revealedSecrets.byTargetPlayerId[opponent.id]}
                />
              )}
            </div>
          )}

          <div className="result-scoreboard">
            {room.players.map((p) => {
              const isWinner = room.winnerIds.includes(p.id);
              return (
                <div
                  key={p.id}
                  className={`result-player-row ${isWinner ? 'winner' : ''}`}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span
                      className="guess-author-dot"
                      style={{ backgroundColor: p.color }}
                    />
                    <strong>
                      {p.name}
                      {p.id === room.myPlayerId ? ' (Você)' : ''}
                    </strong>
                    {isWinner && <Crown size={14} color="#16a34a" />}
                  </div>
                  <div className="result-player-right">
                    <span className="mono" style={{ fontSize: '0.84rem', fontWeight: 700 }}>
                      {p.solvedAtAttempt !== null
                        ? `Descobriu (${p.attemptsCount} tent.)`
                        : `${p.attemptsCount} tent.`}
                    </span>
                    <span className="score-pill mono" title="Total de pontos na sala">
                      <Trophy size={12} />
                      <span>
                        {p.score} {p.score === 1 ? 'pt' : 'pts'}
                      </span>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="victory-actions" style={{ marginTop: 16 }}>
            {isHost ? (
              <>
                <button
                  type="button"
                  className="btn-victory-primary"
                  onClick={onPlayAgain}
                >
                  <RotateCcw size={16} />
                  <span>Jogar Novamente</span>
                </button>
                <button
                  type="button"
                  className="btn-victory-secondary"
                  onClick={onReturnToLobby}
                >
                  <ArrowLeft size={16} />
                  <span>Voltar à Sala</span>
                </button>
              </>
            ) : (
              <span className="waiting-host-inline">
                Aguardando o anfitrião iniciar uma nova rodada...
              </span>
            )}
          </div>
        </section>
      )}

      {/* Search Bar for guessing */}
      {!isFinished && (
        <SearchBar
          key={`${room.code}-${room.phase}-${room.mode}`}
          poolIds={poolIds}
          guessedIds={guessedIds}
          isWon={false}
          attemptsCount={evaluations.length}
          showHintsButton={false}
          hintText={null}
          onRevealHint={() => {}}
          onSelectPokemon={(pokemon) => onGuess(pokemon.id)}
          eyebrow={modeLabel}
          title={
            isTurnMode
              ? isMyTurn
                ? `Sua vez! (${turnSeconds}s)`
                : `Aguardando ${activeTurnPlayer?.name ?? 'oponente'}...`
              : 'Qual é o Pokémon do seu oponente?'
          }
          subtitle={
            isTurnMode
              ? 'Cada palpite revela pistas para todos na mesa. Acerte antes dos adversários!'
              : 'Descubra o Pokémon secreto que o oponente escolheu no menor número de tentativas.'
          }
          disabled={!isMyTurn}
          disabledPlaceholder={
            isTurnMode
              ? `Aguarde a vez de ${activeTurnPlayer?.name ?? 'outro jogador'}...`
              : 'Você já descobriu! Aguardando o oponente...'
          }
          hideHints
        />
      )}

      {/* Guess Table */}
      <GuessTable
        evaluations={evaluations}
        latestGuessId={latestGuessId}
        showDirectionArrows={showDirectionArrows}
        guessAuthors={guessAuthors}
      />
    </div>
  );
}
