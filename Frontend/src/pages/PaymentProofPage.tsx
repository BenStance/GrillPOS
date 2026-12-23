import { createId } from "@/lib/random-id";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  Building2,
  FileCheck2,
  LoaderCircle,
  ShieldCheck,
  UploadCloud,
} from "lucide-react";
import { useTranslation } from "@/app/providers/LanguageProvider";
import {
  subscriptionsApi,
  type BankAccount,
  type BillingCycle,
  type PublicPlan,
} from "@/features/subscriptions/api/subscriptions.api";
import { SaasFlowShell } from "@/components/layout/SaasFlowShell";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Alert";
import type { ApiError } from "@/types/api.types";

const MAX_PROOF_SIZE = 5 * 1024 * 1024;
const ACCEPTED_PROOF_TYPES = ["image/jpeg", "image/png", "application/pdf"];

export function PaymentProofPage() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const idempotencyKey = useRef(createId());
  const selection = useMemo(() => {
    try {
      return JSON.parse(
        sessionStorage.getItem("grillq:payment-selection") || "{}",
      ) as { planId?: string; cycle?: BillingCycle };
    } catch {
      return {};
    }
  }, []);
  const [plans, setPlans] = useState<PublicPlan[]>([]);
  const [banks, setBanks] = useState<BankAccount[]>([]);
  const [reference, setReference] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const [planResponse, bankResponse] = await Promise.all([
          subscriptionsApi.plans({ signal: controller.signal }),
          subscriptionsApi.bankAccounts({ signal: controller.signal }),
        ]);
        setPlans(planResponse.data);
        setBanks(bankResponse.data);
      } catch (caught) {
        if (!controller.signal.aborted)
          setError(
            (caught as ApiError).message ||
              "We could not load the payment instructions.",
          );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    void load();
    return () => controller.abort();
  }, []);

  const plan = plans.find((item) => item.id === selection.planId);
  const price =
    selection.cycle === "ANNUAL" ? plan?.annualPrice : plan?.monthlyPrice;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!selection.planId || !selection.cycle)
      return setError("Please return and select a subscription plan.");
    if (!file) return setError("Attach a payment proof before submitting.");
    if (!ACCEPTED_PROOF_TYPES.includes(file.type))
      return setError("Only JPG, PNG and PDF payment proofs are accepted.");
    if (file.size > MAX_PROOF_SIZE)
      return setError("Payment proof must be 5 MB or smaller.");
    setBusy(true);
    try {
      await subscriptionsApi.submitPayment(
        {
          planId: selection.planId,
          billingCycle: selection.cycle,
          paymentReference: reference.trim(),
          paymentDate: date,
          proof: file,
        },
        { idempotencyKey: idempotencyKey.current },
      );
      setDone(true);
      sessionStorage.removeItem("grillq:payment-selection");
    } catch (caught) {
      setError(
        (caught as ApiError).message ||
          "Payment proof could not be submitted. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  if (done)
    return (
      <SaasFlowShell
        className="max-w-xl"
        icon={<FileCheck2 className="h-8 w-8 text-success" />}
        title="Proof submitted"
        subtitle="A platform administrator will verify your payment. Operational access resumes after approval."
      >
        <Button
          fullWidth
          size="lg"
          onClick={() => navigate("/subscription-required")}
        >
          View subscription status
        </Button>
      </SaasFlowShell>
    );

  return (
    <SaasFlowShell
      icon={<UploadCloud className="h-7 w-7" />}
      title={t("saas.paymentTitle")}
      subtitle={t("saas.paymentBody")}
    >
      {loading ? (
        <div className="flex min-h-48 items-center justify-center gap-2 text-muted-foreground">
          <LoaderCircle className="h-5 w-5 animate-spin text-primary" />
          Loading secure payment instructions...
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
          <section>
            <h2 className="text-lg font-semibold text-foreground">
              Bank transfer details
            </h2>
            {banks.length === 0 && (
              <Alert variant="warning" className="mt-4">
                Payment instructions are being configured. Contact GrillQ
                support before transferring funds.
              </Alert>
            )}
            <div className="mt-4 space-y-3">
              {banks.map((bank) => (
                <div
                  key={bank.id}
                  className="rounded-xl border border-border bg-muted/20 p-4"
                >
                  <Building2 className="h-5 w-5 text-primary" />
                  <div className="mt-2 font-semibold">{bank.bankName}</div>
                  <div className="mt-1 text-sm text-muted-foreground">
                    {bank.accountName}
                    <br />
                    <span className="font-mono font-semibold text-foreground">
                      {bank.accountNumber}
                    </span>
                    {bank.branchName && (
                      <>
                        <br />
                        {bank.branchName}
                      </>
                    )}
                  </div>
                  {bank.instructions && (
                    <p className="mt-3 text-xs text-muted-foreground">
                      {bank.instructions}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-xl border border-border p-5">
            <div className="rounded-lg bg-primary/5 p-4">
              <div className="font-semibold">
                {plan?.name || "Selected plan"}
              </div>
              <div className="text-sm text-muted-foreground">
                {selection.cycle
                  ? selection.cycle === "ANNUAL"
                    ? "Annual"
                    : "Monthly"
                  : "No billing cycle selected"}{" "}
                · {plan?.currency || "TZS"}{" "}
                {Number(price || 0).toLocaleString("en-TZ")}
              </div>
            </div>

            {!selection.planId && (
              <Alert variant="warning" className="mt-4">
                No subscription plan is selected. Return to the plan page before
                uploading proof.
              </Alert>
            )}
            {error && (
              <Alert variant="error" className="mt-4">
                {error}
              </Alert>
            )}

            <form onSubmit={submit} className="mt-5 space-y-4">
              <Input
                label="Payment reference"
                value={reference}
                onChange={(event) => setReference(event.target.value)}
                required
                maxLength={100}
                autoComplete="off"
              />
              <Input
                label="Payment date"
                type="date"
                value={date}
                max={new Date().toISOString().slice(0, 10)}
                onChange={(event) => setDate(event.target.value)}
                required
              />
              <label className="block cursor-pointer rounded-xl border-2 border-dashed border-border p-6 text-center transition-colors hover:border-primary">
                <UploadCloud className="mx-auto h-8 w-8 text-primary" />
                <span className="mt-2 block break-all text-sm font-medium">
                  {file?.name || "Choose JPG, PNG or PDF proof"}
                </span>
                <span className="text-xs text-muted-foreground">
                  Maximum 5 MB
                </span>
                <input
                  className="sr-only"
                  type="file"
                  accept="image/jpeg,image/png,application/pdf"
                  onChange={(event) => {
                    setError(null);
                    setFile(event.target.files?.[0] || null);
                  }}
                  required
                />
              </label>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <ShieldCheck className="h-4 w-4 shrink-0 text-primary" />
                Your proof is sent through the authenticated API and validated
                again by the server.
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Button
                  variant="outline"
                  size="lg"
                  onClick={() => navigate("/subscription-required")}
                >
                  Back to plans
                </Button>
                <Button
                  type="submit"
                  size="lg"
                  isLoading={busy}
                  disabled={banks.length === 0 || !selection.planId}
                >
                  Submit securely
                </Button>
              </div>
            </form>
          </section>
        </div>
      )}
    </SaasFlowShell>
  );
}

export default PaymentProofPage;
