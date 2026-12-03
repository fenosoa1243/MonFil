import { ref } from 'vue';

export type ThemeMode = 'system' | 'light' | 'dark';

const STORAGE_KEY = 'monfil.theme';

function readMode(): ThemeMode {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    if (value === 'light' || value === 'dark' || value === 'system') return value;
  } catch {
    // stockage indisponible : on garde le thème du système
  }
  return 'system';
}

const mode = ref<ThemeMode>(readMode());

function applyTheme(): void {
  const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const dark = mode.value === 'dark' || (mode.value === 'system' && systemDark);
  document.documentElement.classList.toggle('ion-palette-dark', dark);
}

/** À appeler une fois au démarrage, avant le montage de l'application. */
export function initTheme(): void {
  applyTheme();

  // En mode « Système », on suit les changements de thème du téléphone
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (mode.value === 'system') applyTheme();
  });
}

export function useTheme() {
  function setMode(next: ThemeMode): void {
    mode.value = next;
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // le choix s'applique quand même pour cette session
    }
    applyTheme();
  }

  return { mode, setMode };
}
