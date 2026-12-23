import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import type { CashMovementType } from "../shifts.types";
export function CashMovementForm({ submitting, onSubmit }: { submitting?: boolean; onSubmit: (value: { movementType: CashMovementType; amount: number; reason: string }) => void }) {
  const [type, setType] = useState<CashMovementType>("CASH_IN"); const [amount, setAmount] = useState(""); const [reason, setReason] = useState("");
  return <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); onSubmit({ movementType: type, amount: Number(amount), reason: reason.trim() }); }}><div className="grid grid-cols-2 gap-2">{(["CASH_IN", "CASH_OUT"] as const).map((item) => <button type="button" key={item} onClick={() => setType(item)} className={`rounded-xl border p-4 text-sm font-semibold ${type === item ? "border-primary bg-primary/10 text-primary" : "border-border bg-card"}`}>{item === "CASH_IN" ? "Add Cash" : "Remove Cash"}</button>)}</div><Input label="Amount" type="number" min="0.01" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} required /><Input label="Reason" value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Example: Purchase of ice" required /><Button className="w-full" size="lg" type="submit" disabled={Number(amount) <= 0 || !reason.trim() || submitting}>{submitting ? "Saving..." : type === "CASH_IN" ? "Add Cash" : "Remove Cash"}</Button></form>;
}
