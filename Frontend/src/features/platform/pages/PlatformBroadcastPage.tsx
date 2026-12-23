import { createId } from "@/lib/random-id";
// /features/platform/pages/PlatformBroadcastPage.tsx
import { useState, type FormEvent, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useTranslation } from "@/app/providers/LanguageProvider";
import {
  Megaphone,
  Send,
  ShieldCheck,
  Users,
  Building2,
  Info,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Clock,
  Sparkles,
  MessageSquare,
  Globe,
  X,
} from "lucide-react";
import {
  platformApi,
  type PlatformBroadcastInput,
} from "@/features/platform/api/platform.api";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Alert";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { useTheme } from "@/app/providers/ThemeProvider";
import type { ApiError } from "@/types/api.types";

// ============================================================================
// CONSTANTS
// ============================================================================

const TITLE_MAX = 200;
const MESSAGE_MAX = 2000;
const ACTION_URL_MAX = 500;

const AUDIENCE_OPTIONS: Array<{
  value: PlatformBroadcastInput["audience"];
  label: string;
  description: string;
  icon: React.ComponentType<{
    className?: string;
    style?: React.CSSProperties;
  }>;
  color: string;
}> = [
  {
    value: "BUSINESS_OWNERS",
    label: "Business Owners",
    description: "Reaches the owner of every business on the platform.",
    icon: Building2,
    color: "#C73A2B",
  },
  {
    value: "ALL_USERS",
    label: "All Active Users",
    description: "Reaches every active user across all businesses.",
    icon: Users,
    color: "#3A6B8C",
  },
];

// ============================================================================
// MAIN PAGE
// ============================================================================

export function PlatformBroadcastPage() {
  const { t } = useTranslation();
  const { colorPalette } = useTheme();
  const { showToast } = useToast();

  const primaryColor = colorPalette?.primary || "#C73A2B";
  const accentColor = colorPalette?.accent || "#D4A843";

  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [actionUrl, setActionUrl] = useState("");
  const [audience, setAudience] =
    useState<PlatformBroadcastInput["audience"]>("BUSINESS_OWNERS");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [lastResult, setLastResult] = useState<{
    count: number;
    title: string;
    audience: PlatformBroadcastInput["audience"];
    at: string;
  } | null>(null);

  // ---- Validation ----
  const validation = useMemo(() => {
    const errors: Record<string, string> = {};
    if (title.trim().length < 3) {
      errors.title = t(
        "platform.broadcast.validation.title",
        "Title must be at least 3 characters",
      );
    }
    if (message.trim().length < 3) {
      errors.message = t(
        "platform.broadcast.validation.message",
        "Message must be at least 3 characters",
      );
    }
    const normalizedActionUrl = actionUrl.trim();
    const isValidActionUrl =
      /^https?:\/\//i.test(normalizedActionUrl) ||
      (normalizedActionUrl.startsWith("/") &&
        !normalizedActionUrl.startsWith("//"));

    if (normalizedActionUrl && !isValidActionUrl) {
      errors.actionUrl = t(
        "platform.broadcast.validation.actionUrl",
        "Must start with / or http(s)://",
      );
    }
    return {
      errors,
      isValid: Object.keys(errors).length === 0,
    };
  }, [title, message, actionUrl, t]);

  // ---- Handlers ----
  const resetForm = () => {
    setTitle("");
    setMessage("");
    setActionUrl("");
    setAudience("BUSINESS_OWNERS");
  };

  const handleOpenConfirm = (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (!validation.isValid) return;
    setConfirmOpen(true);
  };

  const handleConfirmSend = async () => {
    setBusy(true);
    setError("");
    try {
      const response = await platformApi.broadcast(
        {
          title: title.trim(),
          message: message.trim(),
          audience,
          actionUrl: actionUrl.trim() || undefined,
        },
        { idempotencyKey: createId() },
      );

      const count = response.data.recipientCount;
      setLastResult({
        count,
        title: title.trim(),
        audience,
        at: new Date().toISOString(),
      });

      showToast(
        t("platform.broadcast.sent", {
          defaultValue: "Broadcast delivered to {{count}} account(s)",
          count,
        }),
        "success",
      );

      setConfirmOpen(false);
      resetForm();
    } catch (caught) {
      const err = caught as ApiError;
      setError(err.message || "Broadcast failed");
      showToast(err.message || "Broadcast failed", "error");
    } finally {
      setBusy(false);
    }
  };

  const selectedAudience = AUDIENCE_OPTIONS.find((o) => o.value === audience)!;
  const SelectedAudienceIcon = selectedAudience.icon;

  return (
    <div className="space-y-6 pb-10">
      {/* ================================================================
          HEADER
      ================================================================ */}
      <PageHeader
        title={t("platform.broadcast.title", "Broadcast Notification")}
        subtitle={t(
          "platform.broadcast.subtitle",
          "Send an official in-app announcement across the GrillQ platform.",
        )}
        icon={<Megaphone className="h-6 w-6" />}
      />

      {/* ================================================================
          WARNING BANNER
      ================================================================ */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <div className="flex items-start gap-3 p-3.5 rounded-xl border border-warning/25 bg-warning/5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-warning/15 text-warning flex-shrink-0">
            <AlertTriangle className="h-4 w-4" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-warning">
              {t(
                "platform.broadcast.warningTitle",
                "Broadcasts cannot be recalled",
              )}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {t(
                "platform.broadcast.warningDesc",
                "Confirm the audience and wording before sending. Every broadcast is permanently logged in the audit trail.",
              )}
            </p>
          </div>
        </div>
      </motion.div>

      {/* ================================================================
          LAST RESULT CARD
      ================================================================ */}
      <AnimatePresence>
        {lastResult && (
          <motion.div
            initial={{ opacity: 0, y: -10, height: 0 }}
            animate={{ opacity: 1, y: 0, height: "auto" }}
            exit={{ opacity: 0, y: -10, height: 0 }}
          >
            <Card
              className="relative overflow-hidden"
              style={{
                borderColor: "#2D7D4640",
                background: "#2D7D4608",
              }}
            >
              <div className="absolute -top-12 -right-12 w-32 h-32 rounded-full blur-3xl opacity-20 bg-success" />
              <div className="relative flex items-start gap-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-success/15 text-success flex-shrink-0">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <p className="text-sm font-semibold text-foreground">
                      {t(
                        "platform.broadcast.sentSuccess",
                        "Broadcast delivered successfully",
                      )}
                    </p>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">
                      "{lastResult.title}"
                    </span>{" "}
                    · {lastResult.count}{" "}
                    {lastResult.count === 1
                      ? t("platform.broadcast.recipient", "recipient")
                      : t("platform.broadcast.recipients", "recipients")}{" "}
                    ·{" "}
                    {lastResult.audience === "BUSINESS_OWNERS"
                      ? t(
                          "platform.broadcast.ownersOnly",
                          "Business owners only",
                        )
                      : t("platform.broadcast.allUsers", "All active users")}
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-1">
                    {new Date(lastResult.at).toLocaleString()}
                  </p>
                </div>
                <button
                  onClick={() => setLastResult(null)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-surface-secondary transition-colors text-muted-foreground"
                  aria-label={t("common.dismiss", "Dismiss")}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================================================================
          ERROR
      ================================================================ */}
      {error && (
        <Alert variant="error" dismissible onDismiss={() => setError("")}>
          {error}
        </Alert>
      )}

      {/* ================================================================
          MAIN FORM
      ================================================================ */}
      <div className="grid gap-5 lg:grid-cols-3">
        {/* ================= FORM (2/3) ================= */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="lg:col-span-2"
        >
          <Card>
            <form className="space-y-5" onSubmit={handleOpenConfirm}>
              {/* Section: Content */}
              <div className="flex items-center gap-2 mb-1">
                <div
                  className="flex h-8 w-8 items-center justify-center rounded-lg"
                  style={{
                    background: `${primaryColor}15`,
                    color: primaryColor,
                  }}
                >
                  <MessageSquare className="h-4 w-4" />
                </div>
                <h3 className="text-base font-semibold text-foreground">
                  {t(
                    "platform.broadcast.contentSection",
                    "Notification Content",
                  )}
                </h3>
              </div>

              <Input
                label={t(
                  "platform.broadcast.fields.title",
                  "Notification Title",
                )}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                minLength={3}
                maxLength={TITLE_MAX}
                placeholder={t(
                  "platform.broadcast.titlePlaceholder",
                  "e.g., Scheduled maintenance on Sunday",
                )}
                error={title.length > 0 ? validation.errors.title : undefined}
                helper={`${title.length}/${TITLE_MAX}`}
                required
              />

              <div>
                <label className="block text-xs font-medium text-foreground mb-1.5">
                  {t("platform.broadcast.fields.message", "Message")}{" "}
                  <span className="text-destructive">*</span>
                </label>
                <textarea
                  className="min-h-40 w-full resize-y rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  minLength={3}
                  maxLength={MESSAGE_MAX}
                  placeholder={t(
                    "platform.broadcast.messagePlaceholder",
                    "Write the announcement clearly and concisely...",
                  )}
                  required
                />
                <div className="flex items-center justify-between mt-1.5">
                  <span className="text-[11px] text-destructive">
                    {message.length > 0 ? validation.errors.message : ""}
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    {message.length}/{MESSAGE_MAX}
                  </span>
                </div>
              </div>

              <Input
                label={t(
                  "platform.broadcast.fields.actionUrl",
                  "Action URL (optional)",
                )}
                placeholder="/notifications or https://grillq.co.tz/help"
                value={actionUrl}
                onChange={(e) => setActionUrl(e.target.value)}
                maxLength={ACTION_URL_MAX}
                error={
                  actionUrl.length > 0 ? validation.errors.actionUrl : undefined
                }
                helper={t(
                  "platform.broadcast.actionUrlHint",
                  "Where users should go after reading this notification",
                )}
                leftIcon={<ExternalLink className="h-4 w-4" />}
              />

              {/* Section: Audience */}
              <div className="pt-4 border-t border-border">
                <div className="flex items-center gap-2 mb-3">
                  <div
                    className="flex h-8 w-8 items-center justify-center rounded-lg"
                    style={{
                      background: `${accentColor}15`,
                      color: accentColor,
                    }}
                  >
                    <Users className="h-4 w-4" />
                  </div>
                  <h3 className="text-base font-semibold text-foreground">
                    {t("platform.broadcast.audienceSection", "Audience")}
                  </h3>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {AUDIENCE_OPTIONS.map((option) => {
                    const Icon = option.icon;
                    const selected = audience === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => setAudience(option.value)}
                        className={`text-left p-3.5 rounded-xl border-2 transition-all ${
                          selected
                            ? "border-primary bg-primary/5"
                            : "border-border bg-surface hover:border-primary/40"
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <div
                            className="flex h-10 w-10 items-center justify-center rounded-lg flex-shrink-0"
                            style={{
                              background: selected
                                ? `${primaryColor}20`
                                : "var(--muted-background)",
                              color: selected
                                ? primaryColor
                                : "var(--muted-foreground)",
                            }}
                          >
                            <Icon className="h-5 w-5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-semibold text-foreground">
                                {option.label}
                              </p>
                              {selected && (
                                <CheckCircle2
                                  className="h-4 w-4 flex-shrink-0"
                                  style={{ color: primaryColor }}
                                />
                              )}
                            </div>
                            <p className="text-[11px] text-muted-foreground mt-0.5">
                              {option.description}
                            </p>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Section: Security Notice */}
              <div className="flex items-start gap-3 p-3 rounded-xl bg-information/5 border border-information/20">
                <ShieldCheck className="h-4 w-4 text-information flex-shrink-0 mt-0.5" />
                <p className="text-xs text-muted-foreground">
                  {t(
                    "platform.broadcast.securityNotice",
                    "The backend independently verifies the Platform Admin role and writes an audit record for every broadcast.",
                  )}
                </p>
              </div>

              {/* Submit */}
              <Button
                type="submit"
                fullWidth
                size="lg"
                disabled={!validation.isValid || busy}
              >
                <Send className="h-4 w-4" />
                <span className="ml-2">
                  {t("platform.broadcast.sendBtn", "Send Broadcast")}
                </span>
              </Button>
            </form>
          </Card>
        </motion.div>

        {/* ================= PREVIEW (1/3) ================= */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="lg:col-span-1"
        >
          <div className="lg:sticky lg:top-6 space-y-4">
            <Card>
              <div className="flex items-center gap-2 mb-4">
                <div
                  className="flex h-8 w-8 items-center justify-center rounded-lg"
                  style={{
                    background: `${primaryColor}15`,
                    color: primaryColor,
                  }}
                >
                  <Sparkles className="h-4 w-4" />
                </div>
                <h3 className="text-sm font-semibold text-foreground">
                  {t("platform.broadcast.preview", "Preview")}
                </h3>
              </div>

              {/* Notification Preview */}
              <div className="rounded-xl border border-border bg-surface-secondary/50 p-3.5">
                <div className="flex items-start gap-3">
                  <div
                    className="flex h-9 w-9 items-center justify-center rounded-lg flex-shrink-0"
                    style={{
                      background: `linear-gradient(135deg, ${primaryColor}, ${accentColor})`,
                      color: "var(--primary-foreground)",
                    }}
                  >
                    <Megaphone className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-foreground break-words">
                      {title.trim() ||
                        t(
                          "platform.broadcast.previewTitle",
                          "Your notification title",
                        )}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1 leading-relaxed break-words whitespace-pre-wrap">
                      {message.trim() ||
                        t(
                          "platform.broadcast.previewMessage",
                          "Your notification message will appear here as recipients will see it.",
                        )}
                    </p>
                    {actionUrl.trim() && (
                      <p
                        className="text-[11px] font-medium mt-2 truncate"
                        style={{ color: primaryColor }}
                      >
                        → {actionUrl.trim()}
                      </p>
                    )}
                    <div className="flex items-center gap-1.5 mt-2 text-[10px] text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      {t("platform.broadcast.justNow", "Just now")}
                    </div>
                  </div>
                </div>
              </div>
            </Card>

            {/* Audience Summary */}
            <Card>
              <div className="flex items-center gap-2 mb-3">
                <Globe className="h-4 w-4 text-muted-foreground" />
                <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wide">
                  {t("platform.broadcast.delivery", "Delivery")}
                </h3>
              </div>
              <div className="space-y-2.5">
                <div className="flex items-center gap-2.5">
                  <div
                    className="flex h-8 w-8 items-center justify-center rounded-lg"
                    style={{
                      background: `${selectedAudience.color}15`,
                      color: selectedAudience.color,
                    }}
                  >
                    <SelectedAudienceIcon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-foreground">
                      {selectedAudience.label}
                    </p>
                    <p className="text-[10px] text-muted-foreground">
                      {selectedAudience.description}
                    </p>
                  </div>
                </div>
              </div>
            </Card>

            {/* Tips */}
            <Card>
              <div className="flex items-center gap-2 mb-3">
                <Info className="h-4 w-4 text-muted-foreground" />
                <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wide">
                  {t("platform.broadcast.tips", "Best Practices")}
                </h3>
              </div>
              <ul className="space-y-2 text-xs text-muted-foreground">
                <li className="flex items-start gap-2">
                  <span
                    className="h-1.5 w-1.5 rounded-full mt-1.5 flex-shrink-0"
                    style={{ background: primaryColor }}
                  />
                  {t(
                    "platform.broadcast.tip1",
                    "Keep titles under 60 characters for better visibility.",
                  )}
                </li>
                <li className="flex items-start gap-2">
                  <span
                    className="h-1.5 w-1.5 rounded-full mt-1.5 flex-shrink-0"
                    style={{ background: primaryColor }}
                  />
                  {t(
                    "platform.broadcast.tip2",
                    "State the action clearly if you're including a URL.",
                  )}
                </li>
                <li className="flex items-start gap-2">
                  <span
                    className="h-1.5 w-1.5 rounded-full mt-1.5 flex-shrink-0"
                    style={{ background: primaryColor }}
                  />
                  {t(
                    "platform.broadcast.tip3",
                    "Use Business Owners audience for policy or billing changes.",
                  )}
                </li>
              </ul>
            </Card>
          </div>
        </motion.div>
      </div>

      {/* ================================================================
          CONFIRMATION MODAL
      ================================================================ */}
      <Modal
        isOpen={confirmOpen}
        onClose={() => !busy && setConfirmOpen(false)}
        title={t("platform.broadcast.confirmTitle", "Confirm Broadcast")}
        size="md"
        className="border border-border bg-card"
        contentClassName="bg-card"
      >
        <div className="space-y-5">
          <div className="flex items-start gap-3 p-3 rounded-xl bg-warning/5 border border-warning/20">
            <AlertTriangle className="h-5 w-5 text-warning flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-foreground">
                {t(
                  "platform.broadcast.confirmWarning",
                  "This broadcast will be sent immediately and cannot be recalled.",
                )}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {t(
                  "platform.broadcast.confirmWarningDesc",
                  "Please review the details below before confirming.",
                )}
              </p>
            </div>
          </div>

          {/* Summary */}
          <div className="rounded-xl border border-border p-3.5 space-y-3">
            <div>
              <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide mb-1">
                {t("platform.broadcast.fields.title", "Title")}
              </p>
              <p className="text-sm font-semibold text-foreground break-words">
                {title.trim()}
              </p>
            </div>
            <div className="pt-3 border-t border-border">
              <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide mb-1">
                {t("platform.broadcast.fields.message", "Message")}
              </p>
              <p className="text-xs text-foreground break-words whitespace-pre-wrap max-h-32 overflow-y-auto">
                {message.trim()}
              </p>
            </div>
            <div className="pt-3 border-t border-border flex items-center justify-between">
              <div>
                <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide mb-0.5">
                  {t("platform.broadcast.audienceLabel", "Audience")}
                </p>
                <div className="flex items-center gap-1.5">
                  <SelectedAudienceIcon
                    className="h-3.5 w-3.5"
                    // style={{ color: selectedAudience.color }}
                    style={{ color: primaryColor }}
                  />
                  <p className="text-xs font-medium text-foreground">
                    {selectedAudience.label}
                  </p>
                </div>
              </div>
              {actionUrl.trim() && (
                <div className="text-right min-w-0 max-w-[50%]">
                  <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide mb-0.5">
                    {t("platform.broadcast.actionUrlLabel", "Action URL")}
                  </p>
                  <p className="text-xs font-mono text-foreground truncate">
                    {actionUrl.trim()}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Buttons */}
          <div className="flex flex-col sm:flex-row gap-2 justify-end pt-4 border-t border-border">
            <Button
              variant="ghost"
              onClick={() => setConfirmOpen(false)}
              disabled={busy}
            >
              {t("common.cancel", "Cancel")}
            </Button>
            <Button
              onClick={handleConfirmSend}
              isLoading={busy}
              loadingText={t("platform.broadcast.sending", "Sending...")}
            >
              <Send className="h-4 w-4" />
              <span className="ml-1.5">
                {t("platform.broadcast.confirmSend", "Send Broadcast")}
              </span>
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export default PlatformBroadcastPage;
