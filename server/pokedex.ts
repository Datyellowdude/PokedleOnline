import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Pokemon } from '../src/types/pokemon.ts';

function loadPokemonJson(): Pokemon[] {
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);

  const candidates = [
    path.resolve(process.cwd(), 'src/data/pokemon.json'),
    path.resolve(__dirname, '../src/data/pokemon.json'),
    path.resolve(__dirname, '../../src/data/pokemon.json'),
  ];

  for (const filePath of candidates) {
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, 'utf-8');
      return JSON.parse(raw) as Pokemon[];
    }
  }

  throw new Error(
    `Could not find src/data/pokemon.json. Searched: ${candidates.join(', ')}`
  );
}

export const ALL_POKEMON: Pokemon[] = loadPokemonJson();

export const POKEMON_BY_ID: Map<number, Pokemon> = new Map(
  ALL_POKEMON.map((p) => [p.id, p])
);

export function getPoolForGenerations(generations: number[]): Pokemon[] {
  const genSet = new Set(generations);
  const filtered = ALL_POKEMON.filter((p) => genSet.has(p.generation));
  return filtered.length > 0 ? filtered : ALL_POKEMON;
}
