import { useEffect, useState } from 'react';
import { GENERATION_META } from '../data/pokedex';
import type { OnlineMode } from '../types/online';

export const ONLINE_MODE_META: Record<
  OnlineMode,
  {
    label: string;
    shortTag: string;
    playersLabel: string;
    description: string;
  }
> = {
  race: {
    label: 'Corrida',
    shortTag: '2 a 4 jogadores · Turnos',
    playersLabel: '2 a 4 jogadores',
    description:
      'O servidor sorteia 1 Pokémon. Escolha de 2 a 4 jogadores e o tempo por turno na mesma tabela — quem acertar primeiro vence!',
  },
  duel: {
    label: 'Duelo 1v1',
    shortTag: '1v1 · Escolha Secreta',
    playersLabel: '2 jogadores',
    description:
      'Cada jogador escolhe o Pokémon secreto para o oponente descobrir. Vence quem descobrir em menos tentativas!',
  },
};

export function formatRaceMatchup(maxPlayers: number): string {
  const count = Math.max(2, Math.min(4, Math.round(maxPlayers || 2)));
  return Array.from({ length: count }, () => '1').join('v');
}

export function formatModeLabel(mode: OnlineMode, maxPlayers?: number): string {
  if (mode === 'duel') return 'Duelo 1v1';
  if (maxPlayers) return `Corrida ${formatRaceMatchup(maxPlayers)}`;
  return 'Corrida';
}

export function formatRoomGenerations(gens: number[]): string {
  const sorted = [...gens].sort((a, b) => a - b);
  if (sorted.length === 9) return 'Gen I–IX (Todos)';
  if (sorted.length === 1) {
    return GENERATION_META[sorted[0]]?.label ?? `Gen ${sorted[0]}`;
  }
  const contiguous = sorted.every(
    (g, i) => i === 0 || g === sorted[i - 1] + 1
  );
  if (contiguous) {
    return `Gen ${GENERATION_META[sorted[0]]?.roman}–${GENERATION_META[sorted[sorted.length - 1]]?.roman}`;
  }
  return `${sorted.length} gerações`;
}

/**
 * Smoothly counts down from a server-provided remaining duration without relying
 * on client/server wall-clock synchronization.
 */
export function useServerCountdown(
  remainingMs: number | null,
  syncKey: string | number | null
): number | null {
  const [tick, setTick] = useState<{
    syncKey: string | number | null;
    elapsedMs: number;
  }>({ syncKey: null, elapsedMs: 0 });

  useEffect(() => {
    if (remainingMs === null) return;

    const capturedAt = performance.now();
    const timer = window.setInterval(() => {
      setTick({
        syncKey,
        elapsedMs: performance.now() - capturedAt,
      });
    }, 100);

    return () => window.clearInterval(timer);
  }, [remainingMs, syncKey]);

  if (remainingMs === null) return null;
  const elapsed = tick.syncKey === syncKey ? tick.elapsedMs : 0;
  return Math.max(0, remainingMs - elapsed);
}
