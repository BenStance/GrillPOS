import { create } from 'zustand';

export type ThemeMode = 'light' | 'dark' | 'system';
export type ResolvedThemeMode = 'light' | 'dark';
export type ThemeVariant = 'grill' | 'classic' | 'modern';

type ThemeState = {
  theme: ThemeMode;
  mode: ResolvedThemeMode;
  variant: ThemeVariant;
  setTheme: (theme: ThemeMode) => void;
  setMode: (mode: ResolvedThemeMode) => void;
  setVariant: (variant: ThemeVariant) => void;
};

const isThemeMode = (value: string | null): value is ThemeMode =>
  value === 'light' || value === 'dark' || value === 'system';

const isThemeVariant = (value: string | null): value is ThemeVariant =>
  value === 'grill' || value === 'classic' || value === 'modern';

const getStoredTheme = (): ThemeMode => {
  const storedTheme = localStorage.getItem('grillq:theme') ?? localStorage.getItem('theme-mode');
  return isThemeMode(storedTheme) ? storedTheme : 'system';
};

const getStoredVariant = (): ThemeVariant => {
  const storedVariant = localStorage.getItem('grillq:theme-variant') ?? localStorage.getItem('theme-variant');
  return isThemeVariant(storedVariant) ? storedVariant : 'grill';
};

const resolveTheme = (theme: ThemeMode): ResolvedThemeMode => {
  if (theme !== 'system') {
    return theme;
  }

  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};

export const useThemeStore = create<ThemeState>((set) => {
  const initialTheme = getStoredTheme();

  return {
    theme: initialTheme,
    mode: resolveTheme(initialTheme),
    variant: getStoredVariant(),
    setTheme: (theme) => {
      localStorage.setItem('grillq:theme', theme);
      localStorage.setItem('theme-mode', theme);
      set({ theme, mode: resolveTheme(theme) });
    },
    setMode: (mode) => {
      localStorage.setItem('grillq:theme', mode);
      localStorage.setItem('theme-mode', mode);
      set({ theme: mode, mode });
    },
    setVariant: (variant) => {
      localStorage.setItem('grillq:theme-variant', variant);
      localStorage.setItem('theme-variant', variant);
      set({ variant });
    },
  };
});
