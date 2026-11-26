import rawPokemon from './pokemon.json' with { type: 'json' };
import type {
  EvolutionChainNode,
  EvolutionStage,
  Pokemon,
  PokemonColor,
  PokemonHabitat,
  PokemonType,
} from '../types/pokemon';

export const ALL_POKEMON: Pokemon[] = rawPokemon as Pokemon[];

export const POKEMON_BY_ID: Map<number, Pokemon> = new Map(
  ALL_POKEMON.map((p) => [p.id, p])
);

export const TYPE_META: Record<
  PokemonType,
  { label: string; bg: string; border: string; text: string }
> = {
  normal: { label: 'Normal', bg: '#9099A1', border: '#6E7780', text: '#FFFFFF' },
  fire: { label: 'Fogo', bg: '#FF9C54', border: '#D9722A', text: '#FFFFFF' },
  water: { label: 'Água', bg: '#4D90D5', border: '#2E6FB3', text: '#FFFFFF' },
  electric: { label: 'Elétrico', bg: '#F3D23B', border: '#C9A818', text: '#24292E' },
  grass: { label: 'Planta', bg: '#63BB5B', border: '#43963C', text: '#FFFFFF' },
  ice: { label: 'Gelo', bg: '#74CEC0', border: '#4BA698', text: '#1C2E2B' },
  fighting: { label: 'Lutador', bg: '#CE4069', border: '#A32549', text: '#FFFFFF' },
  poison: { label: 'Venenoso', bg: '#AB6AC8', border: '#8446A1', text: '#FFFFFF' },
  ground: { label: 'Terra', bg: '#D97746', border: '#B25729', text: '#FFFFFF' },
  flying: { label: 'Voador', bg: '#8FA8DD', border: '#647EB8', text: '#FFFFFF' },
  psychic: { label: 'Psíquico', bg: '#F97176', border: '#D1484E', text: '#FFFFFF' },
  bug: { label: 'Inseto', bg: '#90C12C', border: '#6D9915', text: '#FFFFFF' },
  rock: { label: 'Pedra', bg: '#C7B78B', border: '#9E8D61', text: '#2B261C' },
  ghost: { label: 'Fantasma', bg: '#5269AC', border: '#384B87', text: '#FFFFFF' },
  dragon: { label: 'Dragão', bg: '#0A6DC4', border: '#064E8E', text: '#FFFFFF' },
  dark: { label: 'Sombrio', bg: '#5A5366', border: '#3C3647', text: '#FFFFFF' },
  steel: { label: 'Aço', bg: '#5A8EA1', border: '#3D6C7D', text: '#FFFFFF' },
  fairy: { label: 'Fada', bg: '#EC8FE6', border: '#C261BC', text: '#2D142C' },
};

export const COLOR_META: Record<
  PokemonColor,
  { label: string; hex: string; ring: string }
> = {
  black: { label: 'Preto', hex: '#272932', ring: '#111318' },
  blue: { label: 'Azul', hex: '#3B82F6', ring: '#1D4ED8' },
  brown: { label: 'Marrom', hex: '#9A633A', ring: '#714422' },
  gray: { label: 'Cinza', hex: '#8B95A5', ring: '#5E6877' },
  green: { label: 'Verde', hex: '#22C55E', ring: '#15803D' },
  pink: { label: 'Rosa', hex: '#F472B6', ring: '#DB2777' },
  purple: { label: 'Roxo', hex: '#9333EA', ring: '#6B21A8' },
  red: { label: 'Vermelho', hex: '#EF4444', ring: '#B91C1C' },
  white: { label: 'Branco', hex: '#F8FAFC', ring: '#CBD5E1' },
  yellow: { label: 'Amarelo', hex: '#FACC15', ring: '#CA8A04' },
};

export const HABITAT_LABELS: Record<PokemonHabitat, string> = {
  cave: 'Caverna',
  forest: 'Floresta',
  grassland: 'Campo',
  mountain: 'Montanha',
  rare: 'Raro',
  'rough-terrain': 'Terreno Áspero',
  sea: 'Mar',
  urban: 'Urbano',
  'waters-edge': "Beira d'Água",
  unknown: 'Desconhecido',
};

export const GENERATION_META: Record<
  number,
  { roman: string; region: string; label: string }
> = {
  1: { roman: 'I', region: 'Kanto', label: 'Gen I' },
  2: { roman: 'II', region: 'Johto', label: 'Gen II' },
  3: { roman: 'III', region: 'Hoenn', label: 'Gen III' },
  4: { roman: 'IV', region: 'Sinnoh', label: 'Gen IV' },
  5: { roman: 'V', region: 'Unova', label: 'Gen V' },
  6: { roman: 'VI', region: 'Kalos', label: 'Gen VI' },
  7: { roman: 'VII', region: 'Alola', label: 'Gen VII' },
  8: { roman: 'VIII', region: 'Galar', label: 'Gen VIII' },
  9: { roman: 'IX', region: 'Paldea', label: 'Gen IX' },
};

export const STAGE_LABELS: Record<EvolutionStage, string> = {
  1: '1º Estágio',
  2: '2º Estágio',
  3: '3º Estágio',
};

export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/♀/g, ' femea f')
    .replace(/♂/g, ' macho m')
    .replace(/[^a-z0-9]/g, '');
}

const SEARCH_INDEX = ALL_POKEMON.map((pokemon) => ({
  pokemon,
  normalizedName: normalizeSearchText(pokemon.name),
  normalizedSlug: normalizeSearchText(pokemon.slug),
  idString: String(pokemon.id),
}));

export function searchPokemon(
  query: string,
  poolIds: Set<number>,
  excludedIds: Set<number>,
  limit = 8
): Pokemon[] {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const norm = normalizeSearchText(trimmed);
  const numericQuery = trimmed.replace(/^#/, '');
  const isNumeric = /^\d+$/.test(numericQuery);

  const prefixMatches: Pokemon[] = [];
  const substringMatches: Pokemon[] = [];

  for (const entry of SEARCH_INDEX) {
    const { pokemon, normalizedName, normalizedSlug, idString } = entry;
    if (!poolIds.has(pokemon.id) || excludedIds.has(pokemon.id)) continue;

    if (isNumeric && idString === numericQuery) {
      prefixMatches.unshift(pokemon);
      continue;
    }

    if (
      (norm && (normalizedName.startsWith(norm) || normalizedSlug.startsWith(norm))) ||
      (isNumeric && idString.startsWith(numericQuery))
    ) {
      prefixMatches.push(pokemon);
    } else if (
      norm &&
      (normalizedName.includes(norm) || normalizedSlug.includes(norm))
    ) {
      substringMatches.push(pokemon);
    }
  }

  return [...prefixMatches, ...substringMatches].slice(0, limit);
}

/**
 * Builds the root-to-leaf evolution tree containing the given Pokémon.
 */
export function getEvolutionTree(pokemon: Pokemon): EvolutionChainNode {
  let root = pokemon;
  while (root.evolvesFromId !== null) {
    const parent = POKEMON_BY_ID.get(root.evolvesFromId);
    if (!parent) break;
    root = parent;
  }

  const buildNode = (nodePokemon: Pokemon): EvolutionChainNode => ({
    pokemon: nodePokemon,
    children: nodePokemon.evolvesToIds
      .map((cid) => POKEMON_BY_ID.get(cid))
      .filter((child): child is Pokemon => Boolean(child))
      .map(buildNode),
  });

  return buildNode(root);
}
