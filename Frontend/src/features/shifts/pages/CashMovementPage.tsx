import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import { PageHeader } from "@/components/common/PageHeader";
import { Card } from "@/components/ui/Card";
import { CashMovementForm } from "../components/CashMovementForm";
import { shiftsApi } from "../api/shifts.api";
import { shiftsKeys } from "../api/shifts.keys";
import { useToast } from "@/components/ui/Toast";
export default function CashMovementPage() {
  const { id = "" } = useParams(); const navigate = useNavigate(); const client = useQueryClient(); const { showToast } = useToast();
  const mutation = useMutation({ mutationFn: (payload: Parameters<typeof shiftsApi.movement>[1]) => shiftsApi.movement(id, payload), onSuccess: () => { void client.invalidateQueries({ queryKey: shiftsKeys.detail(id) }); showToast("Cash movement recorded", "success"); navigate(`/shifts/${id}`); }, onError: (error: Error) => showToast(error.message, "error") });
  return <section className="mx-auto max-w-xl"><PageHeader back title="Cash Movement" subtitle="Record cash added to or removed from this register." /><Card><CashMovementForm submitting={mutation.isPending} onSubmit={(payload) => mutation.mutate(payload)} /></Card></section>;
}
