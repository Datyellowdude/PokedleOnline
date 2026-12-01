import clickAudioUrl from '../assets/sounds/click.mp3';
import correctAudioUrl from '../assets/sounds/correct.mp3';

let clickAudioInstance: HTMLAudioElement | null = null;
let currentCorrectAudio: HTMLAudioElement | null = null;

/**
 * Toca o efeito sonoro de clique / interação.
 */
export function playClickSound() {
  try {
    if (!clickAudioInstance) {
      clickAudioInstance = new Audio(clickAudioUrl);
      clickAudioInstance.volume = 0.55;
    }
    const audio = clickAudioInstance.cloneNode() as HTMLAudioElement;
    audio.volume = clickAudioInstance.volume;
    const playPromise = audio.play();
    if (playPromise !== undefined) {
      playPromise.catch(() => {});
    }
  } catch {
    // Ignora erros caso o navegador bloqueie autoplay sem interação prévia
  }
}

/**
 * Toca o efeito sonoro quando o jogador acerta o Pokémon secreto.
 */
export function playCorrectSound() {
  try {
    if (currentCorrectAudio) {
      currentCorrectAudio.pause();
      currentCorrectAudio.currentTime = 0;
    }
    currentCorrectAudio = new Audio(correctAudioUrl);
    currentCorrectAudio.volume = 0.8;
    const playPromise = currentCorrectAudio.play();
    if (playPromise !== undefined) {
      playPromise.catch(() => {});
    }
  } catch {
    // Ignora erros de áudio
  }
}

const INTERACTIVE_SELECTOR = [
  'button',
  'a',
  '[role="button"]',
  '[role="tab"]',
  '[role="option"]',
  'input',
  'select',
  '.online-mode-card',
  '.suggestion-item',
  '.preset-btn',
  '.gen-chip',
  '.online-chip',
  '.hint-trigger',
  '.search-clear-btn',
  '.search-submit-btn',
  '.icon-btn',
  '.modal-backdrop',
].join(', ');

let listenersInitialized = false;

/**
 * Inicializa ouvinte global para qualquer clique em botões e elementos interativos.
 */
export function initAudioListeners() {
  if (typeof window === 'undefined' || listenersInitialized) return;
  listenersInitialized = true;

  const handleClick = (e: MouseEvent) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;

    const interactive = target.closest(INTERACTIVE_SELECTOR) as HTMLElement | null;
    if (!interactive) return;

    if (
      interactive.hasAttribute('disabled') ||
      interactive.classList.contains('disabled') ||
      interactive.getAttribute('aria-disabled') === 'true'
    ) {
      return;
    }

    playClickSound();
  };

  window.addEventListener('click', handleClick, true);
}
