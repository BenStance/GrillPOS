// /features/sales/pages/ReceiptPage.tsx
import { useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Printer,
  Receipt as ReceiptIcon,
  RefreshCw,
  Download,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Alert } from "@/components/ui/Alert";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { useTheme } from "@/app/providers/ThemeProvider";
import { ReceiptView } from "../components/ReceiptView";
import { posApi } from "../api/pos.api";
import { posKeys } from "../api/pos.keys";
import type { PosReceipt } from "../types/pos.types";

export default function ReceiptPage() {
  const { orderId = "" } = useParams();
  const navigate = useNavigate();
  const { colorPalette } = useTheme();
  const primaryColor = colorPalette?.primary || "#C73A2B";

  const query = useQuery({
    queryKey: posKeys.orderReceipt(orderId),
    queryFn: ({ signal }) => posApi.receipt(orderId, { signal }),
    enabled: !!orderId,
    staleTime: 60_000,
  });

  const receipt = query.data?.data as PosReceipt | undefined;

  // ---- Loading ----
  if (query.isPending) {
    return (
      <LoadingScreen
        fullScreen
        text="Loading official receipt..."
      />
    );
  }

  // ---- Error / not found ----
  if (!receipt) {
    return (
      <div className="mx-auto max-w-md px-4 py-8">
        <Alert variant="error" title="Receipt unavailable">
          We could not load this receipt. It may have been removed, or you may
          not have permission to view it.
        </Alert>
        <div className="flex gap-2 mt-4">
          <Button
            variant="outline"
            onClick={() => navigate(-1)}
            className="flex-1"
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="ml-1.5">Back</span>
          </Button>
          <Button onClick={() => query.refetch()} className="flex-1">
            <RefreshCw className="h-4 w-4" />
            <span className="ml-1.5">Retry</span>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6 sm:py-8 print:max-w-none print:p-0">
      {/* ================================================================
          PAGE HEADER (hidden on print)
      ================================================================ */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-6 print:hidden"
      >
        <div className="flex items-center gap-3 mb-4">
          <div
            className="flex h-10 w-10 items-center justify-center rounded-xl flex-shrink-0"
            style={{
              background: `linear-gradient(135deg, ${primaryColor}, ${primaryColor}dd)`,
              color: "white",
            }}
          >
            <ReceiptIcon className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-lg sm:text-xl font-bold text-foreground">
              Sale Receipt
            </h1>
            <p className="text-xs text-muted-foreground">
              {receipt.receiptNumber} · {receipt.order.orderNumber}
            </p>
          </div>
          <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-success/10 px-3 py-1 text-[11px] font-semibold text-success">
            <CheckCircle2 className="h-3 w-3" />
            Complete
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(-1)}
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="ml-1.5">Back</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => query.refetch()}
            disabled={query.isFetching}
          >
            <RefreshCw
              className={`h-4 w-4 ${query.isFetching ? "animate-spin" : ""}`}
            />
            <span className="hidden sm:inline ml-1.5">Refresh</span>
          </Button>
          <div className="flex-1" />
          <Button size="sm" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            <span className="ml-1.5">Print Receipt</span>
          </Button>
        </div>
      </motion.div>

      {/* ================================================================
          RECEIPT PREVIEW
      ================================================================ */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
      >
        <Card
          padding="lg"
          className="print:shadow-none print:border-0 print:p-0 print:bg-transparent"
        >
          <div className="flex justify-center">
            <ReceiptView receipt={receipt} />
          </div>
        </Card>
      </motion.div>

      {/* ================================================================
          FOOTER ACTIONS (hidden on print)
      ================================================================ */}
      <div className="mt-6 flex flex-col sm:flex-row gap-2 print:hidden">
        <Button
          variant="outline"
          onClick={() => navigate(`/pos/orders/${receipt.order.id}`)}
          className="flex-1"
        >
          <ReceiptIcon className="h-4 w-4" />
          <span className="ml-1.5">View Order</span>
        </Button>
        <Button
          onClick={() => window.print()}
          className="flex-1"
        >
          <Printer className="h-4 w-4" />
          <span className="ml-1.5">Print</span>
        </Button>
      </div>

      <p className="mt-4 text-center text-[11px] text-muted-foreground print:hidden">
        Tip: use your browser's Print dialog to save this receipt as a PDF.
      </p>
    </div>
  );
}