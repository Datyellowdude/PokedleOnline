import { useState } from 'react';
import { ArrowRight, Check, RotateCcw, Share2, Trophy } from 'lucide-react';
import {
  COLOR_META,
  GENERATION_META,
  HABITAT_LABELS,
  STAGE_LABELS,
  getEvolutionTree,
} from '../data/pokedex';
import { buildShareSummary } from '../engine/comparison';
import type { EvolutionChainNode, GuessEvaluation, Pokemon } from '../types/pokemon';
import { PokemonSprite } from './PokemonSprite';
import { TypeBadge } from './TypeBadge';

interface VictoryBannerProps {
  secret: Pokemon;
  evaluations: GuessEvaluation[];
  onPlayAgain: () => void;
}

function EvolutionTreeView({
  node,
  targetId,
}: {
  node: EvolutionChainNode;
  targetId: number;
}) {
  const isTarget = node.pokemon.id === targetId;

  return (
    <div className="evo-chain-flow">
      <div className={`evo-node-card ${isTarget ? 'is-target' : ''}`}>
        <PokemonSprite
          src={node.pokemon.sprite}
          fallbackSrc={node.pokemon.spriteFallback}
          alt={node.pokemon.name}
          size={36}
        />
        <div>
          <div className="evo-node-name">{node.pokemon.name}</div>
          {node.pokemon.evolutionMethod && (
            <div className="evo-node-method">{node.pokemon.evolutionMethod}</div>
          )}
        </div>
      </div>

      {node.children.length === 1 && (
        <>
          <ArrowRight size={16} color="#16a34a" aria-hidden="true" />
          <EvolutionTreeView node={node.children[0]} targetId={targetId} />
        </>
      )}

      {node.children.length > 1 && (
        <div className="evo-branch-col">
          {node.children.map((child) => (
            <div key={child.pokemon.id} className="evo-branch-row">
              <ArrowRight size={15} color="#16a34a" aria-hidden="true" />
              <EvolutionTreeView node={child} targetId={targetId} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function VictoryBanner({
  secret,
  evaluations,
  onPlayAgain,
}: VictoryBannerProps) {
  const [copied, setCopied] = useState(false);
  const attempts = evaluations.length;
  const evoTree = getEvolutionTree(secret);
  const genMeta = GENERATION_META[secret.generation];

  const handleShare = async () => {
    const summary = buildShareSummary(evaluations, secret);
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section className="victory-card" aria-live="polite">
      <div className="victory-grid">
        <div className="victory-sprite-stage">
          <PokemonSprite
            src={secret.sprite}
            fallbackSrc={secret.spriteFallback}
            alt={secret.name}
            size={122}
          />
        </div>

        <div className="victory-body">
          <span className="victory-badge">
            <Trophy size={13} />
            Vitória!
          </span>
          <h2 className="victory-title">
            Você descobriu {secret.name}{' '}
            <span className="mono" style={{ fontSize: '1rem', color: '#475569' }}>
              #{String(secret.id).padStart(4, '0')}
            </span>
          </h2>
          <p className="victory-subtitle">
            Você acertou o Pokémon secreto em{' '}
            <strong>
              {attempts} {attempts === 1 ? 'tentativa' : 'tentativas'}
            </strong>
            ! {secret.genus ? `(${secret.genus})` : ''}
          </p>

          <div className="victory-meta">
            {secret.types.map((t) => (
              <TypeBadge key={t} type={t} />
            ))}
            <span className="scope-pill">
              {genMeta?.label} ({genMeta?.region})
            </span>
            <span className="scope-pill">{STAGE_LABELS[secret.stage]}</span>
            <span className="scope-pill">Habitat: {HABITAT_LABELS[secret.habitat]}</span>
            <span className="scope-pill">Cor: {COLOR_META[secret.color].label}</span>
          </div>

          <div className="victory-actions">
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
              onClick={handleShare}
            >
              {copied ? <Check size={16} color="#16a34a" /> : <Share2 size={16} />}
              <span>{copied ? 'Resultado copiado!' : 'Compartilhar'}</span>
            </button>
          </div>
        </div>
      </div>

      <div className="evo-strip">
        <div className="evo-strip-title">Linha evolutiva</div>
        <EvolutionTreeView node={evoTree} targetId={secret.id} />
      </div>
    </section>
  );
}
