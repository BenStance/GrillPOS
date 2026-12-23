import { AreaChart } from "@/features/platform/components/charts/AreaChart";
import type { ChartResult } from "../api/dashboard.api";
export function SalesTrendChart({ data }: { data?: ChartResult }) { return <AreaChart height={240} labels={data?.labels ?? []} data={data?.datasets.find((set) => set.key === "revenue")?.data ?? []} gradientId="sales-trend-owner" />; }
