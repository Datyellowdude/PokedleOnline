import { useCallback, useEffect, useMemo, useState } from 'react';
import { GuessTable } from './components/GuessTable';
import { Header, type AppMode } from './components/Header';
import { HelpModal } from './components/HelpModal';
import { OnlineArena } from './components/OnlineArena';
import { SearchBar } from './components/SearchBar';
import { SettingsModal } from './components/SettingsModal';
import { VictoryBanner } from './components/VictoryBanner';
import { ALL_POKEMON, GENERATION_META } from './data/pokedex';
import { evaluateGuess, pickRandomPokemon } from './engine/comparison';
import type {
  GameSettings,
  GameStats,
  GuessEvaluation,
  Pokemon,
} from './types/pokemon';

const SETTINGS_STORAGE_KEY = 'pokedle:settings:v1';
const STATS_STORAGE_KEY = 'pokedle:stats:v1';

const DEFAULT_SETTINGS: GameSettings = {
  generations: [1, 2, 3, 4, 5, 6, 7, 8, 9],
  showDirectionArrows: true,
  showHintsButton: true,
};

const DEFAULT_STATS: GameStats = {
  gamesPlayed: 0,
  gamesWon: 0,
  currentStreak: 0,
  bestStreak: 0,
  totalAttemptsOnWins: 0,
  bestAttemptCount: null,
};

function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    const validGens = Array.isArray(parsed.generations)
      ? parsed.generations.filter((g) => Number.isInteger(g) && g >= 1 && g <= 9)
      : [];
    return {
      generations: validGens.length > 0 ? validGens : DEFAULT_SETTINGS.generations,
      showDirectionArrows:
        typeof parsed.showDirectionArrows === 'boolean'
          ? parsed.showDirectionArrows
          : DEFAULT_SETTINGS.showDirectionArrows,
      showHintsButton:
        typeof parsed.showHintsButton === 'boolean'
          ? parsed.showHintsButton
          : DEFAULT_SETTINGS.showHintsButton,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadStats(): GameStats {
  try {
    const raw = localStorage.getItem(STATS_STORAGE_KEY);
    if (!raw) return DEFAULT_STATS;
    const parsed = JSON.parse(raw) as Partial<GameStats>;
    return {
      gamesPlayed: Number(parsed.gamesPlayed) || 0,
      gamesWon: Number(parsed.gamesWon) || 0,
      currentStreak: Number(parsed.currentStreak) || 0,
      bestStreak: Number(parsed.bestStreak) || 0,
      totalAttemptsOnWins: Number(parsed.totalAttemptsOnWins) || 0,
      bestAttemptCount:
        typeof parsed.bestAttemptCount === 'number' ? parsed.bestAttemptCount : null,
    };
  } catch {
    return DEFAULT_STATS;
  }
}

function formatGenerationsLabel(gens: number[]): string {
  const sorted = [...gens].sort((a, b) => a - b);
  if (sorted.length === 9) return 'Gen I–IX';
  if (sorted.length === 1) return GENERATION_META[sorted[0]]?.label ?? `Gen ${sorted[0]}`;
  const isContiguous = sorted.every(
    (g, i) => i === 0 || g === sorted[i - 1] + 1
  );
  if (isContiguous) {
    return `Gen ${GENERATION_META[sorted[0]]?.roman}–${GENERATION_META[sorted[sorted.length - 1]]?.roman}`;
  }
  return `${sorted.length} gerações`;
}

function getInviteRoomFromUrl(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('room')?.trim().toUpperCase();
    return code && /^[A-Z0-9]{4,8}$/.test(code) ? code : null;
  } catch {
    return null;
  }
}

export function App() {
  const [initialInviteCode] = useState<string | null>(getInviteRoomFromUrl);
  const [appMode, setAppMode] = useState<AppMode>(() =>
    initialInviteCode ? 'online' : 'solo'
  );
  const [onlineConnected, setOnlineConnected] = useState(false);
  const [onlineRoomCode, setOnlineRoomCode] = useState<string | null>(null);

  const [settings, setSettings] = useState<GameSettings>(loadSettings);
  const [stats, setStats] = useState<GameStats>(loadStats);

  const activePool = useMemo(() => {
    const genSet = new Set(settings.generations);
    const filtered = ALL_POKEMON.filter((p) => genSet.has(p.generation));
    return filtered.length > 0 ? filtered : ALL_POKEMON;
  }, [settings.generations]);

  const poolIds = useMemo(
    () => new Set(activePool.map((p) => p.id)),
    [activePool]
  );

  const [secret, setSecret] = useState<Pokemon>(() =>
    pickRandomPokemon(activePool)
  );
  const [gameId, setGameId] = useState(1);
  const [evaluations, setEvaluations] = useState<GuessEvaluation[]>([]);
  const [latestGuessId, setLatestGuessId] = useState<number | null>(null);
  const [hintRevealed, setHintRevealed] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const isWon = evaluations.some((ev) => ev.isWin);

  const guessedIds = useMemo(
    () => new Set(evaluations.map((ev) => ev.guess.id)),
    [evaluations]
  );

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(stats));
    } catch {
      // Ignore storage quota errors
    }
  }, [stats]);

  const startNewGame = useCallback(
    (pool: Pokemon[] = activePool, prevSecretId?: number) => {
      if (!isWon && evaluations.length > 0) {
        setStats((prev) => ({
          ...prev,
          gamesPlayed: prev.gamesPlayed + 1,
          currentStreak: 0,
        }));
      }
      setSecret(pickRandomPokemon(pool, prevSecretId ?? secret.id));
      setGameId((id) => id + 1);
      setEvaluations([]);
      setLatestGuessId(null);
      setHintRevealed(false);
    },
    [activePool, evaluations.length, isWon, secret.id]
  );

  const handleSelectPokemon = (guess: Pokemon) => {
    if (isWon || guessedIds.has(guess.id)) return;

    const evaluation = evaluateGuess(guess, secret);
    const nextEvaluations = [evaluation, ...evaluations];
    setEvaluations(nextEvaluations);
    setLatestGuessId(guess.id);

    if (evaluation.isWin) {
      const attemptCount = nextEvaluations.length;
      setStats((prev) => {
        const nextStreak = prev.currentStreak + 1;
        return {
          gamesPlayed: prev.gamesPlayed + 1,
          gamesWon: prev.gamesWon + 1,
          currentStreak: nextStreak,
          bestStreak: Math.max(prev.bestStreak, nextStreak),
          totalAttemptsOnWins: prev.totalAttemptsOnWins + attemptCount,
          bestAttemptCount:
            prev.bestAttemptCount === null
              ? attemptCount
              : Math.min(prev.bestAttemptCount, attemptCount),
        };
      });
    }
  };

  const handleUpdateSettings = (
    nextSettings: GameSettings,
    generationsChanged: boolean
  ) => {
    setSettings(nextSettings);
    if (generationsChanged) {
      const genSet = new Set(nextSettings.generations);
      const nextPool = ALL_POKEMON.filter((p) => genSet.has(p.generation));
      startNewGame(nextPool.length > 0 ? nextPool : ALL_POKEMON, secret.id);
    }
  };

  const hintText = hintRevealed
    ? `Dica: Categoria "${secret.genus || 'Pokémon'}" · Começa com a letra "${secret.name[0]}"`
    : null;

  return (
    <div className="app-shell">
      <Header
        appMode={appMode}
        onChangeAppMode={setAppMode}
        attempts={evaluations.length}
        streak={stats.currentStreak}
        poolCount={activePool.length}
        generationsLabel={formatGenerationsLabel(settings.generations)}
        onlineConnected={onlineConnected}
        onlineRoomCode={onlineRoomCode}
        onNewGame={() => startNewGame()}
        onOpenHelp={() => setIsHelpOpen(true)}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />

      <main className="main-container">
        {appMode === 'solo' ? (
          <>
            <SearchBar
              key={gameId}
              poolIds={poolIds}
              guessedIds={guessedIds}
              isWon={isWon}
              attemptsCount={evaluations.length}
              showHintsButton={settings.showHintsButton}
              hintText={hintText}
              onRevealHint={() => setHintRevealed(true)}
              onSelectPokemon={handleSelectPokemon}
            />

            {isWon && (
              <VictoryBanner
                secret={secret}
                evaluations={evaluations}
                onPlayAgain={() => startNewGame()}
              />
            )}

            <GuessTable
              evaluations={evaluations}
              latestGuessId={latestGuessId}
              showDirectionArrows={settings.showDirectionArrows}
            />
          </>
        ) : (
          <OnlineArena
            initialInviteCode={initialInviteCode}
            showDirectionArrows={settings.showDirectionArrows}
            onConnectionChange={setOnlineConnected}
            onRoomCodeChange={setOnlineRoomCode}
          />
        )}
      </main>

      <HelpModal isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} />

      <SettingsModal
        isOpen={isSettingsOpen}
        settings={settings}
        stats={stats}
        onClose={() => setIsSettingsOpen(false)}
        onUpdateSettings={handleUpdateSettings}
        onResetStats={() => setStats(DEFAULT_STATS)}
      />
    </div>
  );
}

export default App;
