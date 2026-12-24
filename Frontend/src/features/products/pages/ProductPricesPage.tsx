import { SortableTable } from "@/components/common/SortableTable";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DollarSign, Pencil, Plus, Tags } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { EmptyState } from "@/components/common/EmptyState";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { PageHeader } from "@/components/common/PageHeader";
import { Button, IconButton } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { AutoNumberInput } from "@/features/settings/components/AutoNumberInput";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/hooks/useAuth";
import { formatCurrency } from "@/utils/currency";
import { productsApi } from "../api/products.api";
import { productKeys } from "../api/products.keys";
import { unitsApi } from "../api/units.api";
import { PriceForm } from "../components/PriceForm";
import type {
  PriceList,
  PriceListInput,
  ProductPrice,
  ProductPriceInput,
} from "../products.types";
export default function ProductPricesPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const client = useQueryClient();
  const [params, setParams] = useSearchParams();
  const productId = params.get("product") ?? "";
  const [priceEditor, setPriceEditor] = useState<ProductPrice | "new" | null>(
    null,
  );
  const [listEditor, setListEditor] = useState<PriceList | "new" | null>(null);
  const products = useQuery({
    queryKey: productKeys.list({ limit: 100 }),
    queryFn: () => productsApi.list({ page: 1, limit: 100, isActive: true }),
  });
  const units = useQuery({
    queryKey: productKeys.units,
    queryFn: () => unitsApi.list(),
  });
  const lists = useQuery({
    queryKey: productKeys.priceLists,
    queryFn: () => productsApi.listPriceLists(),
  });
  const prices = useQuery({
    queryKey: productKeys.prices(productId),
    queryFn: () => productsApi.listPrices(productId),
    enabled: !!productId,
  });
  const items = products.data?.data.data ?? [];
  const product = items.find((x) => x.id === productId);
  const unitMap = new Map((units.data?.data ?? []).map((x) => [x.id, x]));
  const listMap = new Map((lists.data?.data ?? []).map((x) => [x.id, x]));
  const branchMap = new Map((user?.branches ?? []).map((x) => [x.id, x.name]));
  const savePrice = useMutation({
    mutationFn: (value: ProductPriceInput) =>
      priceEditor === "new"
        ? productsApi.createPrice(productId, value)
        : productsApi.updatePrice(
            productId,
            (priceEditor as ProductPrice).id,
            value,
          ),
    onSuccess: () => {
      showToast("Price saved", "success");
      setPriceEditor(null);
      void client.invalidateQueries({
        queryKey: productKeys.prices(productId),
      });
    },
    onError: (e: Error) => showToast(e.message, "error"),
  });
  const saveList = useMutation({
    mutationFn: (value: PriceListInput) =>
      listEditor === "new"
        ? productsApi.createPriceList(value)
        : productsApi.updatePriceList((listEditor as PriceList).id, value),
    onSuccess: () => {
      showToast("Price list saved", "success");
      setListEditor(null);
      void client.invalidateQueries({ queryKey: productKeys.priceLists });
    },
    onError: (e: Error) => showToast(e.message, "error"),
  });
  if (products.isLoading || units.isLoading || lists.isLoading)
    return <LoadingScreen text="Loading pricing workspace..." />;
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Product Prices"
        subtitle="Manage price lists, branch prices, units, tax treatment and effective periods."
        icon={<DollarSign className="h-6 w-6" />}
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => setListEditor("new")}
          >
            <Tags className="h-4 w-4" />
            New Price List
          </Button>
        }
      />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card>
          <label>
            <span className="mb-1.5 block text-sm font-medium">Product</span>
            <select
              value={productId}
              onChange={(e) =>
                setParams(e.target.value ? { product: e.target.value } : {})
              }
              className="h-11 w-full rounded-md border border-border bg-surface px-3"
            >
              <option value="">Select a product</option>
              {items.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name} · {x.sku}
                </option>
              ))}
            </select>
          </label>
        </Card>
        <Card>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs uppercase text-muted-foreground">
                Price lists
              </p>
              <p className="text-2xl font-bold">
                {lists.data?.data.length ?? 0}
              </p>
            </div>
            <Button
              size="xs"
              variant="outline"
              onClick={() => setListEditor("new")}
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </Button>
          </div>
        </Card>
      </div>
      {!product ? (
        <Card>
          <EmptyState
            title="Choose a product"
            description="Select a product to view and manage its selling prices."
          />
        </Card>
      ) : prices.isLoading ? (
        <LoadingScreen text="Loading prices..." />
      ) : (
        <>
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold">{product.name}</h2>
              <p className="text-sm text-muted-foreground">
                {prices.data?.data.length ?? 0} price records
              </p>
            </div>
            <Button size="sm" onClick={() => setPriceEditor("new")}>
              <Plus className="h-4 w-4" />
              Add Price
            </Button>
          </div>
          {!prices.data?.data.length ? (
            <Card>
              <EmptyState
                title="No prices configured"
                description="Add the first selling price before offering this product for sale."
                action={{
                  label: "Add Price",
                  onClick: () => setPriceEditor("new"),
                }}
              />
            </Card>
          ) : (
            <Card padding="none" className="overflow-hidden">
              <div className="overflow-x-auto">
                <SortableTable className="w-full min-w-[900px]">
                  <thead className="bg-surface-secondary text-left text-xs uppercase text-muted-foreground">
                    <tr>
                      <th className="px-5 py-3">Price list</th>
                      <th className="px-5 py-3">Branch</th>
                      <th className="px-5 py-3">Unit</th>
                      <th className="px-5 py-3 text-right">Price</th>
                      <th className="px-5 py-3">Tax</th>
                      <th className="px-5 py-3">Effective period</th>
                      <th className="px-5 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {prices.data.data.map((price) => (
                      <tr key={price.id}>
                        <td className="px-5 py-4 font-semibold">
                          {listMap.get(price.priceListId)?.name ?? "—"}
                        </td>
                        <td className="px-5 py-4 text-sm">
                          {price.branchId
                            ? (branchMap.get(price.branchId) ?? "Branch")
                            : "All branches"}
                        </td>
                        <td className="px-5 py-4 text-sm">
                          {unitMap.get(price.unitId)?.symbol ?? "—"}
                        </td>
                        <td className="px-5 py-4 text-right font-bold">
                          {formatCurrency(Number(price.sellingPrice))}
                        </td>
                        <td className="px-5 py-4 text-sm">
                          {price.taxInclusive ? "Inclusive" : "Exclusive"}
                        </td>
                        <td className="px-5 py-4 text-xs text-muted-foreground">
                          {period(price.startsAt, price.endsAt)}
                        </td>
                        <td className="px-5 py-4 text-right">
                          <IconButton
                            title="Edit"
                            onClick={() => setPriceEditor(price)}
                          >
                            <Pencil className="h-4 w-4" />
                          </IconButton>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </SortableTable>
              </div>
            </Card>
          )}
        </>
      )}
      <Card>
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-bold">Configured price lists</h2>
            <p className="text-sm text-muted-foreground">
              Default and promotional pricing structures.
            </p>
          </div>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {(lists.data?.data ?? []).map((list) => (
            <button
              key={list.id}
              onClick={() => setListEditor(list)}
              className="rounded-xl border border-border p-3 text-left hover:border-primary"
            >
              <div className="flex justify-between gap-2">
                <p className="font-semibold">{list.name}</p>
                {list.isDefault && (
                  <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
                    DEFAULT
                  </span>
                )}
              </div>
              <p className="mt-1 font-mono text-xs text-muted-foreground">
                {list.code}
              </p>
            </button>
          ))}
        </div>
      </Card>
      <Modal
        isOpen={!!priceEditor}
        onClose={() => setPriceEditor(null)}
        title={
          priceEditor === "new"
            ? `Add price · ${product?.name ?? ""}`
            : "Edit product price"
        }
        size="xl"
      >
        {priceEditor && (
          <PriceForm
            price={priceEditor === "new" ? undefined : priceEditor}
            priceLists={lists.data?.data ?? []}
            units={units.data?.data ?? []}
            branches={(user?.branches ?? []).map((x) => ({
              id: x.id,
              name: x.name,
            }))}
            busy={savePrice.isPending}
            onCancel={() => setPriceEditor(null)}
            onSubmit={(value) => savePrice.mutate(value)}
          />
        )}
      </Modal>
      <Modal
        isOpen={!!listEditor}
        onClose={() => setListEditor(null)}
        title={listEditor === "new" ? "Create Price List" : "Edit Price List"}
        size="lg"
      >
        {listEditor && (
          <PriceListForm
            key={listEditor === "new" ? "new" : listEditor.id}
            value={listEditor === "new" ? undefined : listEditor}
            busy={saveList.isPending}
            onCancel={() => setListEditor(null)}
            onSubmit={(value) => saveList.mutate(value)}
          />
        )}
      </Modal>
    </div>
  );
}
function PriceListForm({
  value,
  busy,
  onCancel,
  onSubmit,
}: {
  value?: PriceList;
  busy: boolean;
  onCancel: () => void;
  onSubmit: (v: PriceListInput) => void;
}) {
  const [draft, setDraft] = useState<PriceListInput>({
    code: value?.code ?? "",
    name: value?.name ?? "",
    description: value?.description ?? "",
    startsAt: value?.startsAt?.slice(0, 16) ?? "",
    endsAt: value?.endsAt?.slice(0, 16) ?? "",
    isDefault: value?.isDefault ?? false,
  });
  const submit = () =>
    onSubmit({
      ...draft,
      startsAt: draft.startsAt
        ? new Date(draft.startsAt).toISOString()
        : undefined,
      endsAt: draft.endsAt ? new Date(draft.endsAt).toISOString() : undefined,
    });
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <AutoNumberInput
          label="Code"
          documentType="PRICE_LIST"
          editing={!!value}
          required
          value={draft.code}
          onValueChange={(code) => setDraft((current) => ({ ...current, code: code.toUpperCase() }))}
        />
        <Input
          label="Name"
          required
          value={draft.name}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
        />
        <Input
          label="Starts at"
          type="datetime-local"
          value={draft.startsAt}
          onChange={(e) => setDraft({ ...draft, startsAt: e.target.value })}
        />
        <Input
          label="Ends at"
          type="datetime-local"
          value={draft.endsAt}
          onChange={(e) => setDraft({ ...draft, endsAt: e.target.value })}
        />
      </div>
      <Input
        label="Description"
        value={draft.description}
        onChange={(e) => setDraft({ ...draft, description: e.target.value })}
      />
      <label className="flex items-center gap-2 rounded-lg border border-border p-3">
        <input
          type="checkbox"
          checked={draft.isDefault}
          onChange={(e) => setDraft({ ...draft, isDefault: e.target.checked })}
          className="accent-primary"
        />
        Default price list
      </label>
      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          isLoading={busy}
          disabled={!draft.code || !draft.name}
          onClick={submit}
        >
          Save Price List
        </Button>
      </div>
    </div>
  );
}
function period(start: string | null, end: string | null) {
  if (!start && !end) return "Always";
  const f = (x: string) =>
    new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(
      new Date(x),
    );
  return `${start ? f(start) : "Now"} – ${end ? f(end) : "No end"}`;
}
