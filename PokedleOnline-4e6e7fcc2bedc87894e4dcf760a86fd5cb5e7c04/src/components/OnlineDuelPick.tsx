import { useMemo, useState } from 'react';
import { CheckCircle2, Clock, Dices, Lock, LogOut, ShieldCheck } from 'lucide-react';
import {
  ALL_POKEMON,
  COLOR_META,
  GENERATION_META,
  HABITAT_LABELS,
  POKEMON_BY_ID,
  STAGE_LABELS,
} from '../data/pokedex';
import { pickRandomPokemon } from '../engine/comparison';
import type { OnlineRoomState } from '../types/online';
import type { Pokemon } from '../types/pokemon';
import { PokemonSprite } from './PokemonSprite';
import { SearchBar } from './SearchBar';
import { TypeBadge } from './TypeBadge';
import { useServerCountdown } from './onlineMeta';

interface OnlineDuelPickProps {
  room: OnlineRoomState;
  error: string | null;
  onPickPokemon: (pokemonId: number) => void;
  onForfeit: () => void;
  onLeaveRoom: () => void;
}

export function OnlineDuelPick({
  room,
  error,
  onPickPokemon,
  onForfeit,
  onLeaveRoom,
}: OnlineDuelPickProps) {
  const [selectedDraft, setSelectedDraft] = useState<Pokemon | null>(null);

  const activePool = useMemo(() => {
    const genSet = new Set(room.generations);
    const filtered = ALL_POKEMON.filter((p) => genSet.has(p.generation));
    return filtered.length > 0 ? filtered : ALL_POKEMON;
  }, [room.generations]);

  const poolIds = useMemo(
    () => new Set(activePool.map((p) => p.id)),
    [activePool]
  );

  const remainingMs = useServerCountdown(
    room.pickRemainingMs,
    `${room.code}-${room.phase}-${room.serverNowMs}`
  );
  const secondsLeft =
    remainingMs !== null ? Math.ceil(remainingMs / 1000) : 60;

  const me = room.players.find((p) => p.id === room.myPlayerId);
  const opponent = room.players.find((p) => p.id !== room.myPlayerId);
  const lockedPokemon =
    room.myPickedPokemonId !== null
      ? POKEMON_BY_ID.get(room.myPickedPokemonId) ?? null
      : null;

  const handleRandomPick = () => {
    const randomP = pickRandomPokemon(activePool, selectedDraft?.id);
    setSelectedDraft(randomP);
  };

  return (
    <div className="online-stack">
      <section className="online-card">
        <div className="match-topbar">
          <div className="match-topbar-left">
            <span className="hero-eyebrow">Duelo 1v1 · Fase de Escolha</span>
            <span className={`timer-pill ${secondsLeft <= 10 ? 'urgent' : ''}`}>
              <Clock size={14} />
              <span className="mono">{secondsLeft}s</span>
            </span>
          </div>
          <div className="match-topbar-actions">
            <button type="button" className="icon-btn" onClick={onForfeit}>
              Desistir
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

        <div className="duel-status-grid">
          <div className={`duel-status-card ${me?.hasPicked ? 'ready' : ''}`}>
            <span
              className="player-color-badge"
              style={{ backgroundColor: me?.color ?? '#dc2626' }}
            >
              Você
            </span>
            <div>
              <div className="duel-status-name">{me?.name}</div>
              <div className="duel-status-sub">
                {me?.hasPicked ? 'Escolha confirmada!' : 'Escolhendo Pokémon...'}
              </div>
            </div>
            {me?.hasPicked && <CheckCircle2 size={18} color="#16a34a" />}
          </div>

          <div className={`duel-status-card ${opponent?.hasPicked ? 'ready' : ''}`}>
            <span
              className="player-color-badge"
              style={{ backgroundColor: opponent?.color ?? '#2563eb' }}
            >
              Oponente
            </span>
            <div>
              <div className="duel-status-name">{opponent?.name ?? 'Oponente'}</div>
              <div className="duel-status-sub">
                {opponent?.hasPicked
                  ? 'Já escolheu o seu desafio!'
                  : 'Escolhendo Pokémon...'}
              </div>
            </div>
            {opponent?.hasPicked && <CheckCircle2 size={18} color="#16a34a" />}
          </div>
        </div>

        {error && (
          <div className="online-alert error" role="alert">
            {error}
          </div>
        )}
      </section>

      {lockedPokemon ? (
        <section className="online-card duel-locked-card">
          <div className="duel-locked-badge">
            <Lock size={14} />
            <span>Pokémon Secreto Confirmado</span>
          </div>
          <div className="duel-preview-row">
            <PokemonSprite
              src={lockedPokemon.sprite}
              fallbackSrc={lockedPokemon.spriteFallback}
              alt={lockedPokemon.name}
              size={96}
            />
            <div>
              <h2 className="duel-preview-name">
                {lockedPokemon.name}{' '}
                <span className="mono" style={{ fontSize: '0.9rem', color: '#64748b' }}>
                  #{String(lockedPokemon.id).padStart(4, '0')}
                </span>
              </h2>
              <p className="online-subtitle">
                Seu oponente terá que adivinhar este Pokémon. Aguardando{' '}
                <strong>{opponent?.name ?? 'oponente'}</strong> confirmar a escolha...
              </p>
              <div className="victory-meta" style={{ marginTop: 10, marginBottom: 0 }}>
                {lockedPokemon.types.map((t) => (
                  <TypeBadge key={t} type={t} compact />
                ))}
                <span className="scope-pill">
                  {GENERATION_META[lockedPokemon.generation]?.label}
                </span>
                <span className="scope-pill">
                  {STAGE_LABELS[lockedPokemon.stage]}
                </span>
              </div>
            </div>
          </div>
        </section>
      ) : (
        <>
          <SearchBar
            poolIds={poolIds}
            guessedIds={new Set()}
            isWon={false}
            attemptsCount={0}
            showHintsButton={false}
            hintText={null}
            onRevealHint={() => {}}
            onSelectPokemon={(p) => setSelectedDraft(p)}
            eyebrow="Escolha Secreta"
            title={`Escolha o Pokémon para ${opponent?.name ?? 'seu oponente'} adivinhar`}
            subtitle="Pesquise abaixo e confirme sua escolha. Seu oponente não verá qual Pokémon você escolheu."
            submitLabel="Selecionar"
            hideHints
          />

          <section className="online-card">
            <div className="duel-draft-bar">
              {selectedDraft ? (
                <div className="duel-preview-row">
                  <PokemonSprite
                    src={selectedDraft.sprite}
                    fallbackSrc={selectedDraft.spriteFallback}
                    alt={selectedDraft.name}
                    size={76}
                  />
                  <div>
                    <div className="duel-preview-name">
                      {selectedDraft.name}{' '}
                      <span
                        className="mono"
                        style={{ fontSize: '0.85rem', color: '#64748b' }}
                      >
                        #{String(selectedDraft.id).padStart(4, '0')}
                      </span>
                    </div>
                    <div className="victory-meta" style={{ marginTop: 6, marginBottom: 0 }}>
                      {selectedDraft.types.map((t) => (
                        <TypeBadge key={t} type={t} compact />
                      ))}
                      <span className="scope-pill">
                        {GENERATION_META[selectedDraft.generation]?.label}
                      </span>
                      <span className="scope-pill">
                        {HABITAT_LABELS[selectedDraft.habitat]}
                      </span>
                      <span className="scope-pill">
                        {COLOR_META[selectedDraft.color].label}
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="online-subtitle">
                  Nenhum Pokémon selecionado ainda. Busque acima ou sorteie um
                  aleatoriamente.
                </div>
              )}

              <div className="duel-draft-actions">
                <button
                  type="button"
                  className="icon-btn"
                  onClick={handleRandomPick}
                >
                  <Dices size={16} />
                  <span>Aleatório</span>
                </button>
                <button
                  type="button"
                  className="btn-online-primary"
                  disabled={!selectedDraft}
                  onClick={() => {
                    if (selectedDraft) onPickPokemon(selectedDraft.id);
                  }}
                >
                  <ShieldCheck size={16} />
                  <span>Confirmar Escolha</span>
                </button>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
