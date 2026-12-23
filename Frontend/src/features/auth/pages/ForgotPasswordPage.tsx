import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Mail, Send } from "lucide-react";
import { useTranslation } from "@/app/providers/LanguageProvider";
import { AuthPageShell } from "@/features/auth/components/AuthPageShell";
import { authApi } from "@/features/auth/api/auth.api";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import type { ApiError } from "@/types/api.types";

export function ForgotPasswordPage() {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      await authApi.forgotPassword({ email: email.trim().toLowerCase() });
      setSubmitted(true);
    } catch (caught: unknown) {
      const apiError = caught as ApiError;
      setError(
        apiError.statusCode === 429
          ? t(
              "forgotPassword.tooMany",
              "Too many requests. Please wait before trying again.",
            )
          : apiError.message ||
              t("forgotPassword.error", "Unable to process the request."),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthPageShell
      title={t("forgotPassword.title", "Forgot your password?")}
      subtitle={t(
        "forgotPassword.subtitle",
        "Enter your account email and we will send secure reset instructions.",
      )}
      icon={<Mail className="h-6 w-6" />}
      footer={
        <Link
          to="/login"
          className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          {t("forgotPassword.back", "Back to sign in")}
        </Link>
      }
    >
      {submitted ? (
        <div className="space-y-5 text-center">
          <Alert
            variant="success"
            title={t("forgotPassword.checkEmail", "Check your email")}
          >
            {t(
              "forgotPassword.sent",
              "If an active account exists for that address, reset instructions have been sent.",
            )}
          </Alert>
          <p className="text-sm text-muted-foreground">
            {t(
              "forgotPassword.expiry",
              "The secure reset link expires after 15 minutes.",
            )}
          </p>
          <Button
            variant="outline"
            fullWidth
            onClick={() => setSubmitted(false)}
          >
            {t("forgotPassword.tryAgain", "Use another email")}
          </Button>
        </div>
      ) : (
        <form className="space-y-5" onSubmit={submit} noValidate>
          {error && <Alert variant="error">{error}</Alert>}
          <Input
            type="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setError(null);
            }}
            label={t("forgotPassword.email", "Email address")}
            placeholder="you@example.com"
            leftIcon={<Mail className="h-4 w-4" />}
            autoComplete="email"
            autoFocus
            required
            disabled={isSubmitting}
          />
          <Button
            type="submit"
            size="lg"
            fullWidth
            isLoading={isSubmitting}
            loadingText={t("forgotPassword.sending", "Sending instructions...")}
            icon={<Send className="h-4 w-4" />}
            iconPosition="right"
          >
            {t("forgotPassword.submit", "Send reset instructions")}
          </Button>
        </form>
      )}
    </AuthPageShell>
  );
}

export default ForgotPasswordPage;
