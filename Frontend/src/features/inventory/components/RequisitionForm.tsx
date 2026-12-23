import { useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { NumberSeriesPreview } from "@/features/settings/components/AutoNumberInput";
import type { InventoryLineInput, RequisitionInput } from "../inventory.types";
import {
  LineEditor,
  SelectField,
  locationOptions,
  useInventoryLookups,
} from "./InventoryFields";
export function RequisitionForm({
  onSubmit,
  pending,
}: {
  onSubmit: (payload: RequisitionInput) => void;
  pending?: boolean;
}) {
  const lookup = useInventoryLookups();
  const [requesting, setRequesting] = useState("");
  const [supplying, setSupplying] = useState("");
  const [date, setDate] = useState("");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<InventoryLineInput[]>([
    { productId: "", unitId: "", quantity: 1 },
  ]);
  const options = locationOptions(lookup.locations, lookup.branches);
  const valid =
    requesting &&
    supplying &&
    requesting !== supplying &&
    reason.trim() &&
    lines.every((x) => x.productId && x.unitId && x.quantity > 0);
  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid)
          onSubmit({
            requestingLocationId: requesting,
            supplyingLocationId: supplying,
            requiredDate: date || undefined,
            reason: reason.trim(),
            notes: notes || undefined,
            lines,
          });
      }}
    >
      <Alert variant="info" title="Request only">
        A requisition does not change stock. Fulfilment creates a linked
        transfer.
      </Alert>
      <NumberSeriesPreview documentType="STOCK_REQUISITION" branchId={lookup.locations.find((item) => item.id === requesting)?.branchId} />
      <div className="grid gap-4 md:grid-cols-2">
        <SelectField
          label="Requesting location"
          value={requesting}
          onChange={setRequesting}
          options={options.filter((x) => x.value !== supplying)}
          required
        />
        <SelectField
          label="Supplying location"
          value={supplying}
          onChange={setSupplying}
          options={options.filter((x) => x.value !== requesting)}
          required
        />
        <Input
          label="Required date"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
        <Input
          label="Reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          required
        />
        <Input
          label="Notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          containerClassName="md:col-span-2"
        />
      </div>
      <LineEditor
        lines={lines}
        onChange={setLines}
        products={lookup.products}
        units={lookup.units}
      />
      <div className="flex justify-end">
        <Button type="submit" disabled={!valid || pending || lookup.isLoading}>
          {pending ? "Saving…" : "Save Requisition Draft"}
        </Button>
      </div>
    </form>
  );
}
