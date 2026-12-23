import { LanguageSwitcher } from "./LanguageSwitcher";
import { ThemeSwitcher } from "./ThemeSwitcher";

export function PublicPageControls() {
  return (
    <div className="fixed right-4 top-4 z-50 flex items-center gap-2 rounded-xl border border-border bg-card/90 p-1.5 shadow-sm backdrop-blur">
      <LanguageSwitcher />
      <ThemeSwitcher />
    </div>
  );
}
