import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useAuthContext } from "@/features/auth/context/AuthContext";
import { hasPlanFeatures, hasUserPermission } from "@/app/router/route-access";
import {
  notificationsApi,
  type Notification,
} from "@/features/notifications/api/notifications.api";

type NotificationContextValue = {
  notifications: Notification[];
  unreadCount: number;
  isLoading: boolean;
  isPlatform: boolean;
  refresh: () => Promise<void>;
  markRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
  archive: (id: string) => Promise<void>;
};

const NotificationContext = createContext<NotificationContextValue | null>(
  null,
);

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { user, isAuthenticated, isLoading: authLoading } = useAuthContext();
  const isPlatform = user?.platformRole === "PLATFORM_ADMIN";
  const canViewNotifications = !!user && (isPlatform || (hasUserPermission(user, "notifications.view") && hasPlanFeatures(user, ["notifications"])));
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!isAuthenticated || !user || !canViewNotifications) return;
    setIsLoading(true);
    try {
      const [inbox, unread] = await Promise.all([
        isPlatform
          ? notificationsApi.platformInbox({ page: 1, limit: 5 })
          : notificationsApi.inbox({ page: 1, limit: 5 }),
        isPlatform
          ? notificationsApi.platformUnread()
          : notificationsApi.unread(),
      ]);
      setNotifications(inbox.data.items);
      setUnreadCount(unread.data.count);
    } catch {
      setNotifications([]);
      setUnreadCount(0);
    } finally {
      setIsLoading(false);
    }
  }, [canViewNotifications, isAuthenticated, isPlatform, user]);

  useEffect(() => {
    if (authLoading || !isAuthenticated || !user || !canViewNotifications) return;
    void refresh();
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 60_000);
    return () => window.clearInterval(interval);
  }, [authLoading, canViewNotifications, isAuthenticated, refresh, user]);

  const markRead = useCallback(
    async (id: string) => {
      const response = isPlatform
        ? await notificationsApi.platformRead(id)
        : await notificationsApi.read(id);
      setNotifications((current) =>
        current.map((item) => (item.id === id ? response.data : item)),
      );
      const unread = isPlatform
        ? await notificationsApi.platformUnread()
        : await notificationsApi.unread();
      setUnreadCount(unread.data.count);
    },
    [isPlatform],
  );

  const markAllRead = useCallback(async () => {
    if (isPlatform) await notificationsApi.platformReadAll();
    else await notificationsApi.readAll();
    const now = new Date().toISOString();
    setNotifications((current) =>
      current.map((item) => ({ ...item, readAt: item.readAt ?? now })),
    );
    setUnreadCount(0);
  }, [isPlatform]);

  const archive = useCallback(
    async (id: string) => {
      const item = notifications.find((entry) => entry.id === id);
      if (isPlatform) await notificationsApi.platformArchive(id);
      else await notificationsApi.archive(id);
      setNotifications((current) => current.filter((entry) => entry.id !== id));
      if (item && !item.readAt)
        setUnreadCount((current) => Math.max(0, current - 1));
    },
    [isPlatform, notifications],
  );

  const value = useMemo(
    () => ({
      notifications,
      unreadCount,
      isLoading,
      isPlatform,
      refresh,
      markRead,
      markAllRead,
      archive,
    }),
    [
      archive,
      isLoading,
      isPlatform,
      markAllRead,
      markRead,
      notifications,
      refresh,
      unreadCount,
    ],
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotificationContext() {
  const context = useContext(NotificationContext);
  if (!context)
    throw new Error(
      "useNotificationContext must be used within NotificationProvider",
    );
  return context;
}
