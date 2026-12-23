import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { AutoNumberInput } from "@/features/settings/components/AutoNumberInput";
import type { Supplier, SupplierInput } from "../suppliers.types";
const empty: SupplierInput = {
  code: "",
  name: "",
  paymentTermsDays: 0,
  creditLimit: 0,
};
export function SupplierForm({
  supplier,
  onSubmit,
  onCancel,
  isSubmitting,
}: {
  supplier?: Supplier | null;
  onSubmit: (value: SupplierInput) => void;
  onCancel: () => void;
  isSubmitting?: boolean;
}) {
  const [v, setV] = useState<SupplierInput>(empty);
  useEffect(
    () =>
      setV(
        supplier
          ? {
              code: supplier.code,
              name: supplier.name,
              contactPerson: supplier.contactPerson,
              phone: supplier.phone,
              email: supplier.email,
              tin: supplier.tin,
              vrn: supplier.vrn,
              address: supplier.address,
              city: supplier.city,
              region: supplier.region,
              paymentTermsDays: supplier.paymentTermsDays ?? 0,
              creditLimit: supplier.creditLimit ?? 0,
              notes: supplier.notes,
            }
          : empty,
      ),
    [supplier],
  );
  const field =
    (key: keyof SupplierInput) => (e: React.ChangeEvent<HTMLInputElement>) =>
      setV((x) => ({
        ...x,
        [key]:
          e.target.type === "number" ? Number(e.target.value) : e.target.value,
      }));
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(v);
      }}
      className="space-y-4"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <AutoNumberInput
          label="Supplier code"
          documentType="SUPPLIER"
          editing={!!supplier}
          required
          value={v.code}
          onValueChange={(code) => setV((current) => ({ ...current, code }))}
        />
        <Input
          label="Supplier name"
          required
          value={v.name}
          onChange={field("name")}
        />
        <Input
          label="Contact person"
          value={v.contactPerson ?? ""}
          onChange={field("contactPerson")}
        />
        <Input label="Phone" value={v.phone ?? ""} onChange={field("phone")} />
        <Input
          label="Email"
          type="email"
          value={v.email ?? ""}
          onChange={field("email")}
        />
        <Input label="TIN" value={v.tin ?? ""} onChange={field("tin")} />
        <Input label="VRN" value={v.vrn ?? ""} onChange={field("vrn")} />
        <Input
          label="Payment terms (days)"
          type="number"
          min="0"
          value={v.paymentTermsDays ?? 0}
          onChange={field("paymentTermsDays")}
        />
        <Input
          label="Credit limit"
          type="number"
          min="0"
          step="0.01"
          value={v.creditLimit ?? 0}
          onChange={field("creditLimit")}
        />
        <Input label="City" value={v.city ?? ""} onChange={field("city")} />
        <Input
          label="Region"
          value={v.region ?? ""}
          onChange={field("region")}
        />
        <Input
          label="Address"
          value={v.address ?? ""}
          onChange={field("address")}
        />
      </div>
      <Input label="Notes" value={v.notes ?? ""} onChange={field("notes")} />
      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" isLoading={isSubmitting}>
          {supplier ? "Save changes" : "Create supplier"}
        </Button>
      </div>
    </form>
  );
}
