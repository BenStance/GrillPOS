import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { AutoNumberInput } from "@/features/settings/components/AutoNumberInput";
import type {
  CategoryInput,
  CategoryType,
  ProductCategory,
} from "../products.types";
export function CategoryForm({
  category,
  categories,
  busy,
  onCancel,
  onSubmit,
}: {
  category?: ProductCategory;
  categories: ProductCategory[];
  busy: boolean;
  onCancel: () => void;
  onSubmit: (value: CategoryInput) => void;
}) {
  const [value, setValue] = useState<CategoryInput>({
    code: category?.code ?? "",
    name: category?.name ?? "",
    description: category?.description ?? "",
    parentId: category?.parentId ?? "",
    categoryType: category?.categoryType ?? "OTHER",
    displayOrder: category?.displayOrder ?? 0,
  });
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <AutoNumberInput
          label="Code"
          documentType="PRODUCT_CATEGORY"
          editing={!!category}
          required
          value={value.code}
          onValueChange={(code) => setValue((current) => ({ ...current, code: code.toUpperCase() }))}
        />
        <Input
          label="Name"
          required
          value={value.name}
          onChange={(e) => setValue({ ...value, name: e.target.value })}
        />
        <Field
          label="Category type"
          value={value.categoryType}
          onChange={(v) =>
            setValue({ ...value, categoryType: v as CategoryType })
          }
          options={[
            "BEVERAGE",
            "FOOD",
            "MEAT",
            "INGREDIENT",
            "CONSUMABLE",
            "OTHER",
          ]}
        />
        <Field
          label="Parent category"
          value={value.parentId ?? ""}
          onChange={(v) => setValue({ ...value, parentId: v || undefined })}
          options={categories
            .filter((x) => x.id !== category?.id)
            .map((x) => ({ value: x.id, label: x.name }))}
          optional
        />
        <Input
          label="Display order"
          type="number"
          min="0"
          value={value.displayOrder}
          onChange={(e) =>
            setValue({ ...value, displayOrder: Number(e.target.value) })
          }
        />
      </div>
      <label className="block">
        <span className="mb-1 block text-sm font-medium">Description</span>
        <textarea
          rows={3}
          value={value.description}
          onChange={(e) => setValue({ ...value, description: e.target.value })}
          className="w-full rounded-md border border-border bg-surface p-3 text-sm"
        />
      </label>
      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          isLoading={busy}
          disabled={!value.code || !value.name}
          onClick={() => onSubmit(value)}
        >
          Save Category
        </Button>
      </div>
    </div>
  );
}
function Field({
  label,
  value,
  onChange,
  options,
  optional,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: Array<string | { value: string; label: string }>;
  optional?: boolean;
}) {
  return (
    <label>
      <span className="mb-1 block text-sm font-medium">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm"
      >
        <option value="">
          {optional ? "None" : `Select ${label.toLowerCase()}`}
        </option>
        {options.map((x) => {
          const o =
            typeof x === "string"
              ? { value: x, label: x.replaceAll("_", " ") }
              : x;
          return (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          );
        })}
      </select>
    </label>
  );
}
