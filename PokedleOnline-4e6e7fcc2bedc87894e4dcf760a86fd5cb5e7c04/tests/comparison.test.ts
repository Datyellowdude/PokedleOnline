import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALL_POKEMON,
  POKEMON_BY_ID,
  getEvolutionTree,
  searchPokemon,
} from '../src/data/pokedex.ts';
import { evaluateGuess, pickRandomPokemon } from '../src/engine/comparison.ts';
import type { Pokemon } from '../src/types/pokemon.ts';

function mustGet(id: number): Pokemon {
  const p = POKEMON_BY_ID.get(id);
  if (!p) throw new Error(`Expected Pokémon #${id} to exist`);
  return p;
}

test('Pokédex dataset integrity across all 1025 species', () => {
  assert.equal(ALL_POKEMON.length, 1025);
  for (const p of ALL_POKEMON) {
    assert.ok(p.types.length >= 1 && p.types.length <= 2, `${p.name} types`);
    assert.ok(p.generation >= 1 && p.generation <= 9, `${p.name} gen`);
    assert.ok(p.stage === 1 || p.stage === 2 || p.stage === 3, `${p.name} stage`);
    assert.ok(p.color.length > 0, `${p.name} color`);
    assert.ok(p.habitat.length > 0, `${p.name} habitat`);
    assert.equal(p.hasPreEvolution, p.evolvesFromId !== null);
    assert.equal(p.hasNextEvolution, p.evolvesToIds.length > 0);
  }
});

test('Evolution chains and stages for iconic and branching Pokémon', () => {
  const bulbasaur = mustGet(1);
  const ivysaur = mustGet(2);
  const venusaur = mustGet(3);
  assert.equal(bulbasaur.stage, 1);
  assert.equal(ivysaur.stage, 2);
  assert.equal(venusaur.stage, 3);

  const pichu = mustGet(172);
  const pikachu = mustGet(25);
  const raichu = mustGet(26);
  assert.equal(pichu.stage, 1);
  assert.equal(pichu.hasPreEvolution, false);
  assert.equal(pichu.hasNextEvolution, true);
  assert.equal(pikachu.stage, 2);
  assert.equal(pikachu.hasPreEvolution, true);
  assert.equal(pikachu.hasNextEvolution, true);
  assert.equal(raichu.stage, 3);
  assert.equal(raichu.hasPreEvolution, true);
  assert.equal(raichu.hasNextEvolution, false);

  const eevee = mustGet(133);
  const eeveeTree = getEvolutionTree(mustGet(700)); // Sylveon -> tree rooted at Eevee
  assert.equal(eeveeTree.pokemon.id, eevee.id);
  assert.equal(eeveeTree.children.length, 8);
});

test('evaluateGuess: exact win returns all green', () => {
  const charizard = mustGet(6);
  const res = evaluateGuess(charizard, charizard);
  assert.equal(res.isWin, true);
  assert.equal(res.types.status, 'correct');
  assert.deepEqual(res.types.badges, [
    { type: 'fire', matched: true },
    { type: 'flying', matched: true },
  ]);
  assert.equal(res.generation.status, 'correct');
  assert.equal(res.generation.direction, 'equal');
  assert.equal(res.stage.status, 'correct');
  assert.equal(res.evolution.status, 'correct');
  assert.equal(res.habitat.status, 'correct');
  assert.equal(res.color.status, 'correct');
});

test('evaluateGuess: partial type match highlights only matching type', () => {
  const charizard = mustGet(6); // fire, flying | gen 1 | stage 3 | mountain | red
  const talonflame = mustGet(663); // fire, flying | gen 6 | stage 3 | unknown | red
  const resExactTypes = evaluateGuess(talonflame, charizard);
  assert.equal(resExactTypes.isWin, false);
  assert.equal(resExactTypes.types.status, 'correct');

  const charmander = mustGet(4); // fire only | gen 1 | stage 1 | mountain | red
  const resOneOfTwo = evaluateGuess(charmander, charizard);
  assert.equal(resOneOfTwo.types.status, 'partial');
  assert.equal(resOneOfTwo.types.missingSecondType, true);
  assert.deepEqual(resOneOfTwo.types.badges, [{ type: 'fire', matched: true }]);

  const bulbasaur = mustGet(1); // grass, poison
  const venusaur = mustGet(3); // grass, poison
  const butterfree = mustGet(12); // bug, flying
  const resPartialFly = evaluateGuess(butterfree, charizard);
  assert.equal(resPartialFly.types.status, 'partial');
  assert.deepEqual(resPartialFly.types.badges, [
    { type: 'bug', matched: false },
    { type: 'flying', matched: true },
  ]);

  const resWrongTypes = evaluateGuess(bulbasaur, charizard);
  assert.equal(resWrongTypes.types.status, 'wrong');
  assert.equal(resWrongTypes.stage.status, 'wrong'); // 1 vs 3 -> diff 2 -> wrong
  assert.equal(resWrongTypes.stage.direction, 'higher');
  assert.equal(evaluateGuess(venusaur, charizard).stage.status, 'correct');
});

test('evaluateGuess: generation and stage proximity & direction', () => {
  const pikachu = mustGet(25); // gen 1, stage 2
  const pichu = mustGet(172); // gen 2, stage 1
  const lucario = mustGet(448); // gen 4, stage 2

  const g1 = evaluateGuess(pikachu, pichu);
  assert.equal(g1.generation.status, 'partial'); // 1 vs 2
  assert.equal(g1.generation.direction, 'higher');
  assert.equal(g1.stage.status, 'partial'); // 2 vs 1
  assert.equal(g1.stage.direction, 'lower');

  const g2 = evaluateGuess(pikachu, lucario);
  assert.equal(g2.generation.status, 'wrong'); // 1 vs 4
  assert.equal(g2.generation.direction, 'higher');
  assert.equal(g2.stage.status, 'correct'); // 2 vs 2
});

test('evaluateGuess: final evolution (última evolução Sim/Não)', () => {
  const pichu = mustGet(172); // not final
  const pikachu = mustGet(25); // not final
  const raichu = mustGet(26); // final
  const tauros = mustGet(128); // final (single stage)

  const pichuVsPikachu = evaluateGuess(pichu, pikachu);
  assert.equal(pichuVsPikachu.evolution.isFinalEvolution, false);
  assert.equal(pichuVsPikachu.evolution.status, 'correct');

  const pikachuVsRaichu = evaluateGuess(pikachu, raichu);
  assert.equal(pikachuVsRaichu.evolution.isFinalEvolution, false);
  assert.equal(pikachuVsRaichu.evolution.status, 'wrong');

  const raichuVsTauros = evaluateGuess(raichu, tauros);
  assert.equal(raichuVsTauros.evolution.isFinalEvolution, true);
  assert.equal(raichuVsTauros.evolution.status, 'correct');
});

test('searchPokemon filters excluded IDs and matches prefixes/numbers', () => {
  const pool = new Set(ALL_POKEMON.map((p) => p.id));
  const excluded = new Set([25]);
  const results = searchPokemon('pika', pool, excluded);
  assert.equal(results.some((p) => p.id === 25), false);
  assert.equal(results.some((p) => p.slug.includes('pika')), false);
  assert.equal(searchPokemon('pika', pool, new Set())[0].id, 25);
  assert.equal(searchPokemon('#25', pool, new Set())[0].id, 25);
  assert.equal(searchPokemon('flabebe', pool, new Set())[0].id, 669);
});

test('pickRandomPokemon excludes previous target when pool > 1', () => {
  const miniPool = [mustGet(1), mustGet(4)];
  for (let i = 0; i < 10; i++) {
    assert.equal(pickRandomPokemon(miniPool, 1).id, 4);
  }
});
