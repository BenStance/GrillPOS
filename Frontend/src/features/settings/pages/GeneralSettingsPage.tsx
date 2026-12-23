import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Save, Settings } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { settingsApi } from "../api/settings.api";
export default function GeneralSettingsPage() {
  const { showToast } = useToast();
  const query = useQuery({
    queryKey: ["settings"],
    queryFn: ({ signal }) => settingsApi.get({ signal }),
  });
  const [form, setForm] = useState<any>({});
  useEffect(() => {
    if (query.data?.data) setForm(query.data.data.business ?? query.data.data);
  }, [query.data]);
  const save = useMutation({
    mutationFn: () => settingsApi.business(form),
    onSuccess: () => showToast("Business settings saved", "success"),
    onError: (e: any) =>
      showToast(e.message ?? "Could not save settings", "error"),
  });
  if (query.isLoading) return <LoadingScreen text="Loading settings..." />;
  const set = (key: string, value: string) =>
    setForm({ ...form, [key]: value });
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Business Settings"
        subtitle="Set business-wide operational defaults used by all branches."
        icon={<Settings className="h-6 w-6" />}
        actions={
          <Button isLoading={save.isPending} onClick={() => save.mutate()}>
            <Save className="h-4 w-4" />
            Save settings
          </Button>
        }
      />
      <Card>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Currency code"
            value={form.currencyCode ?? form.currency_code ?? "TZS"}
            onChange={(e) => set("currencyCode", e.target.value)}
          />
          <Input
            label="Timezone"
            value={form.timezone ?? "Africa/Dar_es_Salaam"}
            onChange={(e) => set("timezone", e.target.value)}
          />
          <Input
            label="Date format"
            value={form.dateFormat ?? form.date_format ?? "DD/MM/YYYY"}
            onChange={(e) => set("dateFormat", e.target.value)}
          />
          <Input
            label="Receipt footer"
            value={form.receiptFooter ?? form.receipt_footer ?? ""}
            onChange={(e) => set("receiptFooter", e.target.value)}
          />
        </div>
      </Card>
    </div>
  );
}
