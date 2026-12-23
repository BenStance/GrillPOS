import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { PageHeader } from "@/components/common/PageHeader";
import { Card } from "@/components/ui/Card";
import { useAuth } from "@/hooks/useAuth";
import { shiftsApi } from "../api/shifts.api";
import { shiftsKeys } from "../api/shifts.keys";
import { OpenShiftForm } from "../components/OpenShiftForm";
import { useToast } from "@/components/ui/Toast";
export default function OpenShiftPage() {
  const { branch } = useAuth(); const navigate = useNavigate(); const queryClient = useQueryClient(); const { showToast } = useToast();
  const mutation = useMutation({ mutationFn: (openingFloat: number) => shiftsApi.open({ openingFloat }), onSuccess: () => { void queryClient.invalidateQueries({ queryKey: shiftsKeys.all }); showToast("Shift opened successfully", "success"); navigate("/pos"); }, onError: (error: Error) => showToast(error.message, "error") });
  return <section className="mx-auto max-w-xl"><PageHeader title="Open Shift" subtitle="Start your register before recording sales." /><Card><OpenShiftForm branchName={branch?.name ?? "Current branch"} submitting={mutation.isPending} onSubmit={(value) => mutation.mutate(value)} /></Card></section>;
}
