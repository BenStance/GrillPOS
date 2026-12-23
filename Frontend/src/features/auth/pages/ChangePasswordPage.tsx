import { useMemo, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Eye, EyeOff, KeyRound, Lock, ShieldCheck } from "lucide-react";
import { useTranslation } from "@/app/providers/LanguageProvider";
import { authApi } from "@/features/auth/api/auth.api";
import { useAuthContext } from "@/features/auth/context/AuthContext";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import type { ApiError } from "@/types/api.types";

const rules = [
  {
    text: "10 or more characters",
    test: (value: string) => value.length >= 10,
  },
  {
    text: "Uppercase and lowercase letters",
    test: (value: string) => /[A-Z]/.test(value) && /[a-z]/.test(value),
  },
  { text: "At least one number", test: (value: string) => /\d/.test(value) },
  {
    text: "At least one special character",
    test: (value: string) => /[^A-Za-z\d]/.test(value),
  },
] as const;

export function ChangePasswordPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { logout } = useAuthContext();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isStrong = useMemo(
    () => rules.every((rule) => rule.test(newPassword)),
    [newPassword],
  );

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!isStrong) {
      setError(
        t(
          "changePassword.weak",
          "Your new password does not meet all security requirements.",
        ),
      );
      return;
    }
    if (newPassword !== confirmation) {
      setError(t("changePassword.noMatch", "The new passwords do not match."));
      return;
    }
    if (newPassword === currentPassword) {
      setError(
        t(
          "changePassword.same",
          "Your new password must be different from the current password.",
        ),
      );
      return;
    }

    setIsSubmitting(true);
    try {
      await authApi.changePassword({ currentPassword, newPassword });
      await logout();
      navigate("/login", {
        replace: true,
        state: { passwordChanged: true },
      });
    } catch (caught: unknown) {
      const apiError = caught as ApiError;
      setError(
        apiError.statusCode === 401
          ? t("changePassword.incorrect", "The current password is incorrect.")
          : apiError.message ||
              t("changePassword.error", "Unable to change your password."),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const eye = showPasswords ? (
    <EyeOff className="h-4 w-4" />
  ) : (
    <Eye className="h-4 w-4" />
  );

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6">
      <div>
        <div className="mb-2 flex items-center gap-2 text-sm font-medium text-primary">
          <ShieldCheck className="h-4 w-4" />
          {t("changePassword.security", "Account security")}
        </div>
        <h1 className="text-2xl font-bold text-foreground sm:text-3xl">
          {t("changePassword.title", "Change password")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t(
            "changePassword.subtitle",
            "Updating your password signs out every active session for your protection.",
          )}
        </p>
      </div>

      <Card
        variant="elevated"
        className="overflow-hidden border border-border"
        padding="none"
      >
        <CardHeader
          className="p-6"
          title={t("changePassword.formTitle", "Set a secure password")}
          subtitle={t(
            "changePassword.formSubtitle",
            "Use a unique password you have not used before.",
          )}
          action={
            <div className="rounded-xl bg-primary/10 p-3 text-primary">
              <KeyRound className="h-5 w-5" />
            </div>
          }
        />
        <CardBody className="p-6">
          <form className="space-y-4" onSubmit={submit}>
            {error && <Alert variant="error">{error}</Alert>}
            <Input
              type={showPasswords ? "text" : "password"}
              value={currentPassword}
              onChange={(event) => {
                setCurrentPassword(event.target.value);
                setError(null);
              }}
              label={t("changePassword.current", "Current password")}
              leftIcon={<Lock className="h-4 w-4" />}
              rightIcon={eye}
              onRightIconClick={() => setShowPasswords((value) => !value)}
              autoComplete="current-password"
              required
              disabled={isSubmitting}
            />
            <Input
              type={showPasswords ? "text" : "password"}
              value={newPassword}
              onChange={(event) => {
                setNewPassword(event.target.value);
                setError(null);
              }}
              label={t("changePassword.new", "New password")}
              leftIcon={<Lock className="h-4 w-4" />}
              autoComplete="new-password"
              required
              disabled={isSubmitting}
            />
            <Input
              type={showPasswords ? "text" : "password"}
              value={confirmation}
              onChange={(event) => {
                setConfirmation(event.target.value);
                setError(null);
              }}
              label={t("changePassword.confirm", "Confirm new password")}
              leftIcon={<Lock className="h-4 w-4" />}
              autoComplete="new-password"
              required
              disabled={isSubmitting}
              error={
                confirmation && confirmation !== newPassword
                  ? t(
                      "changePassword.noMatch",
                      "The new passwords do not match.",
                    )
                  : undefined
              }
            />

            <ul className="grid gap-2 rounded-xl border border-border bg-surface-alt/40 p-4 text-sm text-muted-foreground sm:grid-cols-2">
              {rules.map((rule) => {
                const met = rule.test(newPassword);
                return (
                  <li
                    key={rule.text}
                    className={`flex items-center gap-2 ${met ? "text-success" : ""}`}
                  >
                    <Check className="h-4 w-4" />
                    {t(`changePassword.rules.${rule.text}`, rule.text)}
                  </li>
                );
              })}
            </ul>

            <div className="flex justify-end gap-3 pt-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => navigate(-1)}
                disabled={isSubmitting}
              >
                {t("common.cancel", "Cancel")}
              </Button>
              <Button
                type="submit"
                isLoading={isSubmitting}
                loadingText={t("changePassword.saving", "Updating...")}
              >
                {t("changePassword.submit", "Update password")}
              </Button>
            </div>
          </form>
        </CardBody>
      </Card>
    </div>
  );
}

export default ChangePasswordPage;
