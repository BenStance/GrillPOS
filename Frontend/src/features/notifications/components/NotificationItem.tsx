import { AlertTriangle, Bell, CircleAlert, Clock3 } from "lucide-react";
import type { Notification } from "../api/notifications.api";

const severityStyle = {
  INFO: "bg-information/10 text-information",
  WARNING: "bg-warning/10 text-warning",
  CRITICAL: "bg-destructive/10 text-destructive",
} as const;

const severityIcon = {
  INFO: Bell,
  WARNING: AlertTriangle,
  CRITICAL: CircleAlert,
} as const;

export function NotificationItem({
  notification,
  compact = false,
  onClick,
}: {
  notification: Notification;
  compact?: boolean;
  onClick?: () => void;
}) {
  const Icon = severityIcon[notification.severity] ?? Bell;
  const created = new Date(notification.createdAt);
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative flex w-full gap-3 text-left transition-colors hover:bg-[var(--surface-secondary)] ${
        compact ? "px-4 py-3" : "rounded-xl border border-[var(--border)] p-4"
      } ${notification.readAt ? "bg-[var(--surface)]" : "bg-[var(--primary)]/[0.04]"}`}
    >
      {!notification.readAt && (
        <span className="absolute right-3 top-3 h-2 w-2 rounded-full bg-[var(--primary)]" />
      )}
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${severityStyle[notification.severity]}`}
      >
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1 pr-3">
        <span className="block truncate text-sm font-semibold text-[var(--foreground)]">
          {notification.title}
        </span>
        <span
          className={`mt-0.5 block text-xs text-[var(--muted-foreground)] ${compact ? "line-clamp-2" : "line-clamp-3"}`}
        >
          {notification.message}
        </span>
        <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--muted-foreground)]">
          <span className="inline-flex items-center gap-1">
            <Clock3 className="h-3 w-3" />
            {Number.isNaN(created.getTime())
              ? "Recently"
              : created.toLocaleString()}
          </span>
          {notification.businessName && (
            <span>{notification.businessName}</span>
          )}
        </span>
      </span>
    </button>
  );
}

export default NotificationItem;
