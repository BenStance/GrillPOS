import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { AutoNumberInput } from "@/features/settings/components/AutoNumberInput";
import type { Menu, MenuInput } from "../menus.types";

export function MenuForm({
  menu,
  busy,
  onCancel,
  onSubmit,
}: {
  menu?: Menu;
  busy: boolean;
  onCancel: () => void;
  onSubmit: (value: MenuInput) => void;
}) {
  const [code, setCode] = useState(menu?.code ?? "");
  const [name, setName] = useState(menu?.name ?? "");
  const [description, setDescription] = useState(menu?.description ?? "");
  const [startsAt, setStartsAt] = useState(menu?.startsAt?.slice(0, 16) ?? "");
  const [endsAt, setEndsAt] = useState(menu?.endsAt?.slice(0, 16) ?? "");
  const [isDefault, setIsDefault] = useState(menu?.isDefault ?? false);
  const [error, setError] = useState("");
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    if (!code.trim() || !name.trim())
      return setError("Code and name are required.");
    if (startsAt && endsAt && new Date(startsAt) >= new Date(endsAt))
      return setError("The end date must be later than the start date.");
    onSubmit({
      code: code.trim(),
      name: name.trim(),
      description: description.trim() || undefined,
      isDefault,
      startsAt: startsAt ? new Date(startsAt).toISOString() : undefined,
      endsAt: endsAt ? new Date(endsAt).toISOString() : undefined,
    });
  };
  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <AutoNumberInput
          label="Menu code"
          documentType="MENU"
          editing={!!menu}
          required
          maxLength={50}
          value={code}
          onValueChange={(next) => setCode(next.toUpperCase())}
          placeholder="DINNER"
        />
        <Input
          label="Menu name"
          required
          maxLength={200}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Dinner Menu"
        />
      </div>
      <label className="block space-y-1.5">
        <span className="text-sm font-medium text-foreground">Description</span>
        <textarea
          className="min-h-24 w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Available from"
          type="datetime-local"
          value={startsAt}
          onChange={(e) => setStartsAt(e.target.value)}
        />
        <Input
          label="Available until"
          type="datetime-local"
          value={endsAt}
          onChange={(e) => setEndsAt(e.target.value)}
        />
      </div>
      <label className="flex items-start gap-3 rounded-lg border border-border p-4">
        <input
          type="checkbox"
          className="mt-1 h-4 w-4 accent-primary"
          checked={isDefault}
          onChange={(e) => setIsDefault(e.target.checked)}
        />
        <span>
          <span className="block text-sm font-semibold">
            Set as default menu
          </span>
          <span className="text-xs text-muted-foreground">
            This replaces the current business default.
          </span>
        </span>
      </label>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
        <Button variant="outline" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" isLoading={busy}>
          Save Menu
        </Button>
      </div>
    </form>
  );
}
