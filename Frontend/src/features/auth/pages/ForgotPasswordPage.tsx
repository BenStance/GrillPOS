// /features/auth/pages/ForgotPasswordPage.tsx
import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { AlertCircle, ArrowLeft, Mail, MailCheck, Moon, Send, Shield, Sun } from "lucide-react";
import { useTranslation } from "@/app/providers/LanguageProvider";
import { useTheme } from "@/app/providers/ThemeProvider";
import { AuthShowcase } from "@/features/auth/components/AuthShowcase";
import { authApi } from "@/features/auth/api/auth.api";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import type { ApiError } from "@/types/api.types";
import logo from "@/assets/images/logo.png";

const RESEND_SECONDS = 60;

export function ForgotPasswordPage() {
  const { t } = useTranslation();
  const { isDark, toggleMode, colorPalette } = useTheme();

  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const primaryColor = colorPalette?.primary || "#C73A2B";
  const accentColor = colorPalette?.accent || "#D4A843";
  const highlight = isDark ? accentColor : primaryColor;
  const brand = `linear-gradient(135deg, ${primaryColor}, ${accentColor})`;

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const sendLink = async () => {
    setError(null);
    setIsSubmitting(true);
    try {
      await authApi.forgotPassword({ email: email.trim().toLowerCase() });
      setSubmitted(true);
      setCooldown(RESEND_SECONDS);
    } catch (caught: unknown) {
      const { statusCode } = caught as ApiError;
      if (statusCode === 429) {
        setError(t("forgotPassword.tooMany", "Too many requests. Please wait before trying again."));
      } else if (statusCode === 503) {
        setError(t("forgotPassword.emailUnavailable", "The email service is currently unavailable. Please try again later."));
      } else if (!statusCode) {
        setError(t("login.connectionError", "Unable to reach the sign-in service. Check your connection and try again."));
      } else {
        setError(t("forgotPassword.error", "Unable to process the request."));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError(t("forgotPassword.invalidEmail", "Enter a valid email address."));
      return;
    }
    void sendLink();
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="grid min-h-[100dvh] w-full lg:grid-cols-[1.1fr_1fr]">
        <AuthShowcase primary={primaryColor} accent={accentColor} />

        <main
          className="relative flex items-center justify-center overflow-hidden px-4 py-20 sm:px-8"
          style={{
            background: isDark
              ? "linear-gradient(150deg, #0F0A08, #1F140F 55%, #0F0A08)"
              : "linear-gradient(150deg, #FBF9F6, #F3EBE3 55%, #FBF9F6)",
          }}
        >
          <motion.div
            aria-hidden="true"
            animate={{ x: [0, 50, 0], y: [0, 30, 0] }}
            transition={{ duration: 14, repeat: Infinity }}
            className="absolute -right-24 -top-24 h-80 w-80 rounded-full opacity-25 blur-3xl"
            style={{ background: brand }}
          />
          <motion.div
            aria-hidden="true"
            animate={{ x: [0, -40, 0], y: [0, -30, 0] }}
            transition={{ duration: 18, repeat: Infinity }}
            className="absolute -bottom-32 -left-24 h-80 w-80 rounded-full opacity-20 blur-3xl"
            style={{ background: brand }}
          />

          <Link to="/" className="absolute left-4 top-5 flex items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-foreground lg:hidden">
            <ArrowLeft className="h-4 w-4" />
            {t("login.backHome", "Back to home")}
          </Link>
          <motion.button
            type="button"
            onClick={toggleMode}
            whileTap={{ scale: 0.85, rotate: 45 }}
            aria-label="Toggle theme"
            className="absolute right-4 top-4 rounded-xl border p-2.5 shadow-md backdrop-blur-md"
            style={{ borderColor: `${highlight}40`, color: highlight }}
          >
            {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </motion.button>

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="relative w-full max-w-md rounded-[2rem] p-px shadow-2xl"
            style={{ background: `linear-gradient(150deg, ${primaryColor}70, transparent 40%, transparent 60%, ${accentColor}80)` }}
          >
            <div
              className="rounded-[2rem] p-6 backdrop-blur-xl sm:p-9"
              style={{
                background: isDark
                  ? "linear-gradient(160deg, rgba(38,26,20,.96), rgba(22,15,11,.94))"
                  : "linear-gradient(160deg, rgba(255,255,255,.98), rgba(255,250,245,.93))",
              }}
            >
              <header className="mb-7 text-center">
                <Link to="/" className="inline-block transition-transform hover:scale-105">
                  <img src={logo} alt="GrillPOS" className="h-14 w-auto" style={{ filter: `drop-shadow(0 6px 16px ${highlight}50)` }} />
                </Link>
                <h1 className="mt-4 text-3xl font-black tracking-tight text-foreground">
                  {submitted
                    ? t("forgotPassword.checkEmail", "Check your email")
                    : t("forgotPassword.title", "Forgot your password?")}
                </h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  {submitted
                    ? t("forgotPassword.sent", "If an active account exists for that address, reset instructions have been sent.")
                    : t("forgotPassword.subtitle", "Enter your account email and we will send secure reset instructions.")}
                </p>
              </header>

              <div aria-live="polite">
                {error && (
                  <motion.div key={error} animate={{ x: [0, -10, 10, -6, 6, 0] }} className="mb-4">
                    <Alert variant="error" className="text-sm">
                      <AlertCircle className="h-4 w-4" />
                      <span>{error}</span>
                    </Alert>
                  </motion.div>
                )}
              </div>

              <AnimatePresence mode="wait" initial={false}>
                {submitted ? (
                  <motion.div key="sent" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} className="space-y-4 text-center">
                    <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full text-white shadow-lg" style={{ background: brand }}>
                      <MailCheck className="h-8 w-8" />
                    </span>
                    <p className="break-all font-bold text-foreground">{email.trim().toLowerCase()}</p>
                    <p className="text-sm text-muted-foreground">
                      {t("forgotPassword.expiry", "The secure reset link expires after 15 minutes.")}
                    </p>
                    <Button
                      type="button"
                      size="lg"
                      fullWidth
                      isLoading={isSubmitting}
                      loadingText={t("forgotPassword.sending", "Sending instructions...")}
                      disabled={cooldown > 0 || isSubmitting}
                      onClick={() => void sendLink()}
                      style={{ background: brand }}
                    >
                      {cooldown > 0
                        ? `${t("forgotPassword.resendIn", "Resend in")} ${cooldown}s`
                        : t("forgotPassword.resend", "Resend email")}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      fullWidth
                      disabled={isSubmitting}
                      onClick={() => {
                        setSubmitted(false);
                        setError(null);
                        setCooldown(0);
                      }}
                    >
                      {t("forgotPassword.tryAgain", "Use another email")}
                    </Button>
                  </motion.div>
                ) : (
                  <motion.form key="form" initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} className="space-y-5" onSubmit={handleSubmit} noValidate>
                    <Input
                      type="email"
                      name="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setError(null);
                      }}
                      label={t("forgotPassword.email", "Email address")}
                      placeholder={t("login.emailPlaceholder", "Enter your email")}
                      leftIcon={<Mail className="h-4 w-4" />}
                      autoComplete="email"
                      autoFocus
                      required
                      disabled={isSubmitting}
                    />
                    <Button
                      type="submit"
                      size="lg"
                      fullWidth
                      isLoading={isSubmitting}
                      loadingText={t("forgotPassword.sending", "Sending instructions...")}
                      icon={<Send className="h-4 w-4" />}
                      iconPosition="right"
                      className="shadow-lg"
                      style={{ background: brand }}
                    >
                      {t("forgotPassword.submit", "Send reset instructions")}
                    </Button>
                  </motion.form>
                )}
              </AnimatePresence>

              <p className="mt-6 text-center">
                <Link to="/login" className="inline-flex items-center gap-2 text-sm font-bold hover:underline" style={{ color: highlight }}>
                  <ArrowLeft className="h-4 w-4" />
                  {t("forgotPassword.back", "Back to sign in")}
                </Link>
              </p>

              <div className="mt-6">
                <div className="h-px" style={{ background: `linear-gradient(90deg, transparent, ${highlight}50, transparent)` }} />
                <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                  <Shield className="h-3.5 w-3.5" style={{ color: highlight }} />
                  {t("login.secureLogin", "Secure Login")}
                </p>
              </div>
            </div>
          </motion.div>
        </main>
      </div>
    </MotionConfig>
  );
}

export default ForgotPasswordPage;
