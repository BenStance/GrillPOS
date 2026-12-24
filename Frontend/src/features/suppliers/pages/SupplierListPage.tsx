import { SortableTable } from "@/components/common/SortableTable";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, Pencil, Plus, Power, Search, Truck } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { PageHeader } from "@/components/common/PageHeader";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { EmptyState } from "@/components/common/EmptyState";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { useDebounce } from "@/hooks/useDebounce";
import { usePermissions } from "@/hooks/usePermissions";
import { suppliersApi } from "../api/suppliers.api";
import { supplierKeys } from "../api/suppliers.keys";
import { SupplierForm } from "../components/SupplierForm";
import type { Supplier, SupplierInput } from "../suppliers.types";
const PAGE_SIZE = 15;
export default function SupplierListPage() {
  const nav = useNavigate(),
    qc = useQueryClient(),
    { showToast } = useToast(),
    { hasPermission } = usePermissions();
  const manage = hasPermission("suppliers.manage");
  const [page, setPage] = useState(1),
    [search, setSearch] = useState(""),
    [active, setActive] = useState(""),
    [editing, setEditing] = useState<Supplier | null | undefined>(undefined);
  const q = useDebounce(search, 300);
  const filters = useMemo(
    () => ({
      page,
      limit: PAGE_SIZE,
      search: q || undefined,
      isActive: active === "" ? undefined : active === "true",
    }),
    [page, q, active],
  );
  const query = useQuery({
    queryKey: supplierKeys.list(filters),
    queryFn: ({ signal }) => suppliersApi.list(filters, { signal }),
    placeholderData: (p) => p,
  });
  const result = query.data?.data;
  const mutation = useMutation({
    mutationFn: (v: SupplierInput) =>
      editing ? suppliersApi.update(editing.id, v) : suppliersApi.create(v),
    onSuccess: async () => {
      showToast(editing ? "Supplier updated" : "Supplier created", "success");
      setEditing(undefined);
      await qc.invalidateQueries({ queryKey: supplierKeys.all });
    },
    onError: (e: Error) => showToast(e.message, "error"),
  });
  const status = useMutation({
    mutationFn: (s: Supplier) =>
      suppliersApi.status(s.id, { isActive: !(s.isActive ?? s.is_active) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: supplierKeys.all }),
  });
  if (query.isLoading && !query.data)
    return <LoadingScreen text="Loading suppliers..." />;
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Suppliers"
        subtitle="Manage the businesses and people who supply your operation."
        icon={<Truck className="h-6 w-6" />}
        actions={
          manage ? (
            <Button onClick={() => setEditing(null)}>
              <Plus className="h-4 w-4" />
              New supplier
            </Button>
          ) : undefined
        }
      />
      <Card padding="none" className="overflow-hidden">
        <div className="grid gap-3 border-b border-border p-4 sm:grid-cols-[1fr_180px]">
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search supplier name or code..."
            leftIcon={<Search className="h-4 w-4" />}
          />
          <select
            className="h-10 rounded-md border border-border bg-surface px-3 text-sm text-foreground"
            value={active}
            onChange={(e) => {
              setActive(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </select>
        </div>
        {!result?.data.length ? (
          <div className="p-8">
            <EmptyState
              icon={<Truck className="h-12 w-12" />}
              title="No suppliers found"
              description="Create a supplier or adjust your filters."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <SortableTable className="w-full min-w-[850px]">
              <thead className="bg-surface-secondary text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-5 py-3">Supplier</th>
                  <th className="px-5 py-3">Contact</th>
                  <th className="px-5 py-3">Terms</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {result.data.map((s) => (
                  <tr key={s.id} className="hover:bg-surface-secondary/40">
                    <td className="px-5 py-4">
                      <p className="font-semibold text-foreground">{s.name}</p>
                      <p className="font-mono text-xs text-muted-foreground">
                        {s.code}
                      </p>
                    </td>
                    <td className="px-5 py-4 text-sm">
                      <p>{s.phone || "—"}</p>
                      <p className="text-muted-foreground">
                        {s.email || s.contactPerson || "—"}
                      </p>
                    </td>
                    <td className="px-5 py-4 text-sm">
                      {s.paymentTermsDays ?? 0} days
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${(s.isActive ?? s.is_active) ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"}`}
                      >
                        {(s.isActive ?? s.is_active) ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-1.5">
                        <Action
                          title="View supplier"
                          icon={Eye}
                          onClick={() => nav(`/suppliers/${s.id}`)}
                        />
                        {manage && (
                          <>
                            <Action
                              title="Edit supplier"
                              icon={Pencil}
                              onClick={() => setEditing(s)}
                            />
                            <Action
                              title={
                                (s.isActive ?? s.is_active)
                                  ? "Deactivate"
                                  : "Activate"
                              }
                              icon={Power}
                              danger={s.isActive ?? s.is_active}
                              onClick={() => status.mutate(s)}
                            />
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </SortableTable>
          </div>
        )}
      </Card>
      {result && result.total > PAGE_SIZE && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Page {page} of {Math.ceil(result.total / PAGE_SIZE)}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              disabled={page === 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              disabled={page >= Math.ceil(result.total / PAGE_SIZE)}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
      <Modal
        isOpen={editing !== undefined}
        onClose={() => setEditing(undefined)}
        title={editing ? "Edit supplier" : "Create supplier"}
        size="xl"
      >
        <SupplierForm
          supplier={editing}
          onSubmit={(v) => mutation.mutate(v)}
          onCancel={() => setEditing(undefined)}
          isSubmitting={mutation.isPending}
        />
      </Modal>
    </div>
  );
}
function Action({
  title,
  icon: Icon,
  onClick,
  danger,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      title={title}
      aria-label={title}
      onClick={onClick}
      className={`flex h-9 w-9 items-center justify-center rounded-lg border transition ${danger ? "border-destructive/30 text-destructive hover:bg-destructive/10" : "border-border text-muted-foreground hover:bg-surface-secondary hover:text-foreground"}`}
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}
