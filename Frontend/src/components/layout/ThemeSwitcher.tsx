import { useTranslation } from '@/app/providers/LanguageProvider';
import { useTheme } from '../../app/providers/ThemeProvider';
import type { ThemeMode, ThemeVariant } from '../../stores/theme.store';

export function ThemeSwitcher() {
  const { t } = useTranslation();
  const { theme, variant, setTheme, setVariant } = useTheme();

  return (
    <div className="flex items-center gap-2">
      <select
        aria-label={t('theme')}
        className="rounded-md border border-[var(--border-input)] bg-[var(--card)] px-2 py-1 text-sm text-[var(--foreground)] outline-none focus:ring-2 focus:ring-[var(--primary)]"
        value={theme}
        onChange={(event) => setTheme(event.target.value as ThemeMode)}
      >
        <option value="system">{t('system')}</option>
        <option value="light">{t('light')}</option>
        <option value="dark">{t('dark')}</option>
      </select>

      <select
        aria-label="Theme style"
        className="rounded-md border border-[var(--border-input)] bg-[var(--card)] px-2 py-1 text-sm text-[var(--foreground)] outline-none focus:ring-2 focus:ring-[var(--primary)]"
        value={variant}
        onChange={(event) => setVariant(event.target.value as ThemeVariant)}
      >
        <option value="grill">Grill</option>
        <option value="classic">Classic</option>
        <option value="modern">Modern</option>
      </select>
    </div>
  );
}
