import { useEffect, useState } from "react";
import { ArrowLeft, BellRing, Mail, Save } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { notificationsApi } from "../api/notifications.api";
import type { ApiError } from "@/types/api.types";

const eventTypes = [
  ["LOW_STOCK", "Low stock alerts"],
  ["APPROVAL_REQUIRED", "Approval requests"],
  ["ORDER_STATUS_CHANGED", "Order status changes"],
  ["SHIFT_CLOSED", "Shift updates"],
  ["PAYMENT_RECORDED", "Payment updates"],
  ["INVENTORY_VARIANCE", "Inventory variance"],
] as const;
type Preference = {
  eventType: string;
  inAppEnabled: boolean;
  emailEnabled: boolean;
};

export function NotificationPreferencesPage() {
  const navigate = useNavigate();
  const [preferences, setPreferences] = useState<Preference[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    notificationsApi
      .prefs({ signal: controller.signal })
      .then((response) => {
        const existing = new Map(
          response.data.map((item) => [item.eventType, item]),
        );
        setPreferences(
          eventTypes.map(([eventType]) => ({
            eventType,
            inAppEnabled: existing.get(eventType)?.inAppEnabled ?? true,
            emailEnabled: existing.get(eventType)?.emailEnabled ?? true,
          })),
        );
      })
      .catch((caught: ApiError) => {
        if (!controller.signal.aborted) setError(caught.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);
  const toggle = (eventType: string, field: "inAppEnabled" | "emailEnabled") =>
    setPreferences((current) =>
      current.map((item) =>
        item.eventType === eventType
          ? { ...item, [field]: !item[field] }
          : item,
      ),
    );
  const save = async () => {
    setSaving(true);
    setError("");
    setSaved(false);
    try {
      await notificationsApi.savePrefs({ preferences });
      setSaved(true);
    } catch (caught) {
      setError((caught as ApiError).message);
    } finally {
      setSaving(false);
    }
  };
  if (loading) return <LoadingScreen text="Loading preferences..." />;
  return (
    <div className="mx-auto w-full max-w-4xl space-y-5 pb-10">
      <Button
        variant="ghost"
        icon={<ArrowLeft className="h-4 w-4" />}
        onClick={() => navigate("/notifications")}
      >
        Back to notifications
      </Button>
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <BellRing className="h-6 w-6 text-[var(--primary)]" /> Notification
          preferences
        </h1>
        <p className="mt-1 text-sm text-[var(--muted-foreground)]">
          Choose how you receive each operational alert.
        </p>
      </header>
      {error && <Alert variant="error">{error}</Alert>}
      {saved && <Alert variant="success">Preferences saved.</Alert>}
      <Card padding="none" className="overflow-hidden">
        <div className="grid grid-cols-[1fr_80px_80px] border-b border-[var(--border)] bg-[var(--surface-secondary)] px-4 py-3 text-xs font-semibold uppercase text-[var(--muted-foreground)] sm:grid-cols-[1fr_130px_130px]">
          <span>Alert</span>
          <span className="text-center">In app</span>
          <span className="text-center">Email</span>
        </div>
        {preferences.map((item) => (
          <div
            key={item.eventType}
            className="grid grid-cols-[1fr_80px_80px] items-center border-b border-[var(--border)] px-4 py-4 last:border-0 sm:grid-cols-[1fr_130px_130px]"
          >
            <div>
              <p className="font-medium">
                {eventTypes.find(([key]) => key === item.eventType)?.[1] ??
                  item.eventType}
              </p>
              <p className="mt-0.5 hidden text-xs text-[var(--muted-foreground)] sm:block">
                {item.eventType}
              </p>
            </div>
            <label className="flex justify-center">
              <input
                aria-label={`In-app ${item.eventType}`}
                type="checkbox"
                checked={item.inAppEnabled}
                onChange={() => toggle(item.eventType, "inAppEnabled")}
                className="h-5 w-5 accent-[var(--primary)]"
              />
            </label>
            <label className="flex justify-center">
              <input
                aria-label={`Email ${item.eventType}`}
                type="checkbox"
                checked={item.emailEnabled}
                onChange={() => toggle(item.eventType, "emailEnabled")}
                className="h-5 w-5 accent-[var(--primary)]"
              />
            </label>
          </div>
        ))}
      </Card>
      <div className="flex items-center justify-between gap-3">
        <p className="hidden items-center gap-2 text-xs text-[var(--muted-foreground)] sm:flex">
          <Mail className="h-4 w-4" />
          Email delivery also depends on valid mail-server configuration.
        </p>
        <Button
          icon={<Save className="h-4 w-4" />}
          isLoading={saving}
          onClick={() => void save()}
        >
          Save preferences
        </Button>
      </div>
    </div>
  );
}

export default NotificationPreferencesPage;
