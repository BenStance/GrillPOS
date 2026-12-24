import { SortableTable } from "@/components/common/SortableTable";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Building2,
  Eye,
  FolderTree,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  Store,
  Tag,
  UsersRound,
} from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { usePermissions } from "@/hooks/usePermissions";
import { useToast } from "@/components/ui/Toast";
import { branchesApi } from "@/features/branches/api/branches.api";
import { multiBranchApi } from "../api/multi-branch.api";
type Row = Record<string, any>;
type Dialog = "group" | "assign" | "policy" | "view" | null;
const unwrap = (value: any): Row[] => {
  const data = value?.data ?? value;
  if (Array.isArray(data)) return Array.isArray(data[0]) ? data[0] : data;
  return Array.isArray(data?.items) ? data.items : [];
};
const areas = [
  {
    key: "central_products",
    title: "Central products",
    detail: "Apply a single product-governance rule across this branch.",
  },
  {
    key: "central_menus",
    title: "Central menus",
    detail: "Control whether central menu governance applies.",
  },
  {
    key: "central_pricing",
    title: "Central pricing",
    detail: "Control whether centrally managed prices apply.",
  },
  {
    key: "branch_operations",
    title: "Branch operations",
    detail: "Store an operational policy note for the selected branch.",
  },
];
export default function MultiBranchWorkspace({
  initialArea = "overview",
}: {
  initialArea?: string;
}) {
  const { hasPermission } = usePermissions();
  const { showToast } = useToast();
  const client = useQueryClient();
  const [search, setSearch] = useState("");
  const [dialog, setDialog] = useState<Dialog>(null);
  const [group, setGroup] = useState<Row | null>(null);
  const [branch, setBranch] = useState<Row | null>(null);
  const [groupForm, setGroupForm] = useState({ code: "", name: "" });
  const [branchId, setBranchId] = useState("");
  const [policy, setPolicy] = useState({
    key:
      initialArea === "products"
        ? "central_products"
        : initialArea === "menus"
          ? "central_menus"
          : initialArea === "pricing"
            ? "central_pricing"
            : "branch_operations",
    value: "",
  });
  const groupsQuery = useQuery({
    queryKey: ["multi-branch", "groups"],
    queryFn: ({ signal }) => multiBranchApi.listGroups({ signal }),
  });
  const branchesQuery = useQuery({
    queryKey: ["branches"],
    queryFn: ({ signal }) => branchesApi.list({ signal }),
  });
  const policiesQuery = useQuery({
    queryKey: ["multi-branch", "policies", branch?.id],
    queryFn: ({ signal }) =>
      multiBranchApi.getBranchPolicies(branch!.id, { signal }),
    enabled: !!branch && dialog === "view",
  });
  const groups = useMemo(() => unwrap(groupsQuery.data), [groupsQuery.data]);
  const branches = useMemo(
    () => unwrap(branchesQuery.data),
    [branchesQuery.data],
  );
  const shown = useMemo(
    () =>
      groups.filter((x) =>
        [x.name, x.code]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(search.toLowerCase()),
      ),
    [groups, search],
  );
  const policies = unwrap(policiesQuery.data);
  const refresh = () =>
    Promise.all([
      client.invalidateQueries({ queryKey: ["multi-branch"] }),
      client.invalidateQueries({ queryKey: ["branches"] }),
    ]);
  const close = () => {
    setDialog(null);
    setGroup(null);
    setBranchId("");
  };
  const create = useMutation({
    mutationFn: () => multiBranchApi.createGroup(groupForm),
    onSuccess: async () => {
      showToast("Branch group created", "success");
      close();
      await refresh();
    },
    onError: (e: any) =>
      showToast(e?.message ?? "Could not create branch group", "error"),
  });
  const assign = useMutation({
    mutationFn: () => multiBranchApi.addBranchToGroup(group!.id, branchId),
    onSuccess: async () => {
      showToast("Branch assigned to group", "success");
      close();
      await refresh();
    },
    onError: (e: any) =>
      showToast(
        e?.message ??
          "Could not assign branch. It may already be in this group.",
        "error",
      ),
  });
  const savePolicy = useMutation({
    mutationFn: () =>
      multiBranchApi.setBranchPolicies(branch!.id, {
        key: policy.key,
        value: policy.value.trim(),
      }),
    onSuccess: async () => {
      showToast("Branch policy saved", "success");
      setDialog("view");
      await refresh();
    },
    onError: (e: any) =>
      showToast(e?.message ?? "Could not save branch policy", "error"),
  });
  if (groupsQuery.isLoading || branchesQuery.isLoading)
    return <LoadingScreen text="Loading multi-branch controls..." />;
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Multi-Branch Control"
        subtitle="Organize locations into operational groups and apply controlled policy settings per branch."
        icon={<Building2 className="h-6 w-6" />}
        actions={
          <Button variant="outline" size="sm" onClick={() => void refresh()}>
            <RefreshCw className="h-4 w-4" /> Refresh
          </Button>
        }
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric
          icon={Store}
          label="Active branches"
          value={branches.filter((x) => x.status === "ACTIVE").length}
        />
        <Metric icon={FolderTree} label="Branch groups" value={groups.length} />
        <Metric
          icon={UsersRound}
          label="Group assignments"
          value={groups.reduce((s, x) => s + Number(x.branch_count ?? 0), 0)}
        />
        <Metric
          icon={Settings2}
          label="Branch policies"
          value={policies.length}
        />
      </div>
      <div className="grid gap-6 xl:grid-cols-[1.15fr_.85fr]">
        <Card padding="none" className="overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="w-full sm:max-w-sm">
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search branch groups..."
                leftIcon={<Search className="h-4 w-4" />}
              />
            </div>
            {hasPermission("multi_branch.manage") && (
              <Button
                size="sm"
                onClick={() => {
                  setGroupForm({ code: "", name: "" });
                  setDialog("group");
                }}
              >
                <Plus className="h-4 w-4" /> New group
              </Button>
            )}
          </div>
          {!shown.length ? (
            <div className="p-8">
              <EmptyState
                icon={<FolderTree className="h-11 w-11" />}
                title="No branch groups yet"
                description="Create groups to organize branches by region, concept, or operating model."
              />
            </div>
          ) : (
            <div className="divide-y divide-border">
              {shown.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="font-mono text-xs text-muted-foreground">
                      {item.code}
                    </p>
                    <h2 className="mt-1 font-bold">{item.name}</h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {item.branch_count ?? 0} branches assigned
                    </p>
                  </div>
                  {hasPermission("multi_branch.manage") && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setGroup(item);
                        setBranchId("");
                        setDialog("assign");
                      }}
                    >
                      <Plus className="h-4 w-4" /> Assign branch
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
        <Card padding="none" className="overflow-hidden">
          <div className="border-b border-border px-5 py-4">
            <h2 className="font-bold">Central governance areas</h2>
            <p className="text-sm text-muted-foreground">
              Open a branch to store the policy values currently supported by
              the backend.
            </p>
          </div>
          <div className="divide-y divide-border">
            {areas.map((a) => (
              <div key={a.key} className="flex gap-3 p-4">
                <div className="mt-0.5 rounded-lg bg-primary/10 p-2 text-primary">
                  <Tag className="h-4 w-4" />
                </div>
                <div>
                  <p className="font-semibold">{a.title}</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {a.detail}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
      <Card padding="none" className="overflow-hidden">
        <div className="border-b border-border px-5 py-4">
          <h2 className="font-bold">Branch policy workspace</h2>
          <p className="text-sm text-muted-foreground">
            Review branch details and configure policy entries without leaving
            this page.
          </p>
        </div>
        {branches.length ? (
          <div className="overflow-x-auto">
            <SortableTable className="w-full min-w-[780px]">
              <thead className="bg-surface-secondary/70 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-5 py-3.5">Branch</th>
                  <th className="px-5 py-3.5">Location</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Timezone</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {branches.map((item) => (
                  <tr key={item.id} className="hover:bg-surface-secondary/40">
                    <td className="px-5 py-4">
                      <p className="font-semibold">{item.name}</p>
                      <p className="font-mono text-xs text-muted-foreground">
                        {item.code}
                      </p>
                    </td>
                    <td className="px-5 py-4 text-sm">
                      <MapPin className="mr-1 inline h-3.5 w-3.5 text-muted-foreground" />
                      {[item.city, item.region].filter(Boolean).join(", ") ||
                        "—"}
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={
                          "rounded-full px-2.5 py-1 text-xs font-bold " +
                          (item.status === "ACTIVE"
                            ? "bg-success/10 text-success"
                            : "bg-surface-secondary text-muted-foreground")
                        }
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-sm text-muted-foreground">
                      {item.timezone ?? "Africa/Dar_es_Salaam"}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Icon
                        label="Open branch policy workspace"
                        icon={Eye}
                        onClick={() => {
                          setBranch(item);
                          setDialog("view");
                        }}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </SortableTable>
          </div>
        ) : (
          <div className="p-8">
            <EmptyState
              icon={<Building2 className="h-11 w-11" />}
              title="No branches available"
              description="Create a branch before configuring multi-branch policies."
            />
          </div>
        )}
      </Card>
      {(groupsQuery.error || branchesQuery.error) && (
        <Alert variant="error">
          {((groupsQuery.error ?? branchesQuery.error) as any)?.message ??
            "Could not load multi-branch controls."}
        </Alert>
      )}
      <Modal
        isOpen={dialog === "group"}
        onClose={close}
        title="Create branch group"
        size="lg"
      >
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Group code"
              value={groupForm.code}
              onChange={(e) =>
                setGroupForm({
                  ...groupForm,
                  code: e.target.value.toUpperCase(),
                })
              }
            />
            <Input
              label="Group name"
              value={groupForm.name}
              onChange={(e) =>
                setGroupForm({ ...groupForm, name: e.target.value })
              }
            />
          </div>
          <Actions
            close={close}
            submit={() => create.mutate()}
            pending={create.isPending}
            disabled={!groupForm.code || !groupForm.name}
            label="Create group"
          />
        </div>
      </Modal>
      <Modal
        isOpen={dialog === "assign"}
        onClose={close}
        title={"Assign branch · " + (group?.name ?? "")}
        size="lg"
      >
        <div className="space-y-5">
          <Alert variant="info">
            Each assignment is recorded against this branch group. Duplicate
            assignments are rejected by the backend.
          </Alert>
          <label className="block space-y-2 text-sm font-semibold">
            Branch
            <select
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              className="h-11 w-full rounded-lg border border-border bg-background px-3 font-normal"
            >
              <option value="">Select a branch</option>
              {branches.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name} ({x.code})
                </option>
              ))}
            </select>
          </label>
          <Actions
            close={close}
            submit={() => assign.mutate()}
            pending={assign.isPending}
            disabled={!branchId}
            label="Assign branch"
          />
        </div>
      </Modal>
      <Modal
        isOpen={dialog === "view"}
        onClose={close}
        title={"Branch policies · " + (branch?.name ?? "")}
        size="xl"
      >
        {policiesQuery.isLoading ? (
          <LoadingScreen text="Loading branch policies..." />
        ) : (
          <div className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Small label="Branch code" value={branch?.code ?? "—"} />
              <Small label="Status" value={branch?.status ?? "—"} />
              <Small
                label="Location"
                value={
                  [branch?.city, branch?.region].filter(Boolean).join(", ") ||
                  "—"
                }
              />
              <Small
                label="Policies configured"
                value={String(policies.length)}
              />
            </div>
            <section className="overflow-hidden rounded-xl border border-border">
              <div className="flex items-center justify-between border-b border-border bg-surface-secondary px-4 py-3">
                <div>
                  <h3 className="font-bold">Policy entries</h3>
                  <p className="text-xs text-muted-foreground">
                    Update a key to replace its value securely.
                  </p>
                </div>
                {hasPermission("multi_branch.manage") && (
                  <Button
                    size="sm"
                    onClick={() => {
                      setPolicy({ key: "branch_operations", value: "" });
                      setDialog("policy");
                    }}
                  >
                    <Plus className="h-4 w-4" /> Add policy
                  </Button>
                )}
              </div>
              {policies.length ? (
                <div className="divide-y divide-border">
                  {policies.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <p className="font-mono text-xs text-primary">
                          {item.policy_key}
                        </p>
                        <p className="mt-1 break-words text-sm">
                          {String(item.policy_value ?? "—")}
                        </p>
                      </div>
                      {hasPermission("multi_branch.manage") && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setPolicy({
                              key: item.policy_key,
                              value:
                                typeof item.policy_value === "string"
                                  ? item.policy_value
                                  : JSON.stringify(item.policy_value),
                            });
                            setDialog("policy");
                          }}
                        >
                          Edit
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-7">
                  <EmptyState
                    icon={<Settings2 className="h-10 w-10" />}
                    title="No policies configured"
                    description="Add central catalog, menu, pricing or operations policy for this branch."
                  />
                </div>
              )}
            </section>
          </div>
        )}
      </Modal>
      <Modal
        isOpen={dialog === "policy"}
        onClose={() => setDialog("view")}
        title="Configure branch policy"
        size="lg"
      >
        <div className="space-y-4">
          <Alert variant="info">
            Values are stored exactly as entered. Use clear values such as
            “enabled”, “disabled”, or a documented operational note.
          </Alert>
          <label className="block space-y-2 text-sm font-semibold">
            Policy area
            <select
              value={policy.key}
              onChange={(e) => setPolicy({ ...policy, key: e.target.value })}
              className="h-11 w-full rounded-lg border border-border bg-background px-3 font-normal"
            >
              {areas.map((x) => (
                <option key={x.key} value={x.key}>
                  {x.title}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-2 text-sm font-semibold">
            Policy value
            <textarea
              value={policy.value}
              onChange={(e) => setPolicy({ ...policy, value: e.target.value })}
              rows={4}
              className="w-full rounded-lg border border-border bg-background p-3 font-normal"
              placeholder="For example: enabled"
            />
          </label>
          <Actions
            close={() => setDialog("view")}
            submit={() => savePolicy.mutate()}
            pending={savePolicy.isPending}
            disabled={!policy.value.trim()}
            label="Save policy"
          />
        </div>
      </Modal>
    </div>
  );
}
function Actions({ close, submit, pending, disabled, label }: any) {
  return (
    <div className="flex justify-end gap-2 border-t border-border pt-4">
      <Button variant="outline" onClick={close}>
        Cancel
      </Button>
      <Button disabled={pending || disabled} onClick={submit}>
        {pending ? "Saving..." : label}
      </Button>
    </div>
  );
}
function Metric({ icon: Icon, label, value }: any) {
  return (
    <Card>
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="truncate text-xl font-bold">{value}</p>
        </div>
      </div>
    </Card>
  );
}
function Small({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </dt>
      <dd className="mt-1 break-words text-sm font-semibold">{value}</dd>
    </div>
  );
}
function Icon({ label, icon: IconComponent, onClick }: any) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border text-muted-foreground transition hover:bg-surface-secondary hover:text-foreground"
    >
      <IconComponent className="h-4 w-4" />
    </button>
  );
}
