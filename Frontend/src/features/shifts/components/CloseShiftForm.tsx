import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { formatCurrency } from "@/utils/currency";
import type { ShiftPaymentSummary } from "../shifts.types";
export function CloseShiftForm({ summaries, submitting, onSubmit }: { summaries: ShiftPaymentSummary[]; submitting?: boolean; onSubmit: (counts: Array<{ paymentMethodId: string; countedAmount: number }>, notes?: string) => void }) {
  const [counts, setCounts] = useState<Record<string,string>>({}); const [notes, setNotes] = useState("");
  return <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); onSubmit(summaries.map((item) => ({ paymentMethodId: item.payment_method_id, countedAmount: Number(counts[item.payment_method_id] || 0) })), notes || undefined); }}>{summaries.map((item) => <Input key={item.payment_method_id} label={`${item.name} counted — expected ${formatCurrency(Number(item.expected_amount))}`} type="number" min="0" value={counts[item.payment_method_id] ?? ""} onChange={(event) => setCounts((current) => ({ ...current, [item.payment_method_id]: event.target.value }))} required />)}<Input label="Closing notes (optional)" value={notes} onChange={(event) => setNotes(event.target.value)} /><Button className="w-full" size="lg" type="submit" disabled={submitting || summaries.some((item) => !counts[item.payment_method_id])}>{submitting ? "Closing..." : "Close Shift"}</Button></form>;
}
