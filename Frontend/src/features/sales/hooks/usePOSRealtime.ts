// /features/sales/hooks/usePOSRealtime.ts
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { posKeys } from "@/features/sales/api/pos.keys";

// ============================================================================
// TYPES
// ============================================================================

export type PosRealtimeStatus =
  | "connecting"
  | "connected"
  | "polling"
  | "disconnected"
  | "error";

export type PosRealtimeEventType =
  | "ORDER_CREATED"
  | "ORDER_UPDATED"
  | "ORDER_SENT"
  | "ORDER_PAID"
  | "ORDER_CLOSED"
  | "ORDER_VOIDED"
  | "LINE_ADDED"
  | "LINE_UPDATED"
  | "LINE_REMOVED"
  | "TAB_OPENED"
  | "TAB_CLOSED"
  | "PAYMENT_RECEIVED"
  | "PAYMENT_VOIDED"
  | "SHIFT_OPENED"
  | "SHIFT_CLOSED";

export interface PosRealtimeEvent {
  type: PosRealtimeEventType;
  orderId?: string;
  tableId?: string;
  tabId?: string;
  shiftId?: string;
  payload?: unknown;
  at: string;
}

interface UsePOSRealtimeOptions {
  branchId: string | null;
  /** Enabled = user is on POS page and authenticated. */
  enabled?: boolean;
  /** WebSocket URL. Falls back to VITE_POS_WS_URL or short-polling. */
  wsUrl?: string;
  /** When WebSocket is unavailable, poll at this interval (ms). */
  pollingInterval?: number;
  /** Optional callback for each received event. */
  onEvent?: (event: PosRealtimeEvent) => void;
}

interface UsePOSRealtimeResult {
  status: PosRealtimeStatus;
  lastEventAt: string | null;
  /** Manually trigger reconnection. */
  reconnect: () => void;
}

// ============================================================================
// HOOK
// ============================================================================

/**
 * Subscribes to real-time POS updates for the active branch.
 *
 * Strategy:
 *   1. Try WebSocket (VITE_POS_WS_URL or provided wsUrl).
 *   2. On failure, fall back to short-interval polling of active orders/tabs.
 *
 * Events are matched to query keys and invalidated selectively.
 * Never mutates the cache directly — always refetches from the server so
 * totals, versions, and statuses stay authoritative.
 */
export function usePOSRealtime({
  branchId,
  enabled = true,
  wsUrl,
  pollingInterval = 15_000,
  onEvent,
}: UsePOSRealtimeOptions): UsePOSRealtimeResult {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<PosRealtimeStatus>("disconnected");
  const [lastEventAt, setLastEventAt] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const pollingTimerRef = useRef<number | null>(null);
  const onEventRef = useRef(onEvent);

  // Keep callback reference fresh without re-running effects
  useEffect(() => {
    onEventRef.current = onEvent;
  }, [onEvent]);

  // ----------------------------------------------------------------
  // Event → Cache invalidation mapping
  // ----------------------------------------------------------------
  const handleEvent = (event: PosRealtimeEvent) => {
    setLastEventAt(event.at);

    switch (event.type) {
      case "ORDER_CREATED":
      case "ORDER_UPDATED":
      case "ORDER_SENT":
      case "ORDER_PAID":
      case "ORDER_CLOSED":
      case "ORDER_VOIDED":
      case "LINE_ADDED":
      case "LINE_UPDATED":
      case "LINE_REMOVED":
        if (event.orderId) {
          queryClient.invalidateQueries({
            queryKey: posKeys.order(event.orderId),
          });
        }
        break;

      case "TAB_OPENED":
      case "TAB_CLOSED":
        queryClient.invalidateQueries({ queryKey: posKeys.tabs() });
        if (event.orderId) {
          queryClient.invalidateQueries({
            queryKey: posKeys.order(event.orderId),
          });
        }
        break;

      case "PAYMENT_RECEIVED":
      case "PAYMENT_VOIDED":
        if (event.orderId) {
          queryClient.invalidateQueries({
            queryKey: posKeys.order(event.orderId),
          });
          queryClient.invalidateQueries({
            queryKey: posKeys.orderPayments(event.orderId),
          });
        }
        break;

      case "SHIFT_OPENED":
      case "SHIFT_CLOSED":
        queryClient.invalidateQueries({ queryKey: posKeys.initialize() });
        break;
    }

    // Always refresh tables after any order event — occupancy changes
    if (
      event.type.startsWith("ORDER_") ||
      event.type.startsWith("TAB_")
    ) {
      queryClient.invalidateQueries({
        queryKey: posKeys.tables(branchId ?? undefined),
      });
    }

    onEventRef.current?.(event);
  };

  // ----------------------------------------------------------------
  // WebSocket connection
  // ----------------------------------------------------------------
  useEffect(() => {
    if (!enabled || !branchId) return;

    const envUrl =
      typeof import.meta !== "undefined"
        ? (import.meta.env?.VITE_POS_WS_URL as string | undefined)
        : undefined;
    const finalUrl = wsUrl ?? envUrl;

    // ---------- Short-polling fallback ----------
    const startPolling = () => {
      if (pollingTimerRef.current) return;
      setStatus("polling");

      pollingTimerRef.current = window.setInterval(() => {
        // Refresh any orders the user currently has open
        queryClient.invalidateQueries({
          queryKey: posKeys.order(),
        });
        queryClient.invalidateQueries({
          queryKey: posKeys.tabs(),
        });
        queryClient.invalidateQueries({
          queryKey: posKeys.tables(branchId),
        });
      }, pollingInterval);
    };

    const stopPolling = () => {
      if (pollingTimerRef.current) {
        window.clearInterval(pollingTimerRef.current);
        pollingTimerRef.current = null;
      }
    };

    // ---------- WebSocket ----------
    if (!finalUrl) {
      startPolling();
      return () => {
        stopPolling();
      };
    }

    let cancelled = false;

    const connect = () => {
      if (cancelled) return;
      setStatus("connecting");

      try {
        const ws = new WebSocket(`${finalUrl}?branchId=${branchId}`);
        wsRef.current = ws;

        ws.onopen = () => {
          if (cancelled) {
            ws.close();
            return;
          }
          setStatus("connected");
          stopPolling();
        };

        ws.onmessage = (messageEvent) => {
          try {
            const parsed = JSON.parse(messageEvent.data) as PosRealtimeEvent;
            handleEvent(parsed);
          } catch {
            // Ignore malformed messages
          }
        };

        ws.onerror = () => {
          if (!cancelled) setStatus("error");
        };

        ws.onclose = () => {
          if (cancelled) return;
          setStatus("disconnected");
          startPolling();

          // Retry after 5s
          reconnectTimerRef.current = window.setTimeout(() => {
            if (!cancelled) connect();
          }, 5000);
        };
      } catch {
        // Connection threw synchronously
        setStatus("error");
        startPolling();
      }
    };

    connect();

    // ---------- Cleanup ----------
    return () => {
      cancelled = true;

      if (reconnectTimerRef.current) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }

      stopPolling();

      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {
          /* ignore */
        }
        wsRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branchId, enabled, wsUrl, pollingInterval]);

  // ----------------------------------------------------------------
  // Manual reconnect
  // ----------------------------------------------------------------
  const reconnect = () => {
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        /* ignore */
      }
      wsRef.current = null;
    }
    // The onclose handler will trigger a new connection attempt
  };

  return {
    status,
    lastEventAt,
    reconnect,
  };
}
