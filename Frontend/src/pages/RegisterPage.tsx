import { createId } from "@/lib/random-id";
// /features/auth/pages/RegisterPage.tsx
import { useState, useEffect, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { useTranslation } from "@/app/providers/LanguageProvider";
import { useTheme } from "@/app/providers/ThemeProvider";
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Sun,
  Moon,
  User,
  Mail,
  Phone,
  MapPin,
  Globe,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  LoaderCircle,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Alert";
import type { ApiError } from "@/types/api.types";
import { businessesApi } from "@/features/businesses/api/businesses.api";
import {
  subscriptionsApi,
  type BillingCycle,
  type PublicPlan,
} from "@/features/subscriptions/api/subscriptions.api";
import logo from "@/assets/images/logo.png";

// Types
interface RegistrationBusiness {
  name: string;
  registrationNumber: string;
  tinNumber: string;
  phone: string;
  email: string;
  address: string;
  country: string;
}

interface RegistrationOwner {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
}

const initialBusiness: RegistrationBusiness = {
  name: "",
  registrationNumber: "",
  tinNumber: "",
  phone: "",
  email: "",
  address: "",
  country: "TZ",
};

const initialOwner: RegistrationOwner = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  password: "",
  confirmPassword: "",
};

export function RegisterPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { isDark, toggleMode, colorPalette } = useTheme();

  const [step, setStep] = useState(1);
  const [business, setBusiness] =
    useState<RegistrationBusiness>(initialBusiness);
  const [owner, setOwner] = useState<RegistrationOwner>(initialOwner);
  const [plans, setPlans] = useState<PublicPlan[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState("");
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("MONTHLY");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loadingPlans, setLoadingPlans] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const primaryColor = colorPalette?.primary || "#C73A2B";
  const accentColor = colorPalette?.accent || "#D4A843";

  const loadPlans = async (signal?: AbortSignal) => {
    setLoadingPlans(true);
    setError(null);
    try {
      const response = await subscriptionsApi.publicPlans({ signal });
      setPlans(response.data);
      setSelectedPlanId((current) =>
        response.data.some((plan) => plan.id === current)
          ? current
          : response.data[0]?.id || "",
      );
    } catch (caught) {
      if (signal?.aborted) return;
      setError(
        (caught as ApiError).message ||
          t("register.planLoadError", "Unable to load subscription plans."),
      );
    } finally {
      if (!signal?.aborted) setLoadingPlans(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    void loadPlans(controller.signal);
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const current = plans.find((plan) => plan.id === selectedPlanId);
    const supportsCycle =
      billingCycle === "MONTHLY"
        ? current?.monthlyPrice !== null
        : current?.annualPrice !== null;
    if (!current || !supportsCycle) {
      const available = plans.find((plan) =>
        billingCycle === "MONTHLY"
          ? plan.monthlyPrice !== null
          : plan.annualPrice !== null,
      );
      setSelectedPlanId(available?.id || "");
    }
  }, [billingCycle, plans, selectedPlanId]);

  // Handle form field changes
  const handleBusinessChange = (
    field: keyof RegistrationBusiness,
    value: string,
  ) => {
    setBusiness((prev) => ({ ...prev, [field]: value }));
    if (error) setError(null);
  };

  const handleOwnerChange = (field: keyof RegistrationOwner, value: string) => {
    setOwner((prev) => ({ ...prev, [field]: value }));
    if (error) setError(null);
  };

  // Validate step
  const validateStep = (currentStep: number): boolean => {
    setError(null);

    if (currentStep === 1) {
      if (!business.name) {
        setError(
          t("register.businessNameRequired", "Business name is required"),
        );
        return false;
      }
      if (!business.email) {
        setError(
          t("register.businessEmailRequired", "Business email is required"),
        );
        return false;
      }
      if (!business.phone) {
        setError(
          t("register.businessPhoneRequired", "Business phone is required"),
        );
        return false;
      }
      if (!business.address) {
        setError(
          t("register.businessAddressRequired", "Business address is required"),
        );
        return false;
      }
      if (!business.country) {
        setError(t("register.businessCountryRequired", "Country is required"));
        return false;
      }
      return true;
    }

    if (currentStep === 2) {
      if (!owner.firstName) {
        setError(t("register.firstNameRequired", "First name is required"));
        return false;
      }
      if (!owner.lastName) {
        setError(t("register.lastNameRequired", "Last name is required"));
        return false;
      }
      if (!owner.email) {
        setError(t("register.ownerEmailRequired", "Email is required"));
        return false;
      }
      if (!owner.phone) {
        setError(t("register.ownerPhoneRequired", "Phone number is required"));
        return false;
      }
      if (!owner.password) {
        setError(t("register.passwordRequired", "Password is required"));
        return false;
      }
      if (owner.password !== owner.confirmPassword) {
        setError(t("register.passwordMismatch", "Passwords do not match"));
        return false;
      }
      if (owner.password.length < 10) {
        setError(
          t(
            "register.passwordLength",
            "Password must be at least 10 characters",
          ),
        );
        return false;
      }
      if (
        !/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d])/.test(owner.password)
      ) {
        setError(
          t(
            "register.passwordRequirements",
            "Password must contain uppercase, lowercase, number, and special character",
          ),
        );
        return false;
      }
      return true;
    }

    if (currentStep === 3) {
      if (!selectedPlanId) {
        setError(t("register.selectPlan", "Please select a subscription plan"));
        return false;
      }
      return true;
    }

    return true;
  };

  const nextStep = () => {
    if (validateStep(step)) {
      setStep((prev) => Math.min(prev + 1, 4));
    }
  };

  const prevStep = () => {
    setStep((prev) => Math.max(prev - 1, 1));
    setError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!validateStep(step)) return;

    setSubmitting(true);

    try {
      await businessesApi.publicRegister(
        {
          business: {
            name: business.name.trim(),
            registrationNumber: business.registrationNumber.trim() || undefined,
            tinNumber: business.tinNumber.trim() || undefined,
            phone: business.phone.trim(),
            email: business.email.trim().toLowerCase(),
            address: business.address.trim(),
            country: business.country.trim(),
          },
          owner: {
            firstName: owner.firstName.trim(),
            lastName: owner.lastName.trim(),
            email: owner.email.trim().toLowerCase(),
            phone: owner.phone.trim(),
            password: owner.password,
          },
          subscription: {
            planId: selectedPlanId,
            billingCycle,
          },
        },
        { idempotencyKey: createId() },
      );

      setSuccess(t("register.success", "Registration submitted successfully!"));

      // Redirect to login after delay
      setTimeout(() => {
        navigate("/login", {
          replace: true,
          state: { registrationSubmitted: true },
        });
      }, 1500);
    } catch (err) {
      const error = err as ApiError;
      setError(
        error.message ||
          t("register.error", "Registration failed. Please try again."),
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Step titles
  const stepTitles = [
    t("register.step1Title", "Business Information"),
    t("register.step2Title", "Owner Account"),
    t("register.step3Title", "Choose Your Plan"),
    t("register.step4Title", "Review & Submit"),
  ];

  const selectedPlan = plans.find((p) => p.id === selectedPlanId);
  const selectedPrice =
    billingCycle === "ANNUAL"
      ? selectedPlan?.annualPrice
      : selectedPlan?.monthlyPrice;

  const formatPrice = (value: string | null | undefined, currency = "TZS") =>
    new Intl.NumberFormat("en-TZ", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(Number(value || 0));

  const planFeatures = (plan: PublicPlan) => {
    const enabled = Object.entries(plan.features || {})
      .filter(([, value]) => value === true)
      .map(([key]) =>
        key
          .replace(/([a-z])([A-Z])/g, "$1 $2")
          .replace(/[_-]/g, " ")
          .replace(/^./, (letter) => letter.toUpperCase()),
      );
    return enabled.length > 0
      ? enabled
      : [
          `${plan.maximumUsers ?? "Unlimited"} users`,
          `${plan.maximumBranches ?? "Unlimited"} branches`,
        ];
  };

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
      <div className="relative z-10 w-full max-w-2xl mx-auto px-4 sm:px-6 py-8">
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
          {/* ===== Header ===== */}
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
                  <Building2
                    className="h-12 w-12"
                    style={{ color: isDark ? accentColor : primaryColor }}
                  />
                )}
              </motion.div>
            </Link>
            <h1 className="text-2xl font-bold text-foreground mt-3">
              {t("register.title", "Create Your Account")}
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              {t(
                "register.subtitle",
                "Start your bar and grill management journey",
              )}
            </p>
          </div>

          {/* ===== Steps Progress ===== */}
          <div className="mb-6">
            <div className="flex items-center justify-between text-xs text-muted-foreground mb-2">
              <span className="font-semibold text-primary">
                {t("register.step", "Step")} {step} {t("register.of", "of")} 4
              </span>
              <span>{stepTitles[step - 1]}</span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    n <= step ? "bg-primary" : "bg-muted"
                  }`}
                />
              ))}
            </div>
          </div>

          {/* ===== Success Message ===== */}
          {success && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-4"
            >
              <Alert variant="success" className="text-sm">
                <CheckCircle2 className="w-4 h-4" />
                <span>{success}</span>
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

          {/* ===== Form ===== */}
          <form onSubmit={handleSubmit}>
            {/* Step 1: Business Information */}
            {step === 1 && (
              <div className="space-y-4">
                <Input
                  label={t("register.businessName", "Business Name")}
                  placeholder={t(
                    "register.businessNamePlaceholder",
                    "Enter your business name",
                  )}
                  value={business.name}
                  onChange={(e) => handleBusinessChange("name", e.target.value)}
                  required
                  autoFocus
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label={t(
                      "register.registrationNumber",
                      "Registration Number",
                    )}
                    placeholder={t(
                      "register.registrationNumberPlaceholder",
                      "e.g., 123456789",
                    )}
                    value={business.registrationNumber}
                    onChange={(e) =>
                      handleBusinessChange("registrationNumber", e.target.value)
                    }
                  />
                  <Input
                    label={t("register.tinNumber", "TIN Number")}
                    placeholder={t(
                      "register.tinNumberPlaceholder",
                      "e.g., TIN-123456",
                    )}
                    value={business.tinNumber}
                    onChange={(e) =>
                      handleBusinessChange("tinNumber", e.target.value)
                    }
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    type="email"
                    label={t("register.businessEmail", "Business Email")}
                    placeholder={t(
                      "register.businessEmailPlaceholder",
                      "Enter business email",
                    )}
                    value={business.email}
                    onChange={(e) =>
                      handleBusinessChange("email", e.target.value)
                    }
                    leftIcon={<Mail className="w-4 h-4" />}
                    required
                  />
                  <Input
                    type="tel"
                    label={t("register.businessPhone", "Business Phone")}
                    placeholder={t(
                      "register.businessPhonePlaceholder",
                      "Enter phone number",
                    )}
                    value={business.phone}
                    onChange={(e) =>
                      handleBusinessChange("phone", e.target.value)
                    }
                    leftIcon={<Phone className="w-4 h-4" />}
                    required
                  />
                </div>

                <Input
                  label={t("register.address", "Business Address")}
                  placeholder={t(
                    "register.addressPlaceholder",
                    "Enter business address",
                  )}
                  value={business.address}
                  onChange={(e) =>
                    handleBusinessChange("address", e.target.value)
                  }
                  leftIcon={<MapPin className="w-4 h-4" />}
                  required
                />

                <Input
                  label={t("register.country", "Country")}
                  placeholder={t(
                    "register.countryPlaceholder",
                    "Enter country",
                  )}
                  value={business.country}
                  onChange={(e) =>
                    handleBusinessChange("country", e.target.value)
                  }
                  leftIcon={<Globe className="w-4 h-4" />}
                  required
                />
              </div>
            )}

            {/* Step 2: Owner Account */}
            {step === 2 && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label={t("register.firstName", "First Name")}
                    placeholder={t(
                      "register.firstNamePlaceholder",
                      "Enter first name",
                    )}
                    value={owner.firstName}
                    onChange={(e) =>
                      handleOwnerChange("firstName", e.target.value)
                    }
                    leftIcon={<User className="w-4 h-4" />}
                    required
                    autoFocus
                  />
                  <Input
                    label={t("register.lastName", "Last Name")}
                    placeholder={t(
                      "register.lastNamePlaceholder",
                      "Enter last name",
                    )}
                    value={owner.lastName}
                    onChange={(e) =>
                      handleOwnerChange("lastName", e.target.value)
                    }
                    leftIcon={<User className="w-4 h-4" />}
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    type="email"
                    label={t("register.ownerEmail", "Email Address")}
                    placeholder={t(
                      "register.ownerEmailPlaceholder",
                      "Enter email",
                    )}
                    value={owner.email}
                    onChange={(e) => handleOwnerChange("email", e.target.value)}
                    leftIcon={<Mail className="w-4 h-4" />}
                    required
                  />
                  <Input
                    type="tel"
                    label={t("register.ownerPhone", "Phone Number")}
                    placeholder={t(
                      "register.ownerPhonePlaceholder",
                      "Enter phone number",
                    )}
                    value={owner.phone}
                    onChange={(e) => handleOwnerChange("phone", e.target.value)}
                    leftIcon={<Phone className="w-4 h-4" />}
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Input
                      type={showPassword ? "text" : "password"}
                      label={t("register.password", "Password")}
                      placeholder={t(
                        "register.passwordPlaceholder",
                        "Create a strong password",
                      )}
                      value={owner.password}
                      onChange={(e) =>
                        handleOwnerChange("password", e.target.value)
                      }
                      leftIcon={<Lock className="w-4 h-4" />}
                      rightIcon={
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="focus:outline-none"
                        >
                          {showPassword ? (
                            <EyeOff className="w-4 h-4 text-muted-foreground hover:text-foreground transition-colors" />
                          ) : (
                            <Eye className="w-4 h-4 text-muted-foreground hover:text-foreground transition-colors" />
                          )}
                        </button>
                      }
                      required
                    />
                  </div>
                  <div>
                    <Input
                      type={showConfirmPassword ? "text" : "password"}
                      label={t("register.confirmPassword", "Confirm Password")}
                      placeholder={t(
                        "register.confirmPasswordPlaceholder",
                        "Confirm your password",
                      )}
                      value={owner.confirmPassword}
                      onChange={(e) =>
                        handleOwnerChange("confirmPassword", e.target.value)
                      }
                      leftIcon={<Lock className="w-4 h-4" />}
                      rightIcon={
                        <button
                          type="button"
                          onClick={() =>
                            setShowConfirmPassword(!showConfirmPassword)
                          }
                          className="focus:outline-none"
                        >
                          {showConfirmPassword ? (
                            <EyeOff className="w-4 h-4 text-muted-foreground hover:text-foreground transition-colors" />
                          ) : (
                            <Eye className="w-4 h-4 text-muted-foreground hover:text-foreground transition-colors" />
                          )}
                        </button>
                      }
                      required
                    />
                  </div>
                </div>

                <div className="text-xs text-muted-foreground bg-muted/20 rounded-lg p-3">
                  <p className="font-medium mb-1">
                    {t(
                      "register.passwordRequirements",
                      "Password Requirements:",
                    )}
                  </p>
                  <ul className="list-disc list-inside space-y-0.5 text-muted-foreground/80">
                    <li>
                      {t(
                        "register.passwordLengthReq",
                        "At least 10 characters",
                      )}
                    </li>
                    <li>
                      {t(
                        "register.passwordUppercaseReq",
                        "One uppercase letter",
                      )}
                    </li>
                    <li>
                      {t(
                        "register.passwordLowercaseReq",
                        "One lowercase letter",
                      )}
                    </li>
                    <li>{t("register.passwordNumberReq", "One number")}</li>
                    <li>
                      {t(
                        "register.passwordSpecialReq",
                        "One special character",
                      )}
                    </li>
                  </ul>
                </div>
              </div>
            )}

            {/* Step 3: Choose Plan */}
            {step === 3 && (
              <div className="space-y-4">
                <div className="flex justify-center">
                  <div
                    className="inline-flex rounded-xl border border-border bg-muted/30 p-1"
                    aria-label={t("register.billingCycle", "Billing cycle")}
                  >
                    {(["MONTHLY", "ANNUAL"] as BillingCycle[]).map((cycle) => (
                      <button
                        key={cycle}
                        type="button"
                        onClick={() => setBillingCycle(cycle)}
                        className={`rounded-lg px-5 py-2 text-sm font-semibold transition-all ${
                          billingCycle === cycle
                            ? "bg-primary text-primary-foreground shadow-md"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {cycle === "MONTHLY"
                          ? t("register.monthly", "Monthly")
                          : t("register.annual", "Annual")}
                      </button>
                    ))}
                  </div>
                </div>

                {loadingPlans && (
                  <div className="flex items-center justify-center gap-2 rounded-xl border border-border p-8 text-sm text-muted-foreground">
                    <LoaderCircle className="h-5 w-5 animate-spin text-primary" />
                    {t("register.loadingPlans", "Loading available plans...")}
                  </div>
                )}

                {!loadingPlans && plans.length === 0 && (
                  <div className="rounded-xl border border-border p-6 text-center">
                    <p className="text-sm text-muted-foreground">
                      {t(
                        "register.noPlans",
                        "No subscription plans are available right now.",
                      )}
                    </p>
                    <Button
                      variant="outline"
                      className="mt-4"
                      icon={<RefreshCw className="h-4 w-4" />}
                      onClick={() => void loadPlans()}
                    >
                      {t("register.retry", "Try again")}
                    </Button>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {plans.map((plan) => {
                    const price =
                      billingCycle === "ANNUAL"
                        ? plan.annualPrice
                        : plan.monthlyPrice;
                    const unavailable = price === null;
                    return (
                      <motion.button
                        key={plan.id}
                        type="button"
                        whileHover={unavailable ? undefined : { y: -4 }}
                        transition={{ duration: 0.2 }}
                        disabled={unavailable}
                        className={`rounded-xl border-2 p-4 text-left transition-all duration-300 disabled:cursor-not-allowed disabled:opacity-50 ${
                          selectedPlanId === plan.id
                            ? "border-primary bg-primary/5"
                            : "border-border hover:border-primary/50"
                        }`}
                        onClick={() => setSelectedPlanId(plan.id)}
                      >
                        <div className="mb-2 flex items-center justify-between">
                          <h3 className="font-bold text-foreground">
                            {plan.name}
                          </h3>
                          {selectedPlanId === plan.id && (
                            <CheckCircle2 className="h-5 w-5 text-primary" />
                          )}
                        </div>
                        <div className="mb-2">
                          <span className="text-2xl font-bold text-foreground">
                            {unavailable
                              ? t("register.unavailable", "Unavailable")
                              : formatPrice(price, plan.currency)}
                          </span>
                          {!unavailable && (
                            <span className="text-sm text-muted-foreground">
                              /{billingCycle === "ANNUAL" ? "year" : "month"}
                            </span>
                          )}
                        </div>
                        <p className="mb-3 text-sm text-muted-foreground">
                          {plan.description ||
                            t(
                              "register.planDescription",
                              "Complete GrillQ business tools",
                            )}
                        </p>
                        <ul className="space-y-1 text-xs text-muted-foreground">
                          {planFeatures(plan)
                            .slice(0, 5)
                            .map((feature) => (
                              <li
                                key={feature}
                                className="flex items-center gap-1.5"
                              >
                                <CheckCircle2 className="h-3 w-3 shrink-0 text-primary" />
                                {feature}
                              </li>
                            ))}
                        </ul>
                      </motion.button>
                    );
                  })}
                </div>
                <div className="text-xs text-muted-foreground bg-muted/20 rounded-lg p-3 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-primary" />
                  {t(
                    "register.trialInfo",
                    "14-day free trial starts after platform approval. No payment required during registration.",
                  )}
                </div>
              </div>
            )}

            {/* Step 4: Review & Submit */}
            {step === 4 && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-xl border border-border p-4">
                    <h3 className="font-semibold text-foreground mb-2">
                      {t("register.businessInfo", "Business Information")}
                    </h3>
                    <div className="space-y-1 text-sm text-muted-foreground">
                      <p>
                        <span className="font-medium text-foreground">
                          {t("register.name", "Name")}:
                        </span>{" "}
                        {business.name}
                      </p>
                      <p>
                        <span className="font-medium text-foreground">
                          {t("register.email", "Email")}:
                        </span>{" "}
                        {business.email}
                      </p>
                      <p>
                        <span className="font-medium text-foreground">
                          {t("register.phone", "Phone")}:
                        </span>{" "}
                        {business.phone}
                      </p>
                      <p>
                        <span className="font-medium text-foreground">
                          {t("register.address", "Address")}:
                        </span>{" "}
                        {business.address}
                      </p>
                      <p>
                        <span className="font-medium text-foreground">
                          {t("register.country", "Country")}:
                        </span>{" "}
                        {business.country}
                      </p>
                    </div>
                  </div>
                  <div className="rounded-xl border border-border p-4">
                    <h3 className="font-semibold text-foreground mb-2">
                      {t("register.ownerInfo", "Owner Information")}
                    </h3>
                    <div className="space-y-1 text-sm text-muted-foreground">
                      <p>
                        <span className="font-medium text-foreground">
                          {t("register.name", "Name")}:
                        </span>{" "}
                        {owner.firstName} {owner.lastName}
                      </p>
                      <p>
                        <span className="font-medium text-foreground">
                          {t("register.email", "Email")}:
                        </span>{" "}
                        {owner.email}
                      </p>
                      <p>
                        <span className="font-medium text-foreground">
                          {t("register.phone", "Phone")}:
                        </span>{" "}
                        {owner.phone}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-border p-4">
                  <h3 className="font-semibold text-foreground mb-2">
                    {t("register.subscription", "Subscription Plan")}
                  </h3>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-foreground">
                        {selectedPlan?.name}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {selectedPlan?.description}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-foreground">
                        {formatPrice(selectedPrice, selectedPlan?.currency)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        /{billingCycle === "ANNUAL" ? "year" : "month"}
                      </p>
                    </div>
                  </div>
                  <div className="mt-2 text-xs text-muted-foreground flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-primary" />
                    {t(
                      "register.trialInfo",
                      "14-day free trial starts after platform approval.",
                    )}
                  </div>
                </div>

                <div className="text-xs text-muted-foreground text-center">
                  {t(
                    "register.confirmation",
                    "By submitting, you confirm the information is accurate and accept our service terms.",
                  )}
                </div>
              </div>
            )}

            {/* ===== Navigation Buttons ===== */}
            <div className="mt-8 flex justify-between gap-4">
              <Button
                variant="outline"
                disabled={step === 1 || submitting}
                onClick={prevStep}
                icon={<ChevronLeft className="w-4 h-4" />}
              >
                {t("register.back", "Back")}
              </Button>

              {step < 4 ? (
                <Button
                  onClick={nextStep}
                  icon={<ChevronRight className="w-4 h-4" />}
                  iconPosition="right"
                  disabled={submitting}
                >
                  {t("register.continue", "Continue")}
                </Button>
              ) : (
                <Button
                  type="submit"
                  isLoading={submitting}
                  loadingText={t("register.submitting", "Submitting...")}
                >
                  {t("register.submit", "Submit Registration")}
                </Button>
              )}
            </div>
          </form>

          {/* ===== Footer ===== */}
          <div className="mt-6 text-center">
            <p className="text-sm text-muted-foreground">
              {t("register.alreadyHaveAccount", "Already have an account?")}{" "}
              <Link
                to="/login"
                className="font-medium transition-colors hover:underline"
                style={{ color: isDark ? accentColor : primaryColor }}
              >
                {t("register.signIn", "Sign in")}
              </Link>
            </p>
          </div>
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
