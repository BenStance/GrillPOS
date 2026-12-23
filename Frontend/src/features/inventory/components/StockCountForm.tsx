import { useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { NumberSeriesPreview } from "@/features/settings/components/AutoNumberInput";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import type { CountInput } from "../inventory.types";
import {
  SelectField,
  locationOptions,
  useInventoryLookups,
} from "./InventoryFields";
export function StockCountForm({
  onSubmit,
  pending,
}: {
  onSubmit: (payload: CountInput) => void;
  pending?: boolean;
}) {
  const lookup = useInventoryLookups();
  const [location, setLocation] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");
  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (location)
          onSubmit({
            stockLocationId: location,
            countDate: date,
            notes: notes || undefined,
          });
      }}
    >
      <Alert variant="info" title="Snapshot count">
        Starting a count snapshots every active stock-tracked product at this
        location. Uncounted products remain blank, not zero.
      </Alert>
      <NumberSeriesPreview documentType="STOCK_COUNT" branchId={lookup.locations.find((item) => item.id === location)?.branchId} />
      <div className="grid gap-4 md:grid-cols-2">
        <SelectField
          label="Stock location"
          value={location}
          onChange={setLocation}
          options={locationOptions(lookup.locations, lookup.branches)}
          required
        />
        <Input
          label="Count date"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          required
        />
        <Input
          label="Notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          containerClassName="md:col-span-2"
        />
      </div>
      <div className="flex justify-end">
        <Button
          type="submit"
          disabled={!location || pending || lookup.isLoading}
        >
          {pending ? "Starting…" : "Start Stock Count"}
        </Button>
      </div>
    </form>
  );
}
