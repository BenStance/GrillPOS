import { DonutChart } from "@/features/platform/components/charts/DonutChart";
import type { DashboardBreakdown } from "../api/dashboard.api";
export function PaymentMethodsChart({ data }: { data?: DashboardBreakdown }) { const items = data?.items ?? []; const total = items.reduce((sum, item) => sum + item.value, 0); return <DonutChart size={180} thickness={24} centerValue={Math.round(total).toLocaleString()} centerLabel="collected" items={items.map((item) => ({ label: item.label, value: item.value, percentage: total ? item.value / total * 100 : 0 }))} />; }
