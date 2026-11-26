import { useEffect, useMemo, useRef, useState } from 'react';
import { Lightbulb, Search, Send, X } from 'lucide-react';
import {
  ALL_POKEMON,
  GENERATION_META,
  normalizeSearchText,
  searchPokemon,
} from '../data/pokedex';
import type { Pokemon } from '../types/pokemon';
import { PokemonSprite } from './PokemonSprite';
import { TypeBadge } from './TypeBadge';

interface SearchBarProps {
  poolIds: Set<number>;
  guessedIds: Set<number>;
  isWon: boolean;
  attemptsCount: number;
  showHintsButton: boolean;
  hintText: string | null;
  onRevealHint: () => void;
  onSelectPokemon: (pokemon: Pokemon) => void;
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  disabled?: boolean;
  disabledPlaceholder?: string;
  submitLabel?: string;
  hideHints?: boolean;
}

export function SearchBar({
  poolIds,
  guessedIds,
  isWon,
  attemptsCount,
  showHintsButton,
  hintText,
  onRevealHint,
  onSelectPokemon,
  eyebrow = 'Desafio Pokédex',
  title = 'Quem é esse Pokémon?',
  subtitle = 'Digite o nome ou número da Pokédex para comparar tipo, geração, estágio evolutivo, última evolução, habitat e cor.',
  disabled = false,
  disabledPlaceholder,
  submitLabel = 'Enviar',
  hideHints = false,
}: SearchBarProps) {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const suggestions = useMemo(
    () => searchPokemon(query, poolIds, guessedIds, 8),
    [query, poolIds, guessedIds]
  );

  const alreadyGuessedMatch = useMemo(() => {
    if (!query.trim() || suggestions.length > 0) return null;
    const norm = normalizeSearchText(query);
    if (!norm) return null;
    return ALL_POKEMON.find(
      (p) =>
        poolIds.has(p.id) &&
        guessedIds.has(p.id) &&
        normalizeSearchText(p.name).includes(norm)
    ) ?? null;
  }, [query, suggestions.length, poolIds, guessedIds]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  useEffect(() => {
    const activeEl = listRef.current?.children[activeIndex] as
      | HTMLElement
      | undefined;
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  const handleChoose = (pokemon: Pokemon) => {
    if (isBlocked || guessedIds.has(pokemon.id)) return;
    onSelectPokemon(pokemon);
    setQuery('');
    setIsOpen(false);
    setActiveIndex(0);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (isBlocked) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setIsOpen(true);
      if (suggestions.length > 0) {
        setActiveIndex((prev) => (prev + 1) % suggestions.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setIsOpen(true);
      if (suggestions.length > 0) {
        setActiveIndex(
          (prev) => (prev - 1 + suggestions.length) % suggestions.length
        );
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (suggestions.length > 0) {
        handleChoose(suggestions[activeIndex] ?? suggestions[0]);
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  const isBlocked = isWon || disabled;
  const showDropdown = isOpen && query.trim().length > 0 && !isBlocked;
  const canSubmit = !isBlocked && suggestions.length > 0;

  return (
    <section className="hero-card" aria-label="Pesquisar Pokémon">
      <div className="hero-top">
        <span className="hero-eyebrow">{eyebrow}</span>
        <h1 className="hero-title">{title}</h1>
        <p className="hero-subtitle">{subtitle}</p>
      </div>

      <div className="search-wrapper" ref={containerRef}>
        <div className={`search-input-box ${isBlocked ? 'disabled' : ''}`}>
          <Search size={19} className="search-icon" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            className="search-input"
            placeholder={
              isWon
                ? 'Pokémon descoberto! Clique em Jogar Novamente.'
                : disabled
                  ? (disabledPlaceholder ?? 'Aguarde a sua vez...')
                  : 'Digite o nome de um Pokémon...'
            }
            value={query}
            disabled={isBlocked}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
              setIsOpen(true);
            }}
            onFocus={() => setIsOpen(true)}
            onKeyDown={handleKeyDown}
            role="combobox"
            aria-expanded={showDropdown}
            aria-autocomplete="list"
            aria-controls="pokemon-autocomplete-list"
          />
          {query && !isBlocked && (
            <button
              type="button"
              className="search-clear-btn"
              aria-label="Limpar busca"
              onClick={() => {
                setQuery('');
                setActiveIndex(0);
                inputRef.current?.focus();
              }}
            >
              <X size={16} />
            </button>
          )}
          <button
            type="button"
            className="search-submit-btn"
            disabled={!canSubmit}
            onClick={() => {
              if (suggestions.length > 0) {
                handleChoose(suggestions[activeIndex] ?? suggestions[0]);
              }
            }}
          >
            <Send size={15} />
            <span>{submitLabel}</span>
          </button>
        </div>

        {showDropdown && (
          <div
            id="pokemon-autocomplete-list"
            className="search-dropdown"
            role="listbox"
            ref={listRef}
          >
            {suggestions.length > 0 ? (
              suggestions.map((pokemon, idx) => (
                <button
                  key={pokemon.id}
                  type="button"
                  role="option"
                  aria-selected={idx === activeIndex}
                  className={`suggestion-item ${idx === activeIndex ? 'active' : ''}`}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => handleChoose(pokemon)}
                >
                  <div className="suggestion-left">
                    <PokemonSprite
                      src={pokemon.sprite}
                      fallbackSrc={pokemon.spriteFallback}
                      alt={pokemon.name}
                      size={42}
                    />
                    <div className="suggestion-name-group">
                      <span className="suggestion-name">{pokemon.name}</span>
                      <span className="suggestion-sub">
                        <span className="mono">
                          #{String(pokemon.id).padStart(4, '0')}
                        </span>
                        <span>·</span>
                        <span>{GENERATION_META[pokemon.generation]?.label}</span>
                      </span>
                    </div>
                  </div>
                  <div className="suggestion-types">
                    {pokemon.types.map((type) => (
                      <TypeBadge key={type} type={type} compact />
                    ))}
                  </div>
                </button>
              ))
            ) : alreadyGuessedMatch ? (
              <div className="dropdown-empty">
                Você já tentou <strong>{alreadyGuessedMatch.name}</strong> nesta partida.
              </div>
            ) : (
              <div className="dropdown-empty">
                Nenhum Pokémon disponível encontrado para &ldquo;{query}&rdquo;.
              </div>
            )}
          </div>
        )}
      </div>

      {!hideHints && showHintsButton && !isWon && attemptsCount >= 5 && (
        <div className="hint-row">
          {hintText ? (
            <div className="hint-revealed">
              <Lightbulb size={15} />
              <span>{hintText}</span>
            </div>
          ) : (
            <button
              type="button"
              className="hint-trigger"
              onClick={onRevealHint}
            >
              <Lightbulb size={14} />
              <span>Revelar dica da Pokédex</span>
            </button>
          )}
        </div>
      )}
    </section>
  );
}
