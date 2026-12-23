import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { KeyRound, RefreshCw } from "lucide-react";
import { useTranslation } from "@/app/providers/LanguageProvider";
import { AuthPageShell } from "@/features/auth/components/AuthPageShell";
import { authApi, type AuthSession } from "@/features/auth/api/auth.api";
import { useAuthContext } from "@/features/auth/context/AuthContext";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import type { ApiError } from "@/types/api.types";

type MfaLocationState = {
  challengeToken?: string;
  email?: string;
  maskedDestination?: string;
  expiresIn?: number;
  from?: string;
};

export function VerifyMfaPage() {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const { setAuth } = useAuthContext();
  const state = (location.state ?? {}) as MfaLocationState;
  const [challengeToken, setChallengeToken] = useState(state.challengeToken);
  const [otp, setOtp] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [remaining, setRemaining] = useState(state.expiresIn ?? 300);
  const [resendCooldown, setResendCooldown] = useState(60);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = window.setInterval(
      () => setRemaining((value) => Math.max(0, value - 1)),
      1000,
    );
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const timer = window.setInterval(
      () => setResendCooldown((value) => Math.max(0, value - 1)),
      1000,
    );
    return () => window.clearInterval(timer);
  }, []);

  const timeLabel = useMemo(
    () =>
      `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}`,
    [remaining],
  );

  if (!challengeToken) {
    return <Navigate to="/login" replace state={{ mfaMissing: true }} />;
  }

  const verify = async (event: FormEvent) => {
    event.preventDefault();
    if (!/^\d{6}$/.test(otp)) {
      setError(t("mfa.invalidCode", "Enter the complete six-digit code."));
      inputRef.current?.focus();
      return;
    }
    if (remaining === 0) {
      setError(t("mfa.expired", "This code has expired. Request a new one."));
      return;
    }

    setError(null);
    setNotice(null);
    setIsSubmitting(true);
    try {
      const response = await authApi.mfaVerify({
        challengeToken,
        otp,
      });
      const session = response.data as AuthSession;
      setAuth(session);
      const membership = session.memberships?.[0];
      if (membership && !session.user.platformRole) {
        const context = await authApi.selectContext({
          businessId: membership.businessId,
          branchId: membership.defaultBranchId ?? undefined,
        });
        setAuth({ ...session, ...context.data });
      }
      const destination = state.from || "/dashboard";
      navigate(
        session.user.platformRole === "PLATFORM_ADMIN" &&
          destination === "/dashboard"
          ? "/platform"
          : destination,
        { replace: true },
      );
    } catch (caught: unknown) {
      const apiError = caught as ApiError;
      setOtp("");
      setError(
        apiError.statusCode === 429
          ? t(
              "mfa.tooManyAttempts",
              "Too many attempts. Please wait and try again.",
            )
          : apiError.message ||
              t("mfa.verifyError", "The code is invalid or has expired."),
      );
      inputRef.current?.focus();
    } finally {
      setIsSubmitting(false);
    }
  };

  const resend = async () => {
    setError(null);
    setNotice(null);
    setIsResending(true);
    try {
      const response = await authApi.mfaResend({ challengeToken });
      setChallengeToken(response.data.challengeToken);
      setRemaining(response.data.expiresIn);
      setResendCooldown(60);
      setOtp("");
      setNotice(t("mfa.resent", "A new verification code has been sent."));
      inputRef.current?.focus();
    } catch (caught: unknown) {
      const apiError = caught as ApiError;
      setError(
        apiError.message || t("mfa.resendError", "Unable to send a new code."),
      );
    } finally {
      setIsResending(false);
    }
  };

  const destination = state.maskedDestination || state.email || "your email";

  return (
    <AuthPageShell
      title={t("mfa.title", "Verify your identity")}
      subtitle={t(
        "mfa.subtitle",
        "Enter the six-digit code sent to {{destination}}",
        { destination },
      )}
      icon={<KeyRound className="h-6 w-6" />}
      footer={
        <Link
          to="/login"
          className="text-sm font-medium text-primary hover:underline"
        >
          {t("mfa.backToLogin", "Back to sign in")}
        </Link>
      }
    >
      {notice && (
        <Alert variant="success" className="mb-4">
          {notice}
        </Alert>
      )}
      {error && (
        <Alert variant="error" className="mb-4">
          {error}
        </Alert>
      )}

      <form onSubmit={verify} className="space-y-5">
        <Input
          ref={inputRef}
          name="otp"
          value={otp}
          onChange={(event) => {
            setOtp(event.target.value.replace(/\D/g, "").slice(0, 6));
            setError(null);
          }}
          label={t("mfa.code", "Verification code")}
          placeholder="000000"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          maxLength={6}
          autoFocus
          required
          disabled={isSubmitting}
          className="py-3 text-center font-mono text-xl tracking-[0.45em]"
          helper={
            remaining > 0
              ? t("mfa.expiresIn", "Code expires in {{time}}", {
                  time: timeLabel,
                })
              : t("mfa.expired", "This code has expired. Request a new one.")
          }
        />
        <Button
          type="submit"
          size="lg"
          fullWidth
          isLoading={isSubmitting}
          loadingText={t("mfa.verifying", "Verifying...")}
        >
          {t("mfa.verify", "Verify and continue")}
        </Button>
      </form>

      <div className="mt-5 text-center">
        <Button
          variant="ghost"
          size="sm"
          onClick={resend}
          isLoading={isResending}
          disabled={resendCooldown > 0}
          icon={<RefreshCw className="h-4 w-4" />}
        >
          {resendCooldown > 0
            ? t("mfa.resendIn", "Resend in {{seconds}}s", {
                seconds: resendCooldown,
              })
            : t("mfa.resend", "Resend code")}
        </Button>
      </div>
    </AuthPageShell>
  );
}

export default VerifyMfaPage;
