import type { BranchPerformance } from "../api/dashboard.api";
import { formatCurrency } from "@/utils/currency";
export function BranchPerformanceTable({ data }: { data?: BranchPerformance }) { return <div className="divide-y divide-border">{(data?.items ?? []).map((item) => <div key={item.branchId} className="flex items-center justify-between py-3 text-sm"><span className="font-medium">{item.name}</span><span className="font-semibold text-primary">{formatCurrency(item.revenue)}</span></div>)}</div>; }
