import { Check, X } from 'lucide-react';
import { TYPE_META } from '../data/pokedex';
import type { PokemonType } from '../types/pokemon';

interface TypeBadgeProps {
  type: PokemonType;
  matched?: boolean;
  showEvaluation?: boolean;
  compact?: boolean;
}

export function TypeBadge({
  type,
  matched,
  showEvaluation = false,
  compact = false,
}: TypeBadgeProps) {
  const meta = TYPE_META[type];
  const evalClass = showEvaluation
    ? matched
      ? 'eval-matched'
      : 'eval-unmatched'
    : '';

  return (
    <span
      className={`type-pill ${compact ? 'compact' : ''} ${evalClass}`}
      style={{
        backgroundColor: meta.bg,
        borderColor: meta.border,
        color: meta.text,
      }}
    >
      <span>{meta.label}</span>
      {showEvaluation && (
        <span
          className={`type-match-tag ${matched ? 'yes' : 'no'}`}
          aria-label={matched ? 'Tipo correto' : 'Tipo incorreto'}
        >
          {matched ? <Check size={10} strokeWidth={3} /> : <X size={10} strokeWidth={3} />}
        </span>
      )}
    </span>
  );
}
