import { useMemo, useState, type FormEvent } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { Check, Eye, EyeOff, KeyRound, Lock } from "lucide-react";
import { useTranslation } from "@/app/providers/LanguageProvider";
import { AuthPageShell } from "@/features/auth/components/AuthPageShell";
import { authApi } from "@/features/auth/api/auth.api";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import type { ApiError } from "@/types/api.types";

const PASSWORD_RULES = [
  {
    label: "At least 10 characters",
    test: (value: string) => value.length >= 10,
  },
  {
    label: "One uppercase and one lowercase letter",
    test: (value: string) => /[A-Z]/.test(value) && /[a-z]/.test(value),
  },
  { label: "One number", test: (value: string) => /\d/.test(value) },
  {
    label: "One special character",
    test: (value: string) => /[^A-Za-z\d]/.test(value),
  },
] as const;

export function ResetPasswordPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const params = useParams<{ token?: string }>();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || params.token || "";
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);

  const isStrong = useMemo(
    () => PASSWORD_RULES.every((rule) => rule.test(password)),
    [password],
  );

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!token) {
      setError(
        t(
          "resetPassword.missingToken",
          "This reset link is incomplete or invalid.",
        ),
      );
      return;
    }
    if (!isStrong) {
      setError(
        t(
          "resetPassword.weakPassword",
          "Your new password does not meet all security requirements.",
        ),
      );
      return;
    }
    if (password !== confirmation) {
      setError(t("resetPassword.noMatch", "The passwords do not match."));
      return;
    }

    setIsSubmitting(true);
    try {
      await authApi.resetPassword({ token, newPassword: password });
      setCompleted(true);
      window.setTimeout(() => navigate("/login", { replace: true }), 1800);
    } catch (caught: unknown) {
      const apiError = caught as ApiError;
      setError(
        apiError.message ||
          t("resetPassword.error", "The reset link is invalid or has expired."),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthPageShell
      title={t("resetPassword.title", "Create a new password")}
      subtitle={t(
        "resetPassword.subtitle",
        "Choose a strong password that you do not use elsewhere.",
      )}
      icon={<KeyRound className="h-6 w-6" />}
      footer={
        <Link
          to="/login"
          className="text-sm font-medium text-primary hover:underline"
        >
          {t("resetPassword.back", "Return to sign in")}
        </Link>
      }
    >
      {!token ? (
        <Alert
          variant="error"
          title={t("resetPassword.invalidLink", "Invalid reset link")}
        >
          {t(
            "resetPassword.requestAgain",
            "Request a new password reset email to continue.",
          )}{" "}
          <Link to="/forgot-password" className="font-semibold underline">
            {t("resetPassword.newLink", "Request a new link")}
          </Link>
        </Alert>
      ) : completed ? (
        <Alert
          variant="success"
          title={t("resetPassword.complete", "Password updated")}
        >
          {t(
            "resetPassword.redirecting",
            "Your sessions were secured. Redirecting you to sign in...",
          )}
        </Alert>
      ) : (
        <form className="space-y-4" onSubmit={submit}>
          {error && <Alert variant="error">{error}</Alert>}
          <Input
            type={showPassword ? "text" : "password"}
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              setError(null);
            }}
            label={t("resetPassword.newPassword", "New password")}
            leftIcon={<Lock className="h-4 w-4" />}
            rightIcon={
              showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )
            }
            onRightIconClick={() => setShowPassword((value) => !value)}
            autoComplete="new-password"
            autoFocus
            required
            disabled={isSubmitting}
          />
          <Input
            type={showPassword ? "text" : "password"}
            value={confirmation}
            onChange={(event) => {
              setConfirmation(event.target.value);
              setError(null);
            }}
            label={t("resetPassword.confirm", "Confirm new password")}
            leftIcon={<Lock className="h-4 w-4" />}
            autoComplete="new-password"
            required
            disabled={isSubmitting}
            error={
              confirmation && confirmation !== password
                ? t("resetPassword.noMatch", "The passwords do not match.")
                : undefined
            }
          />
          <ul className="grid gap-1.5 rounded-lg border border-border bg-surface/50 p-3 text-xs text-muted-foreground">
            {PASSWORD_RULES.map((rule) => {
              const met = rule.test(password);
              return (
                <li
                  key={rule.label}
                  className={`flex items-center gap-2 ${met ? "text-success" : ""}`}
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  {t(`resetPassword.rules.${rule.label}`, rule.label)}
                </li>
              );
            })}
          </ul>
          <Button
            type="submit"
            size="lg"
            fullWidth
            isLoading={isSubmitting}
            loadingText={t("resetPassword.saving", "Securing account...")}
          >
            {t("resetPassword.submit", "Reset password")}
          </Button>
        </form>
      )}
    </AuthPageShell>
  );
}

export default ResetPasswordPage;
