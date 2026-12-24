import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Alert } from "@/components/ui/Alert";
import { NumberSeriesPreview } from "@/features/settings/components/AutoNumberInput";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useAuth } from "@/hooks/useAuth";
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
  const { branch } = useAuth();
  const [params] = useSearchParams();
  const [selectedBranch, setSelectedBranch] = useState(params.get("branchId") ?? "");
  const branchId = selectedBranch || branch?.id || lookup.branches[0]?.id || "";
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
      <NumberSeriesPreview
        documentType="STOCK_COUNT"
        branchId={
          lookup.locations.find((item) => item.id === location)?.branchId
        }
      />
      <div className="grid gap-4 md:grid-cols-2">
        <SelectField
          label="Branch"
          value={branchId}
          onChange={(value) => {
            setSelectedBranch(value);
            setLocation("");
          }}
          options={lookup.branches.map((item) => ({
            value: item.id,
            label: item.name,
          }))}
          required
        />
        <SelectField
          label="Stock location"
          value={location}
          onChange={setLocation}
          options={locationOptions(
            lookup.locations.filter((item) => item.branchId === branchId),
            lookup.branches,
          )}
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
