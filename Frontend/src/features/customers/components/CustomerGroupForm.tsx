import { useEffect, useState, type FormEvent } from "react";
import { Input } from "@/components/ui/Input";
import { AutoNumberInput } from "@/features/settings/components/AutoNumberInput";
import { Button } from "@/components/ui/Button";
import type { CustomerGroup, CustomerGroupPayload } from "../customers.types";

export function CustomerGroupForm({ group, priceLists = [], pending, onCancel, onSubmit }: {
  group?: CustomerGroup | null;
  priceLists?: Array<{ id: string; name: string; isActive: boolean }>;
  pending?: boolean;
  onCancel: () => void;
  onSubmit: (payload: CustomerGroupPayload) => void;
}) {
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [discount, setDiscount] = useState("0");
  const [allowCredit, setAllowCredit] = useState(false);
  const [creditLimit, setCreditLimit] = useState("0");
  const [priceListId, setPriceListId] = useState("");

  useEffect(() => {
    setCode(group?.code ?? "");
    setName(group?.name ?? "");
    setDescription(group?.description ?? "");
    setDiscount(String(group?.default_discount_percentage ?? 0));
    setAllowCredit(group?.allow_credit ?? false);
    setCreditLimit(String(group?.default_credit_limit ?? 0));
    setPriceListId(group?.price_list_id ?? "");
  }, [group]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit({
      code: code.trim().toUpperCase(),
      name: name.trim(),
      description: description.trim() || undefined,
      priceListId: priceListId || undefined,
      defaultDiscountPercentage: Number(discount),
      allowCredit,
      defaultCreditLimit: allowCredit ? Number(creditLimit) : 0,
    });
  };

  return <form onSubmit={submit} className="space-y-5">
    <div className="grid gap-4 sm:grid-cols-2">
      <AutoNumberInput label="Group code" documentType="CUSTOMER_GROUP" editing={!!group} value={code} onValueChange={setCode} required maxLength={50} placeholder="e.g. CORPORATE" />
      <Input label="Group name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={150} placeholder="e.g. Corporate customers" />
    </div>
    <label className="block space-y-1.5"><span className="text-sm font-medium text-foreground">Price list</span><select value={priceListId} onChange={(e) => setPriceListId(e.target.value)} className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-foreground"><option value="">Use standard pricing</option>{priceLists.filter((list) => list.isActive).map((list) => <option key={list.id} value={list.id}>{list.name}</option>)}</select></label>
    <label className="block space-y-1.5">
      <span className="text-sm font-medium text-foreground">Description</span>
      <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} maxLength={500} className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary" placeholder="Who belongs to this group?" />
    </label>
    <div className="grid gap-4 sm:grid-cols-2">
      <Input label="Default discount (%)" type="number" min="0" max="100" step="0.01" value={discount} onChange={(e) => setDiscount(e.target.value)} required />
      <Input label="Credit limit (TZS)" type="number" min="0" step="1" value={creditLimit} onChange={(e) => setCreditLimit(e.target.value)} disabled={!allowCredit} required={allowCredit} />
    </div>
    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-surface-secondary/40 p-4">
      <input type="checkbox" checked={allowCredit} onChange={(e) => setAllowCredit(e.target.checked)} className="mt-1 h-4 w-4 accent-primary" />
      <span><span className="block text-sm font-semibold text-foreground">Allow customer credit</span><span className="block text-xs text-muted-foreground">Orders for members of this group may be sold on account up to the configured limit.</span></span>
    </label>
    <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
      <Button variant="outline" onClick={onCancel} disabled={pending}>Cancel</Button>
      <Button type="submit" isLoading={pending} disabled={!code.trim() || !name.trim() || Number(discount) < 0 || Number(discount) > 100}>{group ? "Save Changes" : "Create Group"}</Button>
    </div>
  </form>;
}

export default CustomerGroupForm;
