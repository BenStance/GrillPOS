import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  type ResolvedThemeMode,
  type ThemeMode,
  type ThemeVariant,
  useThemeStore,
} from '../../stores/theme.store';

interface ThemeContextType {
  theme: ThemeMode;
  mode: ResolvedThemeMode;
  variant: ThemeVariant;
  colorPalette: {
    primary: string;
    secondary: string;
    accent: string;
  };
  toggleMode: () => void;
  setTheme: (theme: ThemeMode) => void;
  setMode: (mode: ResolvedThemeMode) => void;
  setVariant: (variant: ThemeVariant) => void;
  isDark: boolean;
  isReady: boolean;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within ThemeProvider');
  }

  return context;
};

interface ThemeProviderProps {
  children: React.ReactNode;
}

const colorPalettes: Record<
  ThemeVariant,
  { primary: string; secondary: string; accent: string }
> = {
  grill: {
    primary: '#C73A2B',
    secondary: '#2C1810',
    accent: '#D4A843',
  },
  classic: {
    primary: '#2563EB',
    secondary: '#1E293B',
    accent: '#F59E0B',
  },
  modern: {
    primary: '#7C3AED',
    secondary: '#111827',
    accent: '#EC4899',
  },
};

const resolveTheme = (theme: ThemeMode): ResolvedThemeMode => {
  if (theme !== 'system') {
    return theme;
  }

  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};

const applyThemeToDocument = (mode: ResolvedThemeMode, variant: ThemeVariant) => {
  const root = document.documentElement;

  root.setAttribute('data-theme', mode);
  root.classList.toggle('dark', mode === 'dark');
  root.classList.remove('theme-grill', 'theme-classic', 'theme-modern');
  root.classList.add(`theme-${variant}`);

  const metaThemeColor = document.querySelector('meta[name="theme-color"]');
  metaThemeColor?.setAttribute('content', mode === 'dark' ? '#0F0A08' : '#F8F6F3');
};

export const ThemeProvider: React.FC<ThemeProviderProps> = ({ children }) => {
  const {
    theme,
    mode: storeMode,
    variant,
    setTheme: setStoreTheme,
    setMode: setStoreMode,
    setVariant,
  } = useThemeStore();
  const [mode, setResolvedMode] = useState<ResolvedThemeMode>(storeMode);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const resolvedMode = resolveTheme(theme);

    setResolvedMode(resolvedMode);
    useThemeStore.setState({ mode: resolvedMode });
    applyThemeToDocument(resolvedMode, variant);
    setIsReady(true);
  }, [theme, variant]);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleSystemThemeChange = () => {
      if (theme === 'system') {
        const nextMode = resolveTheme('system');
        useThemeStore.setState({ mode: nextMode });
        setResolvedMode(nextMode);
        applyThemeToDocument(nextMode, variant);
      }
    };

    mediaQuery.addEventListener('change', handleSystemThemeChange);
    return () => mediaQuery.removeEventListener('change', handleSystemThemeChange);
  }, [theme, variant]);

  const setTheme = useCallback(
    (nextTheme: ThemeMode) => {
      setStoreTheme(nextTheme);
    },
    [setStoreTheme],
  );

  const setMode = useCallback(
    (nextMode: ResolvedThemeMode) => {
      setStoreMode(nextMode);
    },
    [setStoreMode],
  );

  const toggleMode = useCallback(() => {
    setStoreMode(mode === 'dark' ? 'light' : 'dark');
  }, [mode, setStoreMode]);

  const value = useMemo(
    () => ({
      theme,
      mode,
      variant,
      colorPalette: colorPalettes[variant],
      toggleMode,
      setTheme,
      setMode,
      setVariant,
      isDark: mode === 'dark',
      isReady,
    }),
    [theme, mode, variant, toggleMode, setTheme, setMode, setVariant, isReady],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};
