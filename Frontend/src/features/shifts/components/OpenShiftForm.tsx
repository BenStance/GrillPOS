import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
export function OpenShiftForm({ branchName, submitting, onSubmit }: { branchName: string; submitting?: boolean; onSubmit: (openingFloat: number) => void }) {
  const [value, setValue] = useState(""); const amount = Number(value);
  return <form className="space-y-5" onSubmit={(event) => { event.preventDefault(); if (Number.isFinite(amount) && amount >= 0) onSubmit(amount); }}><div className="rounded-xl bg-primary/5 p-4"><p className="text-xs text-muted-foreground">Branch</p><p className="font-semibold text-foreground">{branchName}</p></div><Input label="Cash available when starting" type="number" min="0" step="100" value={value} onChange={(event) => setValue(event.target.value)} placeholder="0" required /><p className="text-xs text-muted-foreground">Count the cash in the register before accepting the first order.</p><Button type="submit" className="w-full" size="lg" disabled={!value || amount < 0 || submitting}>{submitting ? "Opening shift..." : "Open Shift"}</Button></form>;
}
