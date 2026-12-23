import { useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { NumberSeriesPreview } from "@/features/settings/components/AutoNumberInput";
import type { InventoryLineInput, TransferInput } from "../inventory.types";
import {
  LineEditor,
  SelectField,
  locationOptions,
  useInventoryLookups,
} from "./InventoryFields";
export function TransferForm({
  onSubmit,
  pending,
}: {
  onSubmit: (payload: TransferInput) => void;
  pending?: boolean;
}) {
  const lookup = useInventoryLookups();
  const [source, setSource] = useState("");
  const [destination, setDestination] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<InventoryLineInput[]>([
    { productId: "", unitId: "", quantity: 1 },
  ]);
  const options = locationOptions(lookup.locations, lookup.branches);
  const valid =
    source &&
    destination &&
    source !== destination &&
    lines.every((x) => x.productId && x.unitId && x.quantity > 0);
  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid)
          onSubmit({
            sourceLocationId: source,
            destinationLocationId: destination,
            transferDate: date,
            notes: notes || undefined,
            lines,
          });
      }}
    >
      <Alert variant="info" title="Staged stock movement">
        The draft does not move stock. Dispatch reduces the source; receipt adds
        it to the destination.
      </Alert>
      <NumberSeriesPreview documentType="STOCK_TRANSFER" branchId={lookup.locations.find((item) => item.id === source)?.branchId} />
      <div className="grid gap-4 md:grid-cols-2">
        <SelectField
          label="Source location"
          value={source}
          onChange={setSource}
          options={options.filter((x) => x.value !== destination)}
          required
        />
        <SelectField
          label="Destination location"
          value={destination}
          onChange={setDestination}
          options={options.filter((x) => x.value !== source)}
          required
        />
        <Input
          label="Transfer date"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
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
      />
      <div className="flex justify-end">
        <Button type="submit" disabled={!valid || pending || lookup.isLoading}>
          {pending ? "Saving…" : "Save Transfer Draft"}
        </Button>
      </div>
    </form>
  );
}
