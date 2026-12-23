// /features/auth/pages/LoginPage.tsx
import { useState, useEffect, type FormEvent } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { useTranslation } from "@/app/providers/LanguageProvider";
import { useTheme } from "@/app/providers/ThemeProvider";
import { useAuthContext } from "@/features/auth/context/AuthContext";
import { authApi } from "@/features/auth/api/auth.api";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Alert";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import type { ApiError } from "@/types/api.types";
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  UtensilsCrossed,
  Building2,
  Shield,
  Sun,
  Moon,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import logo from "@/assets/images/logo.png";

interface LoginFormData {
  email: string;
  password: string;
  rememberMe?: boolean;
}

const developmentRoleCredentials = [
  {
    role: "OWNER",
    label: "Owner",
    email: "owner.lakeside@demo.grillq.co.tz",
    password: "GrillQDemo@2026",
  },
  {
    role: "MANAGER",
    label: "Manager",
    email: "manager.lakeside@demo.grillq.local",
    password: "GrillQRole@2026",
  },
  {
    role: "CASHIER",
    label: "Cashier",
    email: "cashier.lakeside@demo.grillq.local",
    password: "GrillQRole@2026",
  },
  {
    role: "WAITER",
    label: "Waiter",
    email: "waiter.lakeside@demo.grillq.local",
    password: "GrillQRole@2026",
  },
  {
    role: "BARTENDER",
    label: "Bartender",
    email: "bartender.lakeside@demo.grillq.local",
    password: "GrillQRole@2026",
  },
  {
    role: "STOREKEEPER",
    label: "Storekeeper",
    email: "storekeeper.lakeside@demo.grillq.local",
    password: "GrillQRole@2026",
  },
  {
    role: "KITCHEN_STAFF",
    label: "Kitchen Staff",
    email: "kitchen.lakeside@demo.grillq.local",
    password: "GrillQRole@2026",
  },
  {
    role: "ACCOUNTANT",
    label: "Accountant",
    email: "accountant.lakeside@demo.grillq.local",
    password: "GrillQRole@2026",
  },
] as const;

export function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { isDark, toggleMode, colorPalette } = useTheme();
  const { setAuth, isLoading: authLoading } = useAuthContext();

  const [formData, setFormData] = useState<LoginFormData>({
    email: "",
    password: "",
    rememberMe: false,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [selectedDemoRole, setSelectedDemoRole] = useState("");

  const primaryColor = colorPalette?.primary || "#C73A2B";
  const accentColor = colorPalette?.accent || "#D4A843";

  // Check for session expired message
  useEffect(() => {
    const state = location.state as {
      sessionExpired?: boolean;
      passwordChanged?: boolean;
      sessionsRevoked?: boolean;
      registrationSubmitted?: boolean;
      from?: { pathname: string };
    };
    if (state?.sessionExpired) {
      setError(
        t(
          "login.sessionExpired",
          "Your session has expired. Please login again.",
        ),
      );
    } else if (state?.passwordChanged) {
      setSuccessMessage(
        t(
          "login.passwordChanged",
          "Password updated. Sign in with your new password.",
        ),
      );
    } else if (state?.sessionsRevoked) {
      setSuccessMessage(
        t(
          "login.sessionsRevoked",
          "All sessions have been signed out securely.",
        ),
      );
    } else if (state?.registrationSubmitted) {
      setSuccessMessage(
        "Registration submitted. Sign in to follow the approval status.",
      );
    }
  }, [location, t]);

  // Handle form submission
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);
    setIsLoading(true);

    try {
      const response = await authApi.login({
        email: formData.email,
        password: formData.password,
      });

      const { accessToken, refreshToken, user, memberships } = response.data;
      let activeAccessToken = accessToken;
      let activeRefreshToken = refreshToken;
      const membership = memberships?.[0];
      if (membership && !user.platformRole) {
        const context = await authApi.selectContext({
          businessId: membership.businessId,
          branchId: membership.defaultBranchId ?? undefined,
        });
        activeAccessToken = context.data.accessToken;
        activeRefreshToken = context.data.refreshToken ?? refreshToken;
      }
      // Save one final token/context pair. AuthContext hydrates authoritative
      // permissions and branch access after this call; it must not race a
      // second select-context request from the login page.
      setAuth({
        accessToken: activeAccessToken,
        refreshToken: activeRefreshToken,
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
          : (routeState?.from?.pathname ??
            routeState?.from?.from ??
            "/dashboard");
      setTimeout(() => {
        navigate(
          user.platformRole === "PLATFORM_ADMIN" && from === "/dashboard"
            ? "/platform"
            : from,
          { replace: true },
        );
      }, 500);
    } catch (error: unknown) {
      const err = error as ApiError;
      if (err.statusCode === 401 || err.statusCode === 403) {
        setError(
          t(
            "login.invalidCredentials",
            "Invalid email or password. Please try again.",
          ),
        );
      } else if (err.statusCode === 429) {
        setError(
          t(
            "login.tooManyAttempts",
            "Too many login attempts. Please try again later.",
          ),
        );
      } else if (err.statusCode === 404) {
        setError(
          t(
            "login.serviceUnavailable",
            "The sign-in service could not be found. Check that the backend is running and try again.",
          ),
        );
      } else if (!err.statusCode) {
        setError(
          t(
            "login.connectionError",
            "Unable to reach the sign-in service. Check your connection and try again.",
          ),
        );
      } else {
        setError(
          t(
            "login.error",
            "Unable to sign in right now. Please try again later.",
          ),
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Handle input changes
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
    // Clear error when user types
    if (error) setError(null);
  };

  const handleDemoRoleChange = (role: string) => {
    setSelectedDemoRole(role);
    const credentials = developmentRoleCredentials.find(
      (entry) => entry.role === role,
    );
    if (!credentials) return;
    setFormData((current) => ({
      ...current,
      email: credentials.email,
      password: credentials.password,
    }));
    setError(null);
    setSuccessMessage(null);
  };

  // Loading state
  if (authLoading) {
    return <LoadingScreen fullScreen />;
  }

  return (
    <div className="relative min-h-[100dvh] w-full overflow-hidden flex items-center justify-center">
      {/* ===== Theme Toggle ===== */}
      <button
        onClick={toggleMode}
        className="absolute top-4 right-4 z-50 p-2.5 rounded-xl backdrop-blur-md shadow-lg hover:shadow-xl transition-all duration-300 border group"
        style={{
          background: isDark
            ? "rgba(44, 24, 16, 0.3)"
            : "rgba(255, 255, 255, 0.8)",
          borderColor: isDark ? `${accentColor}50` : `${primaryColor}30`,
        }}
        aria-label="Toggle theme"
      >
        {isDark ? (
          <Sun className="w-5 h-5 text-[#D4A843] group-hover:rotate-90 transition-transform duration-300" />
        ) : (
          <Moon className="w-5 h-5 text-[#2C1810] group-hover:rotate-12 transition-transform duration-300" />
        )}
      </button>
      {/* ===== Background ===== */}
      <div className="absolute inset-0 z-0">
        <div
          className={`absolute inset-0 transition-colors duration-700 ${
            isDark
              ? "bg-gradient-to-br from-[#0F0A08] via-[#1A120E] to-[#0F0A08]"
              : "bg-gradient-to-br from-[#F8F6F3] via-[#F0EDE8] to-[#F8F6F3]"
          }`}
        />

        {/* Animated Orbs */}
        <motion.div
          animate={{ scale: [1, 1.2, 1], x: [0, 80, 0], y: [0, -40, 0] }}
          transition={{ duration: 15, repeat: Infinity, repeatType: "reverse" }}
          className={`absolute top-1/4 -left-20 w-80 h-80 rounded-full blur-3xl opacity-20 ${
            isDark ? "bg-[#C73A2B]" : "bg-[#C73A2B]"
          }`}
        />

        <motion.div
          animate={{ scale: [1, 1.3, 1], x: [0, -60, 0], y: [0, 50, 0] }}
          transition={{ duration: 18, repeat: Infinity, repeatType: "reverse" }}
          className={`absolute bottom-1/4 -right-20 w-80 h-80 rounded-full blur-3xl opacity-20 ${
            isDark ? "bg-[#D4A843]" : "bg-[#D4A843]"
          }`}
        />

        {isDark && (
          <div
            className="absolute inset-0 opacity-5"
            style={{
              backgroundImage: `radial-gradient(circle at 1px 1px, ${accentColor} 1px, transparent 1px)`,
              backgroundSize: "40px 40px",
            }}
          />
        )}
      </div>

      {/* ===== Main Content ===== */}
      <div className="relative z-10 w-full max-w-md mx-auto px-4 sm:px-6 py-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="bg-card/80 backdrop-blur-xl rounded-2xl shadow-2xl p-6 sm:p-8 border"
          style={{
            borderColor: isDark
              ? "rgba(212, 168, 67, 0.1)"
              : "rgba(199, 58, 43, 0.08)",
            background: isDark
              ? "rgba(26, 18, 14, 0.8)"
              : "rgba(255, 255, 255, 0.8)",
          }}
        >
          {/* ===== Logo ===== */}
          <div className="text-center mb-6">
            <Link to="/" className="inline-block">
              <motion.div
                whileHover={{ scale: 1.05 }}
                transition={{ duration: 0.2 }}
                className="relative inline-flex"
              >
                {logo ? (
                  <img
                    src={logo}
                    alt="GrillPOS"
                    className="h-12 w-auto"
                    style={{
                      filter: isDark
                        ? `drop-shadow(0 0 20px ${accentColor}40)`
                        : `drop-shadow(0 0 20px ${primaryColor}20)`,
                    }}
                  />
                ) : (
                  <UtensilsCrossed
                    className="h-12 w-12"
                    style={{ color: isDark ? accentColor : primaryColor }}
                  />
                )}
              </motion.div>
            </Link>
            <h1 className="text-2xl font-bold text-foreground mt-3">
              {t("login.welcomeBack", "Welcome Back")}
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              {t("login.subtitle", "Sign in to your account to continue")}
            </p>
          </div>

          {/* ===== Success Message ===== */}
          {successMessage && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-4"
            >
              <Alert variant="success" className="text-sm">
                <CheckCircle2 className="w-4 h-4" />
                <span>{successMessage}</span>
              </Alert>
            </motion.div>
          )}

          {/* ===== Error Message ===== */}
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-4"
            >
              <Alert variant="error" className="text-sm">
                <AlertCircle className="w-4 h-4" />
                <span>{error}</span>
              </Alert>
            </motion.div>
          )}

          {/* ===== Login Form ===== */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {import.meta.env.DEV && (
              <label className="block space-y-2">
                <span className="text-sm font-medium text-foreground">
                  Development role
                </span>
                <select
                  value={selectedDemoRole}
                  onChange={(event) => handleDemoRoleChange(event.target.value)}
                  disabled={isLoading}
                  className="h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-60"
                  aria-label="Select development role credentials"
                >
                  <option value="">Select a role to fill credentials</option>
                  {developmentRoleCredentials.map((credentials) => (
                    <option key={credentials.role} value={credentials.role}>
                      {credentials.label}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-muted-foreground">
                  Local development only. Selecting a role fills its seeded
                  login.
                </p>
              </label>
            )}

            {/* Email Field */}
            <div>
              <Input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleInputChange}
                label={t("login.email", "Email Address")}
                placeholder={t("login.emailPlaceholder", "Enter your email")}
                leftIcon={<Mail className="w-4 h-4" />}
                required
                autoComplete="email"
                autoFocus
                disabled={isLoading}
              />
            </div>

            {/* Password Field */}
            <div>
              <Input
                type={showPassword ? "text" : "password"}
                name="password"
                value={formData.password}
                onChange={handleInputChange}
                label={t("login.password", "Password")}
                placeholder={t(
                  "login.passwordPlaceholder",
                  "Enter your password",
                )}
                leftIcon={<Lock className="w-4 h-4" />}
                rightIcon={
                  showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )
                }
                onRightIconClick={() => setShowPassword((value) => !value)}
                required
                autoComplete="current-password"
                disabled={isLoading}
              />
            </div>

            {/* Remember Me & Forgot Password */}
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer group">
                <input
                  type="checkbox"
                  name="rememberMe"
                  checked={formData.rememberMe}
                  onChange={handleInputChange}
                  className="w-4 h-4 rounded border-border bg-surface text-primary focus:ring-primary focus:ring-offset-0 transition-colors"
                  disabled={isLoading}
                />
                <span className="text-sm text-muted-foreground group-hover:text-foreground transition-colors">
                  {t("login.rememberMe", "Remember me")}
                </span>
              </label>
              <Link
                to="/forgot-password"
                className="text-sm font-medium transition-colors hover:underline"
                style={{ color: isDark ? accentColor : primaryColor }}
              >
                {t("login.forgotPassword", "Forgot password?")}
              </Link>
            </div>

            {/* Submit Button */}
            <Button
              type="submit"
              size="lg"
              fullWidth
              isLoading={isLoading}
              loadingText={t("login.signingIn", "Signing in...")}
              className="mt-6"
              style={{
                background: `linear-gradient(135deg, ${primaryColor}, ${accentColor})`,
              }}
            >
              <span className="flex items-center gap-2">
                {t("login.signIn", "Sign In")}
                <ArrowRight className="w-4 h-4" />
              </span>
            </Button>
          </form>

          {/* ===== Footer ===== */}
          <div className="mt-6 text-center">
            <p className="text-sm text-muted-foreground">
              {t("login.dontHaveAccount", "Don't have an account?")}{" "}
              <Link
                to="/register"
                className="font-medium transition-colors hover:underline"
                style={{ color: isDark ? accentColor : primaryColor }}
              >
                {t("login.signUp", "Sign up")}
              </Link>
            </p>
          </div>

          {/* ===== Trust Badge ===== */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="mt-6 pt-4 border-t flex items-center justify-center gap-4"
            style={{
              borderColor: isDark
                ? "rgba(212, 168, 67, 0.08)"
                : "rgba(199, 58, 43, 0.08)",
            }}
          >
            <div className="flex items-center gap-1.5">
              <Shield
                className="w-3.5 h-3.5"
                style={{ color: isDark ? accentColor : primaryColor }}
              />
              <span className="text-xs text-muted-foreground">
                {t("login.secureLogin", "Secure Login")}
              </span>
            </div>
            <div
              className="w-px h-4"
              style={{
                background: isDark
                  ? "rgba(212, 168, 67, 0.08)"
                  : "rgba(199, 58, 43, 0.08)",
              }}
            />
            <div className="flex items-center gap-1.5">
              <Building2
                className="w-3.5 h-3.5"
                style={{ color: isDark ? accentColor : primaryColor }}
              />
              <span className="text-xs text-muted-foreground">
                {t("login.business", "Business")}
              </span>
            </div>
          </motion.div>
        </motion.div>
      </div>

      {/* ===== Bottom fade ===== */}
      <div
        className="absolute bottom-0 left-0 right-0 h-16 pointer-events-none z-10"
        style={{
          background: `linear-gradient(to top, ${isDark ? "rgba(15,10,8,0.9)" : "rgba(248,246,243,0.9)"}, transparent)`,
        }}
      />
    </div>
  );
}
