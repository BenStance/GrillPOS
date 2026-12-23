import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, Save } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { businessesApi } from "../api/businesses.api";
export default function BusinessProfilePage() {
  const { showToast } = useToast();
  const client = useQueryClient();
  const current = useQuery({
    queryKey: ["business", "current"],
    queryFn: ({ signal }) => businessesApi.current({ signal }),
  });
  const [form, setForm] = useState<any>({});
  useEffect(() => {
    if (current.data?.data) setForm(current.data.data);
  }, [current.data]);
  const save = useMutation({
    mutationFn: () =>
      businessesApi.update(current.data!.data.id, {
        name: form.name,
        legalName: form.legal_name ?? form.legalName,
        email: form.email,
        phone: form.phone,
        address: form.address,
        region: form.region,
        tin: form.tin,
        vrn: form.vrn,
        timezone: form.timezone,
        currencyCode: form.currency_code ?? form.currencyCode,
      }),
    onSuccess: async () => {
      showToast("Business profile updated", "success");
      await client.invalidateQueries({ queryKey: ["business"] });
    },
    onError: (e: any) =>
      showToast(e.message ?? "Could not update profile", "error"),
  });
  if (current.isLoading)
    return <LoadingScreen text="Loading business profile..." />;
  const set = (key: string, value: string) =>
    setForm({ ...form, [key]: value });
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Business Profile"
        subtitle="Maintain the legal, contact and operational profile for your business."
        icon={<Building2 className="h-6 w-6" />}
        actions={
          <Button isLoading={save.isPending} onClick={() => save.mutate()}>
            <Save className="h-4 w-4" />
            Save changes
          </Button>
        }
      />
      <Card>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Business name"
            value={form.name ?? ""}
            onChange={(e) => set("name", e.target.value)}
          />
          <Input
            label="Legal name"
            value={form.legal_name ?? form.legalName ?? ""}
            onChange={(e) => set("legalName", e.target.value)}
          />
          <Input
            label="Email"
            value={form.email ?? ""}
            onChange={(e) => set("email", e.target.value)}
          />
          <Input
            label="Phone"
            value={form.phone ?? ""}
            onChange={(e) => set("phone", e.target.value)}
          />
          <Input
            label="TIN"
            value={form.tin ?? ""}
            onChange={(e) => set("tin", e.target.value)}
          />
          <Input
            label="VRN"
            value={form.vrn ?? ""}
            onChange={(e) => set("vrn", e.target.value)}
          />
          <Input
            label="Region"
            value={form.region ?? ""}
            onChange={(e) => set("region", e.target.value)}
          />
          <Input
            label="Timezone"
            value={form.timezone ?? "Africa/Dar_es_Salaam"}
            onChange={(e) => set("timezone", e.target.value)}
          />
        </div>
        <div className="mt-4">
          <Input
            label="Business address"
            value={form.address ?? ""}
            onChange={(e) => set("address", e.target.value)}
          />
        </div>
      </Card>
    </div>
  );
}
