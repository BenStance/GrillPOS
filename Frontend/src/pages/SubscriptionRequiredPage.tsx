import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CreditCard, LoaderCircle, RefreshCw, ShieldCheck } from "lucide-react";
import { useTranslation } from "@/app/providers/LanguageProvider";
import {
  subscriptionsApi,
  type BillingCycle,
  type PublicPlan,
} from "@/features/subscriptions/api/subscriptions.api";
import { RegistrationPlanSelector } from "@/features/businesses/components/RegistrationPlanSelector";
import {
  businessesApi,
  type BusinessAccessStatus,
} from "@/features/businesses/api/businesses.api";
import { SaasFlowShell } from "@/components/layout/SaasFlowShell";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import type { ApiError } from "@/types/api.types";

export function SubscriptionRequiredPage() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [plans, setPlans] = useState<PublicPlan[]>([]);
  const [planId, setPlanId] = useState("");
  const [cycle, setCycle] = useState<BillingCycle>("MONTHLY");
  const [access, setAccess] = useState<BusinessAccessStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const [accessResponse, planResponse] = await Promise.all([
          businessesApi.accessStatus({ signal }),
          subscriptionsApi.plans({ signal }),
        ]);
        setAccess(accessResponse.data);
        setPlans(planResponse.data);
        setPlanId((current) =>
          planResponse.data.some((plan) => plan.id === current)
            ? current
            : planResponse.data[0]?.id || "",
        );
        if (accessResponse.data.accessAllowed)
          navigate("/dashboard", { replace: true });
        else if (
          accessResponse.data.requiredAction === "AWAIT_BUSINESS_APPROVAL" ||
          accessResponse.data.requiredAction === "BUSINESS_REJECTED"
        )
          navigate("/awaiting-approval", { replace: true });
      } catch (caught) {
        if (!signal?.aborted)
          setError(
            (caught as ApiError).message ||
              "We could not load your subscription options.",
          );
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [navigate],
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  if (access?.requiredAction === "AWAIT_PAYMENT_APPROVAL") {
    return (
      <SaasFlowShell
        className="max-w-xl"
        icon={<CreditCard className="h-7 w-7" />}
        title="Payment under review"
        subtitle="Your payment proof has been received. We will notify you when verification is complete."
      >
        <div className="rounded-xl border border-border bg-muted/20 p-4 text-center text-sm text-muted-foreground">
          You can safely leave this page. Your subscription will activate only
          after the platform administrator verifies the payment.
        </div>
      </SaasFlowShell>
    );
  }

  return (
    <SaasFlowShell
      icon={<CreditCard className="h-7 w-7" />}
      title={t("saas.continueTitle")}
      subtitle={t("saas.continueBody")}
    >
      {error && (
        <Alert variant="error" className="mb-5">
          <span>{error}</span>
        </Alert>
      )}

      {loading ? (
        <div className="flex min-h-48 items-center justify-center gap-3 text-muted-foreground">
          <LoaderCircle className="h-6 w-6 animate-spin text-primary" />
          Loading subscription plans...
        </div>
      ) : plans.length > 0 ? (
        <>
          <RegistrationPlanSelector
            plans={plans}
            selectedId={planId}
            cycle={cycle}
            onSelect={setPlanId}
            onCycle={(nextCycle) => {
              setCycle(nextCycle);
              const current = plans.find((plan) => plan.id === planId);
              const currentAvailable =
                nextCycle === "MONTHLY"
                  ? current?.monthlyPrice !== null
                  : current?.annualPrice !== null;
              if (!current || !currentAvailable) {
                const available = plans.find((plan) =>
                  nextCycle === "MONTHLY"
                    ? plan.monthlyPrice !== null
                    : plan.annualPrice !== null,
                );
                setPlanId(available?.id || "");
              }
            }}
          />
          <div className="mt-5 flex items-start gap-2 rounded-xl bg-muted/20 p-3 text-xs text-muted-foreground">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            Your selected plan and billing cycle are stored only for the secure
            payment step.
          </div>
          <Button
            className="mt-7"
            size="lg"
            fullWidth
            disabled={!planId}
            onClick={() => {
              sessionStorage.setItem(
                "grillq:payment-selection",
                JSON.stringify({ planId, cycle }),
              );
              navigate("/subscription/payment-proof");
            }}
          >
            {t("saas.continuePayment")}
          </Button>
        </>
      ) : (
        <div className="py-8 text-center">
          <p className="text-sm text-muted-foreground">
            No active subscription plans are available right now.
          </p>
          <Button
            variant="outline"
            className="mt-4"
            icon={<RefreshCw className="h-4 w-4" />}
            onClick={() => void load()}
          >
            Try again
          </Button>
        </div>
      )}
    </SaasFlowShell>
  );
}

export default SubscriptionRequiredPage;
