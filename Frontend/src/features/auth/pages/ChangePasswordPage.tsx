import { useState, type FormEvent, type KeyboardEvent } from "react";
import { useNavigate } from "react-router-dom";
import { MotionConfig, motion } from "framer-motion";
import { Check, Circle, Eye, EyeOff, KeyRound, Lock, LogOut, ShieldCheck } from "lucide-react";
import { useTranslation } from "@/app/providers/LanguageProvider";
import { useTheme } from "@/app/providers/ThemeProvider";
import { authApi } from "@/features/auth/api/auth.api";
import { useAuthContext } from "@/features/auth/context/AuthContext";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import type { ApiError } from "@/types/api.types";

const rules = [
  { text: "10 or more characters", test: (v: string) => v.length >= 10 },
  { text: "Uppercase and lowercase letters", test: (v: string) => /[A-Z]/.test(v) && /[a-z]/.test(v) },
  { text: "At least one number", test: (v: string) => /\d/.test(v) },
  { text: "At least one special character", test: (v: string) => /[^A-Za-z\d]/.test(v) },
] as const;

const STRENGTH = [
  { key: "none", label: "Not set" },
  { key: "weak", label: "Weak" },
  { key: "fair", label: "Fair" },
  { key: "good", label: "Good" },
  { key: "strong", label: "Meets all requirements" },
] as const;

export function ChangePasswordPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { logout } = useAuthContext();
  const { colorPalette } = useTheme();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const primary = colorPalette?.primary || "#C73A2B";
  const accent = colorPalette?.accent || "#D4A843";
  const brand = `linear-gradient(135deg, ${primary}, ${accent})`;

  const score = newPassword ? rules.filter((r) => r.test(newPassword)).length : 0;
  const isStrong = score === rules.length;
  const matches = confirmation.length > 0 && confirmation === newPassword;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!isStrong) {
      setError(t("changePassword.weak", "Your new password does not meet all security requirements."));
      return;
    }
    if (newPassword !== confirmation) {
      setError(t("changePassword.noMatch", "The new passwords do not match."));
      return;
    }
    if (newPassword === currentPassword) {
      setError(t("changePassword.same", "Your new password must be different from the current password."));
      return;
    }

    setIsSubmitting(true);
    try {
      await authApi.changePassword({ currentPassword, newPassword });
    } catch (caught: unknown) {
      const { statusCode, message } = caught as ApiError;
      const fallback = t("changePassword.error", "Unable to change your password.");
      if (statusCode === 401) {
        setError(t("changePassword.incorrect", "The current password is incorrect."));
      } else if (statusCode === 429) {
        setError(t("forgotPassword.tooMany", "Too many requests. Please wait before trying again."));
      } else if (statusCode === 400 || statusCode === 422) {
        setError(message || fallback);
      } else {
        setError(fallback);
      }
      setIsSubmitting(false);
      return;
    }

    // The password has changed, so a failed logout must not be reported as a failed change.
    try {
      await logout();
    } finally {
      navigate("/login", { replace: true, state: { passwordChanged: true } });
    }
  };

  const update = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    setError(null);
  };

  const checkCapsLock = (e: KeyboardEvent) => setCapsLock(e.getModifierState?.("CapsLock") ?? false);

  const fieldProps = {
    type: showPasswords ? "text" : "password",
    leftIcon: <Lock className="h-4 w-4" />,
    rightIcon: showPasswords ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />,
    onRightIconClick: () => setShowPasswords((v) => !v),
    required: true,
    disabled: isSubmitting,
  };

  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="mx-auto w-full max-w-5xl space-y-6"
      >
        <header className="flex items-start gap-4">
          <span className="rounded-2xl p-3 text-white shadow-lg" style={{ background: brand }}>
            <ShieldCheck className="h-6 w-6" />
          </span>
          <div>
            <h1 className="text-2xl font-black tracking-tight text-foreground sm:text-3xl">
              {t("changePassword.title", "Change password")}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {t("changePassword.subtitle", "Updating your password signs out every active session for your protection.")}
            </p>
          </div>
        </header>

        <div className="grid items-start gap-6 lg:grid-cols-[1.5fr_1fr]">
          <Card variant="elevated" padding="none" className="overflow-hidden border border-border">
            <div className="h-1" style={{ background: brand }} />
            <form className="space-y-5 p-5 sm:p-8" onSubmit={submit} onKeyDown={checkCapsLock} onKeyUp={checkCapsLock}>
              <div aria-live="polite">
                {error && (
                  <motion.div key={error} animate={{ x: [0, -10, 10, -6, 6, 0] }}>
                    <Alert variant="error">{error}</Alert>
                  </motion.div>
                )}
              </div>

              <Input
                {...fieldProps}
                value={currentPassword}
                onChange={(e) => update(setCurrentPassword)(e.target.value)}
                label={t("changePassword.current", "Current password")}
                autoComplete="current-password"
              />

              <div className="h-px bg-border" />

              <div>
                <Input
                  {...fieldProps}
                  value={newPassword}
                  onChange={(e) => update(setNewPassword)(e.target.value)}
                  label={t("changePassword.new", "New password")}
                  autoComplete="new-password"
                />
                <div className="mt-2 flex gap-1.5" aria-hidden="true">
                  {rules.map((rule, i) => (
                    <span key={rule.text} className="h-1.5 flex-1 overflow-hidden rounded-full bg-border">
                      <motion.span
                        className="block h-full origin-left"
                        style={{ background: brand }}
                        initial={false}
                        animate={{ scaleX: i < score ? 1 : 0 }}
                      />
                    </span>
                  ))}
                </div>
                <p className="mt-1.5 text-xs font-medium text-muted-foreground" aria-live="polite">
                  {t(`changePassword.strength.${STRENGTH[score].key}`, STRENGTH[score].label)}
                </p>
              </div>

              <div>
                <Input
                  {...fieldProps}
                  value={confirmation}
                  onChange={(e) => update(setConfirmation)(e.target.value)}
                  label={t("changePassword.confirm", "Confirm new password")}
                  autoComplete="new-password"
                  error={confirmation && !matches ? t("changePassword.noMatch", "The new passwords do not match.") : undefined}
                />
                {matches && (
                  <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-success">
                    <Check className="h-3.5 w-3.5" />
                    {t("changePassword.match", "Passwords match")}
                  </p>
                )}
              </div>

              {capsLock && <p className="text-xs font-medium text-amber-500">{t("login.capsLock", "Caps Lock is on")}</p>}

              <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
                <Button type="button" variant="ghost" onClick={() => navigate(-1)} disabled={isSubmitting}>
                  {t("common.cancel", "Cancel")}
                </Button>
                <Button
                  type="submit"
                  isLoading={isSubmitting}
                  loadingText={t("changePassword.saving", "Updating...")}
                  disabled={isSubmitting || !currentPassword || !isStrong || !matches}
                  style={{ background: brand }}
                >
                  {t("changePassword.submit", "Update password")}
                </Button>
              </div>
            </form>
          </Card>

          <Card variant="elevated" padding="none" className="border border-border p-5 sm:p-6">
            <h2 className="flex items-center gap-2 font-bold text-foreground">
              <KeyRound className="h-5 w-5" style={{ color: primary }} />
              {t("changePassword.formTitle", "Set a secure password")}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {t("changePassword.formSubtitle", "Use a unique password you have not used before.")}
            </p>

            <ul className="mt-5 space-y-3 text-sm">
              {rules.map((rule) => {
                const met = rule.test(newPassword);
                return (
                  <li key={rule.text} className={`flex items-center gap-2.5 ${met ? "text-success" : "text-muted-foreground"}`}>
                    {met ? <Check className="h-4 w-4 shrink-0" /> : <Circle className="h-4 w-4 shrink-0" />}
                    {t(`changePassword.rules.${rule.text}`, rule.text)}
                  </li>
                );
              })}
            </ul>

            <p className="mt-6 flex gap-2.5 border-t border-border pt-4 text-xs text-muted-foreground">
              <LogOut className="h-4 w-4 shrink-0" />
              {t("changePassword.afterNote", "After updating, sign in again with your new password.")}
            </p>
          </Card>
        </div>
      </motion.div>
    </MotionConfig>
  );
}

export default ChangePasswordPage;