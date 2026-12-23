import { createId } from "@/lib/random-id";
import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import { PageHeader } from "@/components/common/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { formatCurrency } from "@/utils/currency";
import { shiftsApi } from "../api/shifts.api";
import { shiftsKeys } from "../api/shifts.keys";
import { useToast } from "@/components/ui/Toast";
import { Alert } from "@/components/ui/Alert";
import type { ApiError } from "@/types/api.types";
import {
  isValidShiftCounts,
  ShiftClosingCounts,
} from "../components/ShiftClosingCounts";
export default function CloseShiftPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const client = useQueryClient();
  const { showToast } = useToast();
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState("");
  const key = useRef(createId());
  const shift = useQuery({
    queryKey: shiftsKeys.detail(id),
    queryFn: ({ signal }) => shiftsApi.get(id, { signal }),
    enabled: !!id,
    retry: false,
    staleTime: 0,
  });
  const preview = useQuery({
    queryKey: shiftsKeys.preview(id),
    queryFn: ({ signal }) => shiftsApi.preview(id, { signal }),
    enabled: !!id && shift.data?.data.status === "OPEN",
    retry: false,
  });
  const data = preview.data?.data;
  const valid = isValidShiftCounts(data?.paymentSummaries ?? [], counts);
  const mutation = useMutation({
    mutationFn: () =>
      shiftsApi.close(
        id,
        {
          paymentCounts: (data?.paymentSummaries ?? []).map((item) => ({
            paymentMethodId: item.payment_method_id,
            countedAmount: Number(counts[item.payment_method_id]),
          })),
          closingNotes: notes.trim() || undefined,
        },
        { idempotencyKey: key.current },
      ),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: shiftsKeys.all });
      showToast("Shift closed and counts saved.", "success");
      navigate("/shifts");
    },
    onError: (error: ApiError) =>
      showToast(error.message || "Unable to close shift.", "error"),
  });
  if (
    shift.isFetching ||
    (shift.data?.data.status === "OPEN" && preview.isPending)
  )
    return <LoadingScreen text="Calculating expected amounts..." />;
  return (
    <section className="mx-auto max-w-2xl space-y-5 pb-10">
      <PageHeader
        back
        title="Close Shift"
        subtitle="Count the cash in your drawer and confirm each payment method."
      />
      {shift.isError ? (
        <Alert variant="error" title="Shift unavailable">
          {(shift.error as ApiError).message}
        </Alert>
      ) : shift.data?.data.status !== "OPEN" ? (
        <Alert variant="warning" title="Shift already closed">
          This shift cannot be closed again. View its closing details on the
          Shifts page.
        </Alert>
      ) : preview.isError || !data ? (
        <Alert variant="error" title="Closing preview unavailable">
          {(preview.error as ApiError | null)?.message ||
            "Refresh and try again."}
        </Alert>
      ) : (
        <Card>
          <form
            className="space-y-5"
            onSubmit={(event) => {
              event.preventDefault();
              if (valid && !mutation.isPending) mutation.mutate();
            }}
          >
            <div className="rounded-xl bg-surface-secondary p-4">
              <p className="text-xs text-muted-foreground">Expected cash</p>
              <p className="text-2xl font-bold">
                {formatCurrency(Number(data.expectedCash))}
              </p>
            </div>
            <ShiftClosingCounts
              summaries={data.paymentSummaries}
              counts={counts}
              setCounts={setCounts}
            />
            <Input
              label="Closing notes (optional)"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
            <Button
              size="lg"
              className="w-full"
              disabled={mutation.isPending || !valid}
              type="submit"
            >
              {mutation.isPending ? "Closing..." : "Close Shift"}
            </Button>
          </form>
        </Card>
      )}
    </section>
  );
}
