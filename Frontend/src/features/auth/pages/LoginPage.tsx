// /features/auth/pages/LoginPage.tsx
import { useEffect, useState, type ChangeEvent, type FormEvent, type KeyboardEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { useTranslation } from "@/app/providers/LanguageProvider";
import { useTheme } from "@/app/providers/ThemeProvider";
import { useAuthContext } from "@/features/auth/context/AuthContext";
import { getLoginDestination } from "@/app/router/route-access";
import { routes } from "@/app/router/routes";
import { useAuthStore } from "@/stores/auth.store";
import { authApi } from "@/features/auth/api/auth.api";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Alert";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import type { ApiError } from "@/types/api.types";
import {
  Activity, AlertCircle, ArrowLeft, ArrowRight, BarChart3, Bell, CheckCircle2,
  Eye, EyeOff, Lock, Mail, Moon, Shield, Sun,
} from "lucide-react";
import logo from "@/assets/images/logo.png";
import heroBar from "@/assets/images/landing/hero-bar.jpg";
import grill from "@/assets/images/landing/grill.jpg";
import cocktails from "@/assets/images/landing/cocktails.jpg";

interface LoginFormData {
  email: string;
  password: string;
  rememberMe?: boolean;
}

/* Seeded logins for local development. The DEV check keeps them out of production builds. */
const DEV_CREDENTIALS = import.meta.env.DEV
  ? [
      { role: "PLATFORM_ADMIN", label: "Admin", email: "23ycnsale@gmail.com", password: "GrillQDemo@2026" },
      { role: "OWNER", label: "Owner", email: "owner.lakeside@demo.grillq.co.tz", password: "GrillQDemo@2026" },
      { role: "MANAGER", label: "Manager", email: "manager.lakeside@demo.grillq.local", password: "GrillQRole@2026" },
      { role: "CASHIER", label: "Cashier", email: "cashier.lakeside@demo.grillq.local", password: "GrillQRole@2026" },
      { role: "WAITER", label: "Waiter", email: "waiter.lakeside@demo.grillq.local", password: "GrillQRole@2026" },
      { role: "BARTENDER", label: "Bartender", email: "bartender.lakeside@demo.grillq.local", password: "GrillQRole@2026" },
      { role: "STOREKEEPER", label: "Storekeeper", email: "storekeeper.lakeside@demo.grillq.local", password: "GrillQRole@2026" },
      { role: "KITCHEN_STAFF", label: "Kitchen Staff", email: "kitchen.lakeside@demo.grillq.local", password: "GrillQRole@2026" },
      { role: "ACCOUNTANT", label: "Accountant", email: "accountant.lakeside@demo.grillq.local", password: "GrillQRole@2026" },
    ]
  : [];

const SLIDES = [
  {
    image: heroBar, icon: Activity,
    key: "operations", title: "Real-Time Operations",
    desc: "See sales, stock and order status as they happen.",
  },
  {
    image: grill, icon: BarChart3,
    key: "analytics", title: "Business Analytics",
    desc: "Daily, monthly and annual reports in one dashboard.",
  },
  {
    image: cocktails, icon: Bell,
    key: "notifications", title: "Smart Notifications",
    desc: "Alerts for low stock, subscription expiry and failed logins.",
  },
];

const EASE = [0.22, 1, 0.36, 1] as const;

const rise = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } },
};

/* ================================================================== */
/*  Left panel: photo slideshow that explains the product              */
/* ================================================================== */
function Showcase({ primary, accent }: { primary: string; accent: string }) {
  const { t } = useTranslation();
  const [index, setIndex] = useState(0);
  const slide = SLIDES[index];

  useEffect(() => {
    const timer = setTimeout(() => setIndex((i) => (i + 1) % SLIDES.length), 6000);
    return () => clearTimeout(timer);
  }, [index]);

  return (
    <aside className="hidden overflow-hidden bg-[#0F0A08] text-white lg:sticky lg:top-0 lg:h-[100dvh] lg:flex lg:flex-col lg:justify-between lg:p-12">
      <AnimatePresence initial={false}>
        <motion.img
          key={index}
          src={slide.image}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          initial={{ opacity: 0, scale: 1.15 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ opacity: { duration: 1.2 }, scale: { duration: 7, ease: "linear" } }}
        />
      </AnimatePresence>

      {/* Linear-gradient overlays */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#0F0A08] via-[#0F0A08]/60 to-[#0F0A08]/30" />
      <div
        className="absolute inset-0 opacity-60 mix-blend-soft-light"
        style={{ background: `linear-gradient(135deg, ${primary} 0%, transparent 55%, ${accent} 100%)` }}
      />

      <Link to="/" className="relative inline-flex w-fit items-center gap-2 text-sm font-semibold text-white/80 transition hover:text-white">
        <ArrowLeft className="h-4 w-4" />
        {t("login.backHome", "Back to home")}
      </Link>

      <div className="relative max-w-lg">
        <h2 className="text-4xl font-black leading-tight tracking-tight xl:text-5xl">
          {t("login.panelTitle", "Your bar and grill,")}{" "}
          <span className="bg-clip-text text-transparent" style={{ backgroundImage: `linear-gradient(90deg, ${accent}, #ff7a45)` }}>
            {t("login.panelHighlight", "under control.")}
          </span>
        </h2>

        <div className="mt-8 min-h-[104px]">
          <AnimatePresence mode="wait">
            <motion.div
              key={slide.key}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.35 }}
              className="flex items-start gap-4 rounded-2xl border border-white/15 bg-gradient-to-br from-white/15 to-white/5 p-5 backdrop-blur-xl"
            >
              <span className="rounded-xl p-3" style={{ background: `linear-gradient(135deg, ${primary}, ${accent})` }}>
                <slide.icon className="h-6 w-6" />
              </span>
              <span>
                <span className="block font-bold">{t(`landing.features.${slide.key}.title`, slide.title)}</span>
                <span className="mt-1 block text-sm text-white/75">{t(`login.slides.${slide.key}`, slide.desc)}</span>
              </span>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Progress indicators */}
        <div className="mt-6 flex gap-2">
          {SLIDES.map((s, i) => (
            <button key={s.key} type="button" onClick={() => setIndex(i)} aria-label={s.title} className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/20">
              {i === index && (
                <motion.span
                  className="block h-full origin-left"
                  style={{ background: `linear-gradient(90deg, ${primary}, ${accent})` }}
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 6, ease: "linear" }}
                />
              )}
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
}

/* ================================================================== */
/*  Login page                                                         */
/* ================================================================== */
export function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { isDark, toggleMode, colorPalette } = useTheme();
  const { setAuth, isLoading: authLoading } = useAuthContext();

  const [formData, setFormData] = useState<LoginFormData>({ email: "", password: "", rememberMe: false });
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [selectedDemoRole, setSelectedDemoRole] = useState("");

  const primaryColor = colorPalette?.primary || "#C73A2B";
  const accentColor = colorPalette?.accent || "#D4A843";
  const highlight = isDark ? accentColor : primaryColor;
  const brand = `linear-gradient(135deg, ${primaryColor}, ${accentColor})`;

  // Check for session expired message
  useEffect(() => {
    const state = location.state as {
      sessionExpired?: boolean;
      passwordChanged?: boolean;
      sessionsRevoked?: boolean;
      registrationSubmitted?: boolean;
    } | null;
    if (state?.sessionExpired) {
      setError(t("login.sessionExpired", "Your session has expired. Please login again."));
    } else if (state?.passwordChanged) {
      setSuccessMessage(t("login.passwordChanged", "Password updated. Sign in with your new password."));
    } else if (state?.sessionsRevoked) {
      setSuccessMessage(t("login.sessionsRevoked", "All sessions have been signed out securely."));
    } else if (state?.registrationSubmitted) {
      setSuccessMessage(t("login.registrationSubmitted", "Registration submitted. Sign in to follow the approval status."));
    }
  }, [location, t]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);
    setIsLoading(true);

    try {
      const response = await authApi.login({ email: formData.email, password: formData.password });

      const { accessToken, refreshToken, user, memberships } = response.data;
      const hydratedUser = await setAuth({
        accessToken,
        refreshToken,
        user,
        memberships,
      });

      setSuccessMessage(t("login.success", "Login successful! Redirecting..."));

      // Redirect to dashboard or intended page
      const routeState = location.state as {
        from?: string | { pathname?: string; from?: string };
      } | null;
      const from =
        typeof routeState?.from === "string"
          ? routeState.from
          : (routeState?.from?.pathname ?? routeState?.from?.from ?? "/dashboard");
      navigate(getLoginDestination(hydratedUser, useAuthStore.getState().branch?.id, from, routes), { replace: true });
    } catch (error: unknown) {
      const err = error as ApiError;
      if (err.statusCode === 401 || err.statusCode === 403) {
        setError(t("login.invalidCredentials", "Invalid email or password. Please try again."));
      } else if (err.statusCode === 429) {
        setError(t("login.tooManyAttempts", "Too many login attempts. Please try again later."));
      } else if (err.statusCode === 404) {
        setError(t("login.serviceUnavailable", "The sign-in service could not be found. Check that the backend is running and try again."));
      } else if (!err.statusCode) {
        setError(t("login.connectionError", "Unable to reach the sign-in service. Check your connection and try again."));
      } else {
        setError(t("login.error", "Unable to sign in right now. Please try again later."));
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({ ...prev, [name]: type === "checkbox" ? checked : value }));
    if (error) setError(null);
  };

  const handleDemoRoleChange = (role: string) => {
    const credentials = DEV_CREDENTIALS.find((entry) => entry.role === role);
    if (!credentials) return;
    setSelectedDemoRole(role);
    setFormData((current) => ({ ...current, email: credentials.email, password: credentials.password }));
    setError(null);
    setSuccessMessage(null);
  };

  const checkCapsLock = (e: KeyboardEvent<HTMLDivElement>) => setCapsLock(e.getModifierState?.("CapsLock") ?? false);

  if (authLoading) {
    return <LoadingScreen fullScreen />;
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="grid min-h-[100dvh] w-full lg:grid-cols-[1.1fr_1fr]">
        <Showcase primary={primaryColor} accent={accentColor} />

        <main
          className="relative flex items-center justify-center overflow-hidden px-4 py-20 sm:px-8"
          style={{
            background: isDark
              ? "linear-gradient(150deg, #0F0A08, #1F140F 55%, #0F0A08)"
              : "linear-gradient(150deg, #FBF9F6, #F3EBE3 55%, #FBF9F6)",
          }}
        >
          {/* Soft moving glows */}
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

          {/* Top bar */}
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

          {/* Card with a gradient border */}
          <motion.div
            initial="hidden"
            animate="show"
            variants={{ hidden: {}, show: { transition: { staggerChildren: 0.08 } } }}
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
              <motion.header variants={rise} className="mb-7 text-center">
                <Link to="/" className="inline-block transition-transform hover:scale-105">
                  <img src={logo} alt="GrillPOS" className="h-14 w-auto" style={{ filter: `drop-shadow(0 6px 16px ${highlight}50)` }} />
                </Link>
                <h1 className="mt-4 text-3xl font-black tracking-tight text-foreground">
                  {t("login.welcomeBack", "Welcome Back")}
                </h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  {t("login.subtitle", "Sign in to your account to continue")}
                </p>
              </motion.header>

              <div aria-live="polite">
                <AnimatePresence mode="wait">
                  {successMessage && (
                    <motion.div key="success" initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mb-4">
                      <Alert variant="success" className="text-sm">
                        <CheckCircle2 className="h-4 w-4" />
                        <span>{successMessage}</span>
                      </Alert>
                    </motion.div>
                  )}
                  {error && (
                    <motion.div key="error" initial={{ opacity: 0 }} animate={{ opacity: 1, x: [0, -10, 10, -6, 6, 0] }} exit={{ opacity: 0 }} className="mb-4">
                      <Alert variant="error" className="text-sm">
                        <AlertCircle className="h-4 w-4" />
                        <span>{error}</span>
                      </Alert>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {import.meta.env.DEV && (
                  <motion.fieldset variants={rise} disabled={isLoading} className="rounded-2xl border border-dashed border-border p-3">
                    <legend className="px-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Development roles
                    </legend>
                    <div className="flex flex-wrap gap-1.5">
                      {DEV_CREDENTIALS.map((c) => (
                        <button
                          key={c.role}
                          type="button"
                          onClick={() => handleDemoRoleChange(c.role)}
                          aria-pressed={selectedDemoRole === c.role}
                          className={`rounded-full border px-3 py-1 text-xs font-semibold transition hover:-translate-y-0.5 ${
                            selectedDemoRole === c.role ? "border-transparent text-white shadow-md" : "border-border text-muted-foreground"
                          }`}
                          style={selectedDemoRole === c.role ? { background: brand } : undefined}
                        >
                          {c.label}
                        </button>
                      ))}
                    </div>
                  </motion.fieldset>
                )}

                <motion.div variants={rise}>
                  <Input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleInputChange}
                    label={t("login.email", "Email Address")}
                    placeholder={t("login.emailPlaceholder", "Enter your email")}
                    leftIcon={<Mail className="h-4 w-4" />}
                    required
                    autoComplete="email"
                    autoFocus
                    disabled={isLoading}
                  />
                </motion.div>

                <motion.div variants={rise} onKeyDown={checkCapsLock} onKeyUp={checkCapsLock}>
                  <Input
                    type={showPassword ? "text" : "password"}
                    name="password"
                    value={formData.password}
                    onChange={handleInputChange}
                    label={t("login.password", "Password")}
                    placeholder={t("login.passwordPlaceholder", "Enter your password")}
                    leftIcon={<Lock className="h-4 w-4" />}
                    rightIcon={showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    onRightIconClick={() => setShowPassword((value) => !value)}
                    required
                    autoComplete="current-password"
                    disabled={isLoading}
                  />
                  {capsLock && (
                    <p className="mt-1.5 text-xs font-medium text-amber-500">{t("login.capsLock", "Caps Lock is on")}</p>
                  )}
                </motion.div>

                <motion.div variants={rise} className="flex items-center justify-between">
                  <label className="group flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      name="rememberMe"
                      checked={formData.rememberMe}
                      onChange={handleInputChange}
                      disabled={isLoading}
                      className="h-4 w-4 rounded border-border"
                      style={{ accentColor: primaryColor }}
                    />
                    <span className="text-sm text-muted-foreground transition-colors group-hover:text-foreground">
                      {t("login.rememberMe", "Remember me")}
                    </span>
                  </label>
                  <Link to="/forgot-password" className="text-sm font-semibold hover:underline" style={{ color: highlight }}>
                    {t("login.forgotPassword", "Forgot password?")}
                  </Link>
                </motion.div>

                <motion.div variants={rise} whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }} className="pt-2">
                  <Button
                    type="submit"
                    size="lg"
                    fullWidth
                    isLoading={isLoading}
                    loadingText={t("login.signingIn", "Signing in...")}
                    className="group shadow-lg"
                    style={{ background: brand }}
                  >
                    <span className="flex items-center gap-2">
                      {t("login.signIn", "Sign In")}
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                    </span>
                  </Button>
                </motion.div>
              </form>

              <motion.p variants={rise} className="mt-6 text-center text-sm text-muted-foreground">
                {t("login.dontHaveAccount", "Don't have an account?")}{" "}
                <Link to="/register" className="font-bold hover:underline" style={{ color: highlight }}>
                  {t("login.signUp", "Sign up")}
                </Link>
              </motion.p>

              <motion.div variants={rise} className="mt-6">
                <div className="h-px" style={{ background: `linear-gradient(90deg, transparent, ${highlight}50, transparent)` }} />
                <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                  <Shield className="h-3.5 w-3.5" style={{ color: highlight }} />
                  {t("login.secureLogin", "Secure Login")}
                </p>
              </motion.div>
            </div>
          </motion.div>
        </main>
      </div>
    </MotionConfig>
  );
}
