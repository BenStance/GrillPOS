import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { PageHeader } from "@/components/common/PageHeader";
import { Card } from "@/components/ui/Card";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { formatCurrency } from "@/utils/currency";
import { shiftsApi } from "../api/shifts.api";
import { shiftsKeys } from "../api/shifts.keys";
export default function ShiftDetailsPage() {
  const { id = "" } = useParams(); const shift = useQuery({ queryKey: shiftsKeys.detail(id), queryFn: () => shiftsApi.get(id), enabled: !!id }); const movements = useQuery({ queryKey: shiftsKeys.movements(id), queryFn: () => shiftsApi.movements(id), enabled: !!id });
  if (shift.isPending) return <LoadingScreen text="Loading shift..." />; const data = shift.data?.data;
  return <section><PageHeader back title={data?.shift_number ?? "Shift"} subtitle={data?.status} /><div className="grid gap-4 sm:grid-cols-3"><Card><p className="text-xs text-muted-foreground">Opening cash</p><p className="text-xl font-bold">{formatCurrency(Number(data?.opening_float ?? 0))}</p></Card><Card><p className="text-xs text-muted-foreground">Expected cash</p><p className="text-xl font-bold">{formatCurrency(Number(data?.expected_cash ?? 0))}</p></Card><Card><p className="text-xs text-muted-foreground">Difference</p><p className="text-xl font-bold">{formatCurrency(Number(data?.cash_variance ?? 0))}</p></Card></div><Card className="mt-5"><h2 className="mb-3 font-bold">Cash movements</h2><div className="divide-y divide-border">{(movements.data?.data ?? []).map((item) => <div key={item.id} className="flex justify-between py-3"><div><p className="font-medium">{item.movement_type.replace("_", " ")}</p><p className="text-xs text-muted-foreground">{item.reason}</p></div><strong>{formatCurrency(Number(item.amount))}</strong></div>)}</div></Card></section>;
}
