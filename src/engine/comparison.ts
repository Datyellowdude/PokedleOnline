import type {
  ComparisonDirection,
  GuessEvaluation,
  MatchStatus,
  Pokemon,
} from '../types/pokemon.ts';

function compareNumeric(guessVal: number, secretVal: number): {
  status: MatchStatus;
  direction: ComparisonDirection;
} {
  const diff = secretVal - guessVal;
  if (diff === 0) {
    return { status: 'correct', direction: 'equal' };
  }
  return {
    status: Math.abs(diff) === 1 ? 'partial' : 'wrong',
    direction: diff > 0 ? 'higher' : 'lower',
  };
}

/**
 * Evaluates a guessed Pokémon against the secret Pokémon across all PokéDle categories.
 */
export function evaluateGuess(guess: Pokemon, secret: Pokemon): GuessEvaluation {
  const secretTypeSet = new Set(secret.types);
  const badges = guess.types.map((type) => ({
    type,
    matched: secretTypeSet.has(type),
  }));
  const matchedCount = badges.filter((b) => b.matched).length;

  let typeStatus: MatchStatus = 'wrong';
  if (
    guess.types.length === secret.types.length &&
    matchedCount === secret.types.length
  ) {
    typeStatus = 'correct';
  } else if (matchedCount > 0) {
    typeStatus = 'partial';
  }

  const missingSecondType =
    typeStatus === 'partial' &&
    guess.types.length === 1 &&
    secret.types.length === 2;

  const guessIsFinal = !guess.hasNextEvolution;
  const secretIsFinal = !secret.hasNextEvolution;

  return {
    guess,
    isWin: guess.id === secret.id,
    types: {
      status: typeStatus,
      badges,
      missingSecondType,
    },
    generation: compareNumeric(guess.generation, secret.generation),
    stage: compareNumeric(guess.stage, secret.stage),
    evolution: {
      status: guessIsFinal === secretIsFinal ? 'correct' : 'wrong',
      isFinalEvolution: guessIsFinal,
    },
    habitat: {
      status: guess.habitat === secret.habitat ? 'correct' : 'wrong',
    },
    color: {
      status: guess.color === secret.color ? 'correct' : 'wrong',
    },
  };
}

export function pickRandomPokemon(
  pool: Pokemon[],
  excludeId?: number
): Pokemon {
  if (pool.length === 0) {
    throw new Error('Cannot pick a random Pokémon from an empty pool.');
  }
  const candidates =
    excludeId !== undefined && pool.length > 1
      ? pool.filter((p) => p.id !== excludeId)
      : pool;
  const index = Math.floor(Math.random() * candidates.length);
  return candidates[index];
}

export function buildShareSummary(
  evaluations: GuessEvaluation[],
  secret: Pokemon
): string {
  const toSquare = (status: MatchStatus) =>
    status === 'correct' ? '🟩' : status === 'partial' ? '🟨' : '🟥';

  // Evaluations are stored newest-first in UI, so reverse for chronological share grid
  const chronological = [...evaluations].reverse();
  const rows = chronological.map((ev) =>
    [
      toSquare(ev.types.status),
      toSquare(ev.generation.status),
      toSquare(ev.stage.status),
      toSquare(ev.evolution.status),
      toSquare(ev.habitat.status),
      toSquare(ev.color.status),
    ].join('')
  );

  return [
    `PokéDle — Descobri ${secret.name} (#${String(secret.id).padStart(4, '0')}) em ${evaluations.length} ${evaluations.length === 1 ? 'tentativa' : 'tentativas'}!`,
    ...rows,
  ].join('\n');
}
