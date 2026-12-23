import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Clock3,
  Laptop,
  LogOut,
  MapPin,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { useTranslation } from "@/app/providers/LanguageProvider";
import { authApi } from "@/features/auth/api/auth.api";
import { useAuthContext } from "@/features/auth/context/AuthContext";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import type { ApiError } from "@/types/api.types";

function browserName(userAgent: string) {
  if (/Edg\//.test(userAgent)) return "Microsoft Edge";
  if (/Firefox\//.test(userAgent)) return "Firefox";
  if (/Chrome\//.test(userAgent)) return "Google Chrome";
  if (/Safari\//.test(userAgent)) return "Safari";
  return "Web browser";
}

function operatingSystem(userAgent: string) {
  if (/Windows/.test(userAgent)) return "Windows";
  if (/Android/.test(userAgent)) return "Android";
  if (/iPhone|iPad/.test(userAgent)) return "iOS";
  if (/Mac OS/.test(userAgent)) return "macOS";
  if (/Linux/.test(userAgent)) return "Linux";
  return "Unknown system";
}

function tokenIssuedAt(accessToken: string | null) {
  if (!accessToken) return null;
  try {
    const encoded = accessToken.split(".")[1];
    const normalized = encoded.replace(/-/g, "+").replace(/_/g, "/");
    const claims = JSON.parse(
      atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=")),
    ) as { iat?: number };
    return claims.iat ? new Date(claims.iat * 1000) : null;
  } catch {
    return null;
  }
}

export function SessionsPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { accessToken, user, business, logout } = useAuthContext();
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [isRevoking, setIsRevoking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const device = useMemo(() => {
    const agent = window.navigator.userAgent;
    return `${browserName(agent)} · ${operatingSystem(agent)}`;
  }, []);
  const issuedAt = useMemo(() => tokenIssuedAt(accessToken), [accessToken]);

  const revokeAll = async () => {
    setError(null);
    setIsRevoking(true);
    try {
      await authApi.logoutAll();
      await logout();
      navigate("/login", { replace: true, state: { sessionsRevoked: true } });
    } catch (caught: unknown) {
      const apiError = caught as ApiError;
      setError(
        apiError.message ||
          t("sessions.error", "Unable to sign out all sessions."),
      );
      setShowConfirmation(false);
    } finally {
      setIsRevoking(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <div>
        <div className="mb-2 flex items-center gap-2 text-sm font-medium text-primary">
          <ShieldCheck className="h-4 w-4" />
          {t("sessions.security", "Account security")}
        </div>
        <h1 className="text-2xl font-bold text-foreground sm:text-3xl">
          {t("sessions.title", "Active sessions")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t(
            "sessions.subtitle",
            "Review this session or sign out every device connected to your account.",
          )}
        </p>
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      <Card
        variant="elevated"
        padding="none"
        className="overflow-hidden border border-border"
      >
        <CardHeader
          className="p-6"
          title={t("sessions.current", "Current session")}
          subtitle={t(
            "sessions.currentSubtitle",
            "The device you are using now",
          )}
          action={
            <span className="rounded-full bg-success-light px-3 py-1 text-xs font-semibold text-success">
              {t("sessions.activeNow", "Active now")}
            </span>
          }
        />
        <CardBody className="divide-y divide-border">
          <div className="flex gap-4 p-6">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Laptop className="h-6 w-6" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-foreground">{device}</p>
              <div className="mt-3 grid gap-2 text-sm text-muted-foreground sm:grid-cols-2">
                <span className="flex items-center gap-2">
                  <UserRound className="h-4 w-4" />
                  {user?.email || t("sessions.account", "Your account")}
                </span>
                <span className="flex items-center gap-2">
                  <MapPin className="h-4 w-4" />
                  {business?.name ||
                    t("sessions.currentContext", "Current business context")}
                </span>
                <span className="flex items-center gap-2">
                  <Clock3 className="h-4 w-4" />
                  {issuedAt
                    ? t("sessions.signedIn", "Signed in {{time}}", {
                        time: new Intl.DateTimeFormat(i18n.language, {
                          dateStyle: "medium",
                          timeStyle: "short",
                        }).format(issuedAt),
                      })
                    : t("sessions.recently", "Signed in recently")}
                </span>
              </div>
            </div>
          </div>
        </CardBody>
      </Card>

      <Card className="border-destructive/30">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-semibold text-foreground">
              {t("sessions.signOutAll", "Sign out all sessions")}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {t(
                "sessions.signOutDescription",
                "Revokes every refresh session, including this device. You will need to sign in again.",
              )}
            </p>
          </div>
          <Button
            variant="danger"
            icon={<LogOut className="h-4 w-4" />}
            onClick={() => setShowConfirmation(true)}
          >
            {t("sessions.signOut", "Sign out everywhere")}
          </Button>
        </div>

        {showConfirmation && (
          <div className="mt-5 rounded-xl border border-destructive/30 bg-destructive-light p-4">
            <p className="text-sm font-medium text-destructive">
              {t(
                "sessions.confirm",
                "Are you sure? All devices will lose access when their current access token expires.",
              )}
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <Button
                variant="ghost"
                onClick={() => setShowConfirmation(false)}
                disabled={isRevoking}
              >
                {t("common.cancel", "Cancel")}
              </Button>
              <Button
                variant="danger"
                isLoading={isRevoking}
                loadingText={t("sessions.revoking", "Revoking...")}
                onClick={revokeAll}
              >
                {t("sessions.confirmAction", "Yes, sign out all")}
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}

export default SessionsPage;
