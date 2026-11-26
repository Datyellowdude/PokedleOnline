import fs from 'node:fs/promises';
import path from 'node:path';

const BASE_URL = 'https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/';
const SPRITE_ARTWORK = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/';
const SPRITE_PIXEL = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/';

/**
 * RFC-4180 style CSV parser handling quoted fields and escaped quotes.
 */
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      field = '';
      if (row.length > 1 || row[0] !== '') {
        rows.push(row);
      }
      row = [];
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.length > 1 || row[0] !== '') {
      rows.push(row);
    }
  }

  const [header, ...body] = rows;
  return body.map((cols) => {
    const obj = {};
    for (let i = 0; i < header.length; i++) {
      obj[header[i]] = cols[i] ?? '';
    }
    return obj;
  });
}

async function fetchCsv(filename) {
  const res = await fetch(BASE_URL + filename);
  if (!res.ok) {
    throw new Error(`Failed to fetch ${filename}: ${res.status} ${res.statusText}`);
  }
  return parseCsv(await res.text());
}

const TRIGGER_LABELS = {
  'level-up': 'Subir de nível',
  'trade': 'Troca',
  'use-item': 'Usar item',
  'shed': 'Espaço na equipe (Shedinja)',
  'spin': 'Girar com doce',
  'tower-of-darkness': 'Torre das Trevas',
  'tower-of-waters': 'Torre das Águas',
  'three-critical-hits': '3 acertos críticos em batalha',
  'take-damage': 'Receber dano específico',
  'agile-style-move': 'Estilo Ágil',
  'strong-style-move': 'Estilo Forte',
  'recoil-damage': 'Dano de recuo',
  'use-move': 'Usar golpe específico',
  'three-defeated-bisharp': 'Derrotar 3 Bisharp líderes',
  'gimmighoul-coins': '999 Moedas de Gimmighoul',
};

function formatEvolutionMethod(evRow, triggerById, itemNamesById) {
  if (!evRow) return null;
  const trigger = triggerById.get(Number(evRow.evolution_trigger_id)) || 'special';
  if (trigger === 'level-up') {
    const parts = [];
    if (evRow.minimum_level) parts.push(`Nível ${evRow.minimum_level}`);
    if (evRow.minimum_happiness) parts.push('Amizade');
    if (evRow.minimum_affection) parts.push('Afeto');
    if (evRow.minimum_beauty) parts.push('Beleza');
    if (evRow.time_of_day === 'day') parts.push('de dia');
    if (evRow.time_of_day === 'night') parts.push('à noite');
    if (evRow.time_of_day === 'dusk') parts.push('ao entardecer');
    if (evRow.needs_overworld_rain === '1') parts.push('na chuva');
    if (evRow.turn_upside_down === '1') parts.push('console invertido');
    if (evRow.known_move_id || evRow.known_move_type_id) parts.push('com golpe específico');
    if (evRow.location_id) parts.push('em local especial');
    if (evRow.held_item_id) {
      const itemName = itemNamesById.get(Number(evRow.held_item_id));
      parts.push(itemName ? `segurando ${itemName}` : 'segurando item');
    }
    if (evRow.gender_id === '1') parts.push('(Fêmea)');
    if (evRow.gender_id === '2') parts.push('(Macho)');
    return parts.length > 0 ? parts.join(' ') : 'Subir de nível';
  }
  if (trigger === 'use-item') {
    const itemName = evRow.trigger_item_id ? itemNamesById.get(Number(evRow.trigger_item_id)) : null;
    return itemName ? `Item: ${itemName}` : 'Usar item';
  }
  if (trigger === 'trade') {
    if (evRow.held_item_id) {
      const itemName = itemNamesById.get(Number(evRow.held_item_id));
      return itemName ? `Troca (${itemName})` : 'Troca com item';
    }
    if (evRow.trade_species_id) return 'Troca específica';
    return 'Troca';
  }
  return TRIGGER_LABELS[trigger] || 'Método especial';
}

async function main() {
  console.log('Downloading PokéAPI CSV tables...');
  const [
    speciesRows,
    speciesNameRows,
    pokemonRows,
    pokemonTypeRows,
    typeRows,
    colorRows,
    habitatRows,
    evolutionRows,
    triggerRows,
    itemNameRows,
  ] = await Promise.all([
    fetchCsv('pokemon_species.csv'),
    fetchCsv('pokemon_species_names.csv'),
    fetchCsv('pokemon.csv'),
    fetchCsv('pokemon_types.csv'),
    fetchCsv('types.csv'),
    fetchCsv('pokemon_colors.csv'),
    fetchCsv('pokemon_habitats.csv'),
    fetchCsv('pokemon_evolution.csv'),
    fetchCsv('evolution_triggers.csv'),
    fetchCsv('item_names.csv'),
  ]);

  const typeById = new Map(typeRows.map((r) => [Number(r.id), r.identifier]));
  const colorById = new Map(colorRows.map((r) => [Number(r.id), r.identifier]));
  const habitatById = new Map(habitatRows.map((r) => [Number(r.id), r.identifier]));
  const triggerById = new Map(triggerRows.map((r) => [Number(r.id), r.identifier]));

  const itemNamesById = new Map();
  for (const r of itemNameRows) {
    if (Number(r.local_language_id) === 9) {
      itemNamesById.set(Number(r.item_id), r.name);
    }
  }

  const enNameBySpeciesId = new Map();
  const genusBySpeciesId = new Map();
  for (const r of speciesNameRows) {
    if (Number(r.local_language_id) === 9) {
      enNameBySpeciesId.set(Number(r.pokemon_species_id), r.name);
      if (r.genus) genusBySpeciesId.set(Number(r.pokemon_species_id), r.genus);
    }
  }

  // Default pokemon entry per species_id
  const defaultPokemonBySpecies = new Map();
  for (const r of pokemonRows) {
    if (r.is_default === '1') {
      defaultPokemonBySpecies.set(Number(r.species_id), {
        pokemonId: Number(r.id),
        height: Number(r.height),
        weight: Number(r.weight),
      });
    }
  }

  // Types by pokemon_id
  const typesByPokemonId = new Map();
  for (const r of pokemonTypeRows) {
    const pid = Number(r.pokemon_id);
    if (!typesByPokemonId.has(pid)) typesByPokemonId.set(pid, []);
    typesByPokemonId.get(pid).push({
      slot: Number(r.slot),
      type: typeById.get(Number(r.type_id)),
    });
  }

  // Evolution details by evolved_species_id (prefer is_default === '1')
  const evoRowBySpeciesId = new Map();
  for (const r of evolutionRows) {
    const sid = Number(r.evolved_species_id);
    if (!evoRowBySpeciesId.has(sid) || r.is_default === '1') {
      evoRowBySpeciesId.set(sid, r);
    }
  }

  // Build species map and parent -> children graph
  const speciesMap = new Map();
  const childrenBySpeciesId = new Map();

  for (const r of speciesRows) {
    const id = Number(r.id);
    const evolvesFromId = r.evolves_from_species_id ? Number(r.evolves_from_species_id) : null;
    speciesMap.set(id, {
      id,
      slug: r.identifier,
      generation: Number(r.generation_id),
      evolvesFromId,
      evolutionChainId: Number(r.evolution_chain_id),
      color: colorById.get(Number(r.color_id)) || 'gray',
      habitat: r.habitat_id ? habitatById.get(Number(r.habitat_id)) || 'unknown' : 'unknown',
      isBaby: r.is_baby === '1',
      isLegendary: r.is_legendary === '1',
      isMythical: r.is_mythical === '1',
    });

    if (evolvesFromId !== null) {
      if (!childrenBySpeciesId.has(evolvesFromId)) {
        childrenBySpeciesId.set(evolvesFromId, []);
      }
      childrenBySpeciesId.get(evolvesFromId).push(id);
    }
  }

  const getStage = (id) => {
    let stage = 1;
    let cur = speciesMap.get(id);
    while (cur && cur.evolvesFromId !== null) {
      stage++;
      cur = speciesMap.get(cur.evolvesFromId);
    }
    return stage;
  };

  // Group chain members sorted by stage then id
  const chainMembers = new Map();
  for (const [id, sp] of speciesMap) {
    if (!chainMembers.has(sp.evolutionChainId)) {
      chainMembers.set(sp.evolutionChainId, []);
    }
    chainMembers.get(sp.evolutionChainId).push(id);
  }

  const dataset = [];
  for (const [id, sp] of speciesMap) {
    const def = defaultPokemonBySpecies.get(id);
    if (!def) {
      throw new Error(`Missing default pokemon for species ${id} (${sp.slug})`);
    }
    const rawTypes = (typesByPokemonId.get(def.pokemonId) || [])
      .sort((a, b) => a.slot - b.slot)
      .map((t) => t.type)
      .filter(Boolean);

    if (rawTypes.length === 0) {
      throw new Error(`Missing types for species ${id} (${sp.slug})`);
    }

    const stage = getStage(id);
    const evolvesToIds = (childrenBySpeciesId.get(id) || []).slice().sort((a, b) => a - b);
    const hasPreEvolution = sp.evolvesFromId !== null;
    const hasNextEvolution = evolvesToIds.length > 0;
    const evRow = evoRowBySpeciesId.get(id);
    const evolutionMethod = hasPreEvolution ? formatEvolutionMethod(evRow, triggerById, itemNamesById) : null;

    dataset.push({
      id,
      slug: sp.slug,
      name: enNameBySpeciesId.get(id) || sp.slug,
      genus: genusBySpeciesId.get(id) || '',
      types: rawTypes,
      generation: sp.generation,
      stage,
      hasPreEvolution,
      hasNextEvolution,
      evolvesFromId: sp.evolvesFromId,
      evolvesToIds,
      evolutionChainId: sp.evolutionChainId,
      evolutionMethod,
      habitat: sp.habitat,
      color: sp.color,
      isBaby: sp.isBaby,
      isLegendary: sp.isLegendary,
      isMythical: sp.isMythical,
      sprite: `${SPRITE_ARTWORK}${def.pokemonId}.png`,
      spriteFallback: `${SPRITE_PIXEL}${def.pokemonId}.png`,
    });
  }

  dataset.sort((a, b) => a.id - b.id);

  const outDir = path.resolve('src/data');
  await fs.mkdir(outDir, { recursive: true });
  const outPath = path.join(outDir, 'pokemon.json');
  await fs.writeFile(outPath, JSON.stringify(dataset), 'utf8');

  // Integrity checks
  const stats = {
    total: dataset.length,
    stages: { 1: 0, 2: 0, 3: 0 },
    withHabitat: dataset.filter((p) => p.habitat !== 'unknown').length,
    branchingParents: dataset.filter((p) => p.evolvesToIds.length > 1).length,
    noEvo: dataset.filter((p) => !p.hasPreEvolution && !p.hasNextEvolution).length,
  };
  for (const p of dataset) {
    stats.stages[p.stage] = (stats.stages[p.stage] || 0) + 1;
  }

  console.log(`Generated ${outPath} successfully!`, stats);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
