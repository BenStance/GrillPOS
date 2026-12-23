import { useEffect, useState } from "react";
import { ImagePlus, Save, X } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { AutoNumberInput } from "@/features/settings/components/AutoNumberInput";
import type {
  ItemNature,
  Product,
  ProductCategory,
  ProductInput,
  ProductType,
  UnitOfMeasure,
} from "../products.types";
import { ProductImage } from "./ProductImage";

type Draft = {
  categoryId: string;
  baseUnitId: string;
  sku: string;
  barcode: string;
  name: string;
  description: string;
  productType: ProductType;
  itemNature: ItemNature;
  trackInventory: boolean;
  allowNegativeStock: boolean;
  minimumStock: string;
  standardCost: string;
  isActive: boolean;
};
const empty: Draft = {
  categoryId: "",
  baseUnitId: "",
  sku: "",
  barcode: "",
  name: "",
  description: "",
  productType: "INVENTORY",
  itemNature: "OTHER",
  trackInventory: true,
  allowNegativeStock: false,
  minimumStock: "0",
  standardCost: "0",
  isActive: true,
};
const toDraft = (product?: Product): Draft =>
  product
    ? {
        categoryId: product.categoryId,
        baseUnitId: product.baseUnitId,
        sku: product.sku,
        barcode: product.barcode ?? "",
        name: product.name,
        description: product.description ?? "",
        productType: product.productType,
        itemNature: product.itemNature,
        trackInventory: product.trackInventory,
        allowNegativeStock: product.allowNegativeStock,
        minimumStock: product.minimumStock,
        standardCost: product.standardCost,
        isActive: product.isActive,
      }
    : empty;

export function ProductForm({
  product,
  categories,
  units,
  submitting,
  error,
  onCancel,
  onSubmit,
}: {
  product?: Product;
  categories: ProductCategory[];
  units: UnitOfMeasure[];
  submitting: boolean;
  error?: string;
  onCancel: () => void;
  onSubmit: (payload: ProductInput, image?: File) => void;
}) {
  const [draft, setDraft] = useState<Draft>(() => toDraft(product));
  const [image, setImage] = useState<File>();
  const [preview, setPreview] = useState<string>();
  const [imageError, setImageError] = useState("");
  useEffect(() => setDraft(toDraft(product)), [product]);
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));
  const chooseImage = (file?: File) => {
    setImageError("");
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
      return setImageError("Choose a JPG, PNG or WebP image.");
    if (file.size > 4 * 1024 * 1024)
      return setImageError("The image must be 4 MB or smaller.");
    if (preview) URL.revokeObjectURL(preview);
    setImage(file);
    setPreview(URL.createObjectURL(file));
  };
  const valid =
    draft.name.trim() &&
    draft.sku.trim() &&
    draft.categoryId &&
    draft.baseUnitId &&
    Number(draft.minimumStock || 0) >= 0 &&
    Number(draft.standardCost || 0) >= 0;
  const submit = () =>
    onSubmit(
      {
        ...draft,
        sku: draft.sku.trim(),
        name: draft.name.trim(),
        barcode: draft.barcode.trim() || undefined,
        description: draft.description.trim() || undefined,
        minimumStock: draft.minimumStock || "0",
        standardCost: draft.standardCost || "0",
        trackInventory:
          draft.productType === "SERVICE" ? false : draft.trackInventory,
        allowNegativeStock:
          draft.productType === "SERVICE" ? false : draft.allowNegativeStock,
      },
      image,
    );
  return (
    <div className="space-y-5">
      {error && (
        <Alert variant="error" title="Product could not be saved">
          {error}
        </Alert>
      )}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-5">
          <Card>
            <h2 className="mb-4 text-base font-bold">Product identity</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Product name"
                required
                value={draft.name}
                onChange={(e) => set("name", e.target.value)}
                placeholder="e.g. Kilimanjaro Lager 500ml"
              />
              <AutoNumberInput
                label="SKU"
                documentType="PRODUCT"
                editing={!!product}
                required
                value={draft.sku}
                onValueChange={(value) => set("sku", value.toUpperCase())}
                placeholder="BEV-KILI-500"
              />
              <Input
                label="Barcode"
                value={draft.barcode}
                onChange={(e) => set("barcode", e.target.value)}
                placeholder="Optional barcode"
              />
              <Select
                label="Product type"
                value={draft.productType}
                onChange={(value) => {
                  const next = value as ProductType;
                  setDraft((current) => ({
                    ...current,
                    productType: next,
                    trackInventory:
                      next === "SERVICE" ? false : current.trackInventory,
                    allowNegativeStock:
                      next === "SERVICE" ? false : current.allowNegativeStock,
                  }));
                }}
                options={[
                  "INVENTORY",
                  "INGREDIENT",
                  "FINISHED_GOOD",
                  "SERVICE",
                ]}
              />
              <Select
                label="Item nature"
                value={draft.itemNature}
                onChange={(value) => set("itemNature", value as ItemNature)}
                options={["BEVERAGE", "FOOD", "MEAT", "OTHER"]}
              />
              <Select
                label="Category"
                value={draft.categoryId}
                onChange={(value) => set("categoryId", value)}
                options={categories
                  .filter((item) => item.isActive)
                  .map((item) => ({ value: item.id, label: item.name }))}
              />
              <Select
                label="Base unit"
                value={draft.baseUnitId}
                onChange={(value) => set("baseUnitId", value)}
                options={units
                  .filter((item) => item.isActive)
                  .map((item) => ({
                    value: item.id,
                    label: `${item.name} (${item.symbol})`,
                  }))}
              />
            </div>
            <label className="mt-4 block">
              <span className="mb-1.5 block text-sm font-medium">
                Description
              </span>
              <textarea
                value={draft.description}
                onChange={(e) => set("description", e.target.value)}
                rows={4}
                className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary"
              />
            </label>
          </Card>
          <Card>
            <h2 className="mb-4 text-base font-bold">Inventory and costing</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Minimum stock"
                type="number"
                min="0"
                step="0.0001"
                value={draft.minimumStock}
                onChange={(e) => set("minimumStock", e.target.value)}
                disabled={draft.productType === "SERVICE"}
              />
              <Input
                label="Standard cost (TZS)"
                type="number"
                min="0"
                step="0.01"
                value={draft.standardCost}
                onChange={(e) => set("standardCost", e.target.value)}
              />
              <Toggle
                label="Track inventory"
                description="Maintain stock balances and movements."
                checked={draft.trackInventory}
                disabled={draft.productType === "SERVICE"}
                onChange={(value) => set("trackInventory", value)}
              />
              <Toggle
                label="Allow negative stock"
                description="Permit operations when recorded balance is insufficient."
                checked={draft.allowNegativeStock}
                disabled={
                  !draft.trackInventory || draft.productType === "SERVICE"
                }
                onChange={(value) => set("allowNegativeStock", value)}
              />
              <Toggle
                label="Active product"
                description="Available for current operations."
                checked={draft.isActive}
                onChange={(value) => set("isActive", value)}
              />
            </div>
          </Card>
        </div>
        <Card className="h-fit">
          <h2 className="mb-4 text-base font-bold">Product image</h2>
          <div className="aspect-square overflow-hidden rounded-2xl border-2 border-dashed border-border bg-surface-secondary">
            <ProductImage
              productId={product?.id}
              imageUrl={product?.imageUrl}
              previewUrl={preview}
              className="h-full w-full"
            />
          </div>
          <label className="mt-4 flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-border px-4 py-3 text-sm font-semibold transition hover:border-primary hover:bg-primary/5">
            <ImagePlus className="h-4 w-4" />
            {image
              ? "Change image"
              : product?.imageUrl
                ? "Replace image"
                : "Choose image"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => chooseImage(e.target.files?.[0])}
            />
          </label>
          {image && (
            <div className="mt-2 flex items-center justify-between rounded-lg bg-surface-secondary p-2 text-xs">
              <span className="truncate">{image.name}</span>
              <button
                onClick={() => {
                  setImage(undefined);
                  setPreview(undefined);
                }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
          {imageError && (
            <p className="mt-2 text-xs text-destructive">{imageError}</p>
          )}
          <p className="mt-3 text-xs text-muted-foreground">
            JPG, PNG or WebP, maximum 4 MB. Stored privately.
          </p>
        </Card>
      </div>
      <div className="sticky bottom-3 flex justify-end gap-2 rounded-xl border border-border bg-card/95 p-3 shadow-lg backdrop-blur">
        <Button variant="outline" onClick={onCancel} disabled={submitting}>
          Cancel
        </Button>
        <Button
          onClick={submit}
          disabled={!valid || !!imageError}
          isLoading={submitting}
        >
          <Save className="h-4 w-4" />
          {product ? "Save Changes" : "Create Product"}
        </Button>
      </div>
    </div>
  );
}
function Select({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<string | { value: string; label: string }>;
}) {
  return (
    <label className="space-y-1.5">
      <span className="block text-sm font-medium">
        {label}
        <span className="ml-1 text-destructive">*</span>
      </span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm"
      >
        <option value="">Select {label.toLowerCase()}</option>
        {options.map((item) => {
          const o =
            typeof item === "string"
              ? { value: item, label: item.replaceAll("_", " ") }
              : item;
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
function Toggle({
  label,
  description,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label
      className={`flex items-start gap-3 rounded-xl border border-border p-3 ${disabled ? "opacity-50" : "cursor-pointer"}`}
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 h-4 w-4 accent-primary"
      />
      <span>
        <span className="block text-sm font-semibold">{label}</span>
        <span className="block text-xs text-muted-foreground">
          {description}
        </span>
      </span>
    </label>
  );
}
