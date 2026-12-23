import { useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { NumberSeriesPreview } from "@/features/settings/components/AutoNumberInput";
import type { AdjustmentInput, InventoryLineInput } from "../inventory.types";
import {
  LineEditor,
  SelectField,
  locationOptions,
  useInventoryLookups,
} from "./InventoryFields";
export function AdjustmentForm({
  onSubmit,
  pending,
}: {
  onSubmit: (payload: AdjustmentInput) => void;
  pending?: boolean;
}) {
  const lookup = useInventoryLookups();
  const [location, setLocation] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<InventoryLineInput[]>([
    { productId: "", unitId: "", quantity: 0 },
  ]);
  const valid =
    location &&
    reason.trim() &&
    lines.length > 0 &&
    lines.every((x) => x.productId && x.unitId && x.quantity !== 0) &&
    new Set(lines.map((x) => `${x.productId}:${x.unitId}`)).size ===
      lines.length;
  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid)
          onSubmit({
            stockLocationId: location,
            documentDate: date,
            reason: reason.trim(),
            notes: notes.trim() || undefined,
            lines,
          });
      }}
    >
      <Alert variant="info" title="Controlled correction">
        Saving creates a draft only. Stock changes after approval and authorised
        posting.
      </Alert>
      <NumberSeriesPreview documentType="STOCK_ADJUSTMENT" branchId={lookup.locations.find((item) => item.id === location)?.branchId} />
      <div className="grid gap-4 md:grid-cols-2">
        <SelectField
          label="Stock location"
          value={location}
          onChange={setLocation}
          options={locationOptions(lookup.locations, lookup.branches)}
          required
        />
        <Input
          label="Document date"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          required
        />
        <Input
          label="Reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="e.g. Receiving correction"
          required
        />
        <Input
          label="Notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>
      <LineEditor
        lines={lines}
        onChange={setLines}
        products={lookup.products}
        units={lookup.units}
        signed
      />
      <div className="flex justify-end">
        <Button type="submit" disabled={!valid || pending || lookup.isLoading}>
          {pending ? "Saving…" : "Save Draft"}
        </Button>
      </div>
    </form>
  );
}
