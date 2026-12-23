import { useEffect, useState } from "react";
import { ArrowLeft, Archive, Bell, ExternalLink } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { useAuthContext } from "@/features/auth/context/AuthContext";
import { useNotificationContext } from "../context/NotificationContext";
import { notificationsApi, type Notification } from "../api/notifications.api";
import type { ApiError } from "@/types/api.types";

function safeActionUrl(value: string | null) {
  if (!value) return null;
  if (value.startsWith("/") && !value.startsWith("//")) return value;
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? value : null;
  } catch {
    return null;
  }
}

export function NotificationDetailsPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { user } = useAuthContext();
  const { markRead, archive: archiveNotification } = useNotificationContext();
  const platform = user?.platformRole === "PLATFORM_ADMIN";
  const listPath = platform ? "/platform/notifications" : "/notifications";
  const [notification, setNotification] = useState<Notification | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    const run = async () => {
      try {
        const response = platform
          ? await notificationsApi.platformGet(id, {
              signal: controller.signal,
            })
          : await notificationsApi.get(id, { signal: controller.signal });
        setNotification(response.data);
        if (!response.data.readAt) {
          await markRead(id);
          setNotification((value) =>
            value ? { ...value, readAt: new Date().toISOString() } : value,
          );
        }
      } catch (caught) {
        if (!controller.signal.aborted) setError((caught as ApiError).message);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    void run();
    return () => controller.abort();
  }, [id, markRead, platform]);

  if (loading) return <LoadingScreen text="Loading notification..." />;
  if (error || !notification)
    return (
      <div className="mx-auto max-w-3xl">
        <Alert variant="error">{error || "Notification not found."}</Alert>
      </div>
    );
  const actionUrl = safeActionUrl(notification.actionUrl);
  const archive = async () => {
    try {
      await archiveNotification(notification.id);
      navigate(listPath, { replace: true });
    } catch (caught) {
      setError((caught as ApiError).message);
    }
  };
  return (
    <div className="mx-auto w-full max-w-3xl space-y-5 pb-10">
      <Button
        variant="ghost"
        icon={<ArrowLeft className="h-4 w-4" />}
        onClick={() => navigate(listPath)}
      >
        Back to notifications
      </Button>
      {error && <Alert variant="error">{error}</Alert>}
      <Card padding="lg">
        <div className="flex items-start gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--primary)]/10 text-[var(--primary)]">
            <Bell className="h-6 w-6" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[var(--surface-secondary)] px-2.5 py-1 text-xs font-semibold">
                {notification.severity}
              </span>
              <span className="text-xs text-[var(--muted-foreground)]">
                {new Date(notification.createdAt).toLocaleString()}
              </span>
            </div>
            <h1 className="mt-3 text-2xl font-bold text-[var(--foreground)]">
              {notification.title}
            </h1>
            {notification.businessName && (
              <p className="mt-1 text-sm font-medium text-[var(--primary)]">
                {notification.businessName}
              </p>
            )}
          </div>
        </div>
        <p className="mt-6 whitespace-pre-wrap border-t border-[var(--border)] pt-6 leading-7 text-[var(--foreground)]">
          {notification.message}
        </p>
        <div className="mt-7 flex flex-wrap gap-3 border-t border-[var(--border)] pt-5">
          {actionUrl && (
            <Button
              icon={<ExternalLink className="h-4 w-4" />}
              onClick={() =>
                actionUrl.startsWith("/")
                  ? navigate(actionUrl)
                  : window.open(actionUrl, "_blank", "noopener,noreferrer")
              }
            >
              Open related item
            </Button>
          )}
          <Button
            variant="outline"
            icon={<Archive className="h-4 w-4" />}
            onClick={() => void archive()}
          >
            Archive
          </Button>
        </div>
      </Card>
    </div>
  );
}

export default NotificationDetailsPage;
