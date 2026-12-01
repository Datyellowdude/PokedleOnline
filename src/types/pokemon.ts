export type PokemonType =
  | 'normal'
  | 'fire'
  | 'water'
  | 'electric'
  | 'grass'
  | 'ice'
  | 'fighting'
  | 'poison'
  | 'ground'
  | 'flying'
  | 'psychic'
  | 'bug'
  | 'rock'
  | 'ghost'
  | 'dragon'
  | 'dark'
  | 'steel'
  | 'fairy';

export type PokemonColor =
  | 'black'
  | 'blue'
  | 'brown'
  | 'gray'
  | 'green'
  | 'pink'
  | 'purple'
  | 'red'
  | 'white'
  | 'yellow';

export type PokemonHabitat =
  | 'cave'
  | 'forest'
  | 'grassland'
  | 'mountain'
  | 'rare'
  | 'rough-terrain'
  | 'sea'
  | 'urban'
  | 'waters-edge'
  | 'unknown';

export type EvolutionStage = 1 | 2 | 3;

export interface Pokemon {
  id: number;
  slug: string;
  name: string;
  genus: string;
  types: PokemonType[];
  generation: number;
  stage: EvolutionStage;
  hasPreEvolution: boolean;
  hasNextEvolution: boolean;
  evolvesFromId: number | null;
  evolvesToIds: number[];
  evolutionChainId: number;
  evolutionMethod: string | null;
  habitat: PokemonHabitat;
  color: PokemonColor;
  isBaby: boolean;
  isLegendary: boolean;
  isMythical: boolean;
  sprite: string;
  spriteFallback: string;
}

export type MatchStatus = 'correct' | 'partial' | 'wrong';

export type ComparisonDirection = 'equal' | 'higher' | 'lower';

export interface TypeBadgeComparison {
  type: PokemonType;
  matched: boolean;
}

export interface GuessEvaluation {
  guess: Pokemon;
  isWin: boolean;
  types: {
    status: MatchStatus;
    badges: TypeBadgeComparison[];
    missingSecondType: boolean;
  };
  generation: {
    status: MatchStatus;
    direction: ComparisonDirection;
  };
  stage: {
    status: MatchStatus;
    direction: ComparisonDirection;
  };
  evolution: {
    status: 'correct' | 'wrong';
    isFinalEvolution: boolean;
  };
  habitat: {
    status: 'correct' | 'wrong';
  };
  color: {
    status: 'correct' | 'wrong';
  };
}

export interface GameSettings {
  generations: number[];
  showDirectionArrows: boolean;
  showHintsButton: boolean;
}

export interface GameStats {
  gamesPlayed: number;
  gamesWon: number;
  currentStreak: number;
  bestStreak: number;
  totalAttemptsOnWins: number;
  bestAttemptCount: number | null;
}

export interface EvolutionChainNode {
  pokemon: Pokemon;
  children: EvolutionChainNode[];
}
