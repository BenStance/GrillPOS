import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Clock3, LogOut, Mail, RefreshCw, ShieldCheck } from "lucide-react";
import { useTranslation } from "@/app/providers/LanguageProvider";
import {
  businessesApi,
  type BusinessAccessStatus,
} from "@/features/businesses/api/businesses.api";
import { useAuthContext } from "@/features/auth/context/AuthContext";
import { SaasFlowShell } from "@/components/layout/SaasFlowShell";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import type { ApiError } from "@/types/api.types";

export function AwaitingApprovalPage() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { logout } = useAuthContext();
  const requestInFlight = useRef(false);
  const [status, setStatus] = useState<BusinessAccessStatus | null>(null);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const check = useCallback(async () => {
    if (requestInFlight.current) return;
    requestInFlight.current = true;
    setChecking(true);
    setError(null);
    try {
      const response = await businessesApi.accessStatus();
      setStatus(response.data);
      if (response.data.accessAllowed)
        navigate("/dashboard", { replace: true });
      else if (
        response.data.requiredAction === "SELECT_SUBSCRIPTION" ||
        response.data.requiredAction === "PAYMENT_REJECTED"
      )
        navigate("/subscription-required", { replace: true });
    } catch (caught) {
      setError(
        (caught as ApiError).message ||
          "We could not refresh the approval status.",
      );
    } finally {
      requestInFlight.current = false;
      setChecking(false);
    }
  }, [navigate]);

  useEffect(() => {
    void check();
    const timer = window.setInterval(() => void check(), 60_000);
    return () => window.clearInterval(timer);
  }, [check]);

  return (
    <SaasFlowShell
      className="max-w-xl"
      icon={<Clock3 className="h-8 w-8" />}
      title={t("saas.awaitingTitle")}
      subtitle={t("saas.awaitingBody")}
    >
      {error && (
        <Alert variant="error" className="mb-4 text-left">
          {error}
        </Alert>
      )}
      {status?.rejectionReason && (
        <Alert variant="error" className="mb-4 text-left">
          {status.rejectionReason}
        </Alert>
      )}

      <div className="rounded-xl border border-border bg-muted/20 p-4">
        <div className="flex items-start gap-3">
          <span className="relative mt-0.5 flex h-3 w-3 shrink-0">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-60" />
            <span className="relative inline-flex h-3 w-3 rounded-full bg-primary" />
          </span>
          <div className="text-left">
            <p className="text-sm font-semibold text-foreground">
              Review in progress
            </p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              GrillQ is checking the submitted business details. This page
              refreshes securely every minute.
            </p>
          </div>
        </div>
      </div>

      <div className="mt-5 flex items-center justify-center gap-2 text-sm text-muted-foreground">
        <Mail className="h-4 w-4 text-primary" />
        We will notify the business owner by email.
      </div>
      <div className="mt-2 flex items-center justify-center gap-2 text-xs text-muted-foreground">
        <ShieldCheck className="h-4 w-4 text-primary" />
        Only an authorized platform administrator can approve a business.
      </div>

      <div className="mt-7 grid gap-3 sm:grid-cols-2">
        <Button
          icon={<RefreshCw className="h-4 w-4" />}
          onClick={() => void check()}
          isLoading={checking}
          loadingText={t("saas.checkingStatus", "Checking...")}
        >
          {t("saas.checkStatus")}
        </Button>
        <Button
          variant="outline"
          icon={<LogOut className="h-4 w-4" />}
          onClick={async () => {
            await logout();
            navigate("/login", { replace: true });
          }}
        >
          {t("saas.signOut")}
        </Button>
      </div>
    </SaasFlowShell>
  );
}

export default AwaitingApprovalPage;
