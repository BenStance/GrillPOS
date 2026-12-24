// /features/auth/pages/RegisterPage.tsx
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { createId } from "@/lib/random-id";
import { useTranslation } from "@/app/providers/LanguageProvider";
import { useTheme } from "@/app/providers/ThemeProvider";
import {
  AlertCircle, ArrowLeft, Building2, Check, CheckCircle2, ChevronLeft, ChevronRight,
  CreditCard, Eye, EyeOff, FileCheck2, Globe, LoaderCircle, Lock, Mail, MapPin, Moon,
  Phone, RefreshCw, ShieldCheck, Sun, User,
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
import barInterior from "@/assets/images/landing/bar-interior.jpg";
import kitchen from "@/assets/images/landing/kitchen.jpg";
import cocktails from "@/assets/images/landing/cocktails.jpg";
import steak from "@/assets/images/landing/steak.jpg";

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
  name: "", registrationNumber: "", tinNumber: "", phone: "", email: "", address: "", country: "TZ",
};

const initialOwner: RegistrationOwner = {
  firstName: "", lastName: "", email: "", phone: "", password: "", confirmPassword: "",
};

const STEPS = [
  { key: "step1Title", title: "Business Information", short: "Business", icon: Building2, image: barInterior },
  { key: "step2Title", title: "Owner Account", short: "Owner", icon: User, image: kitchen },
  { key: "step3Title", title: "Choose Your Plan", short: "Plan", icon: CreditCard, image: cocktails },
  { key: "step4Title", title: "Review & Submit", short: "Review", icon: FileCheck2, image: steak },
];

const PASSWORD_RULES = [
  { key: "passwordLengthReq", label: "At least 10 characters", test: (p: string) => p.length >= 10 },
  { key: "passwordUppercaseReq", label: "One uppercase letter", test: (p: string) => /[A-Z]/.test(p) },
  { key: "passwordLowercaseReq", label: "One lowercase letter", test: (p: string) => /[a-z]/.test(p) },
  { key: "passwordNumberReq", label: "One number", test: (p: string) => /\d/.test(p) },
  { key: "passwordSpecialReq", label: "One special character", test: (p: string) => /[^A-Za-z\d]/.test(p) },
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const formatPrice = (value: string | null | undefined, currency = "TZS") =>
  new Intl.NumberFormat("en-TZ", { style: "currency", currency, maximumFractionDigits: 0 }).format(Number(value || 0));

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
    : [`${plan.maximumUsers ?? "Unlimited"} users`, `${plan.maximumBranches ?? "Unlimited"} branches`];
};

/** One block on the review step, with a button to go back and change it. */
function ReviewCard({ title, rows, editLabel, onEdit }: {
  title: string; rows: [string, ReactNode][]; editLabel: string; onEdit: () => void;
}) {
  return (
    <div className="rounded-2xl border border-border p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="font-bold text-foreground">{title}</h3>
        <button type="button" onClick={onEdit} className="text-xs font-bold text-primary hover:underline">
          {editLabel}
        </button>
      </div>
      <dl className="space-y-1.5 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3">
            <dt className="shrink-0 text-muted-foreground">{label}</dt>
            <dd className="min-w-0 break-words text-right font-medium text-foreground">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function RegisterPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { isDark, toggleMode, colorPalette } = useTheme();

  const [step, setStep] = useState(1);
  const [direction, setDirection] = useState(1);
  const [business, setBusiness] = useState<RegistrationBusiness>(initialBusiness);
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
  const highlight = isDark ? accentColor : primaryColor;
  const brand = `linear-gradient(135deg, ${primaryColor}, ${accentColor})`;
  const current = STEPS[step - 1];

  const loadPlans = async (signal?: AbortSignal) => {
    setLoadingPlans(true);
    setError(null);
    try {
      const response = await subscriptionsApi.publicPlans({ signal });
      setPlans(response.data);
      setSelectedPlanId((id) => (response.data.some((plan) => plan.id === id) ? id : response.data[0]?.id || ""));
    } catch (caught) {
      if (signal?.aborted) return;
      setError((caught as ApiError).message || t("register.planLoadError", "Unable to load subscription plans."));
    } finally {
      if (!signal?.aborted) setLoadingPlans(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    void loadPlans(controller.signal);
    return () => controller.abort();
  }, []);

  // Keep a plan selected that supports the chosen billing cycle.
  useEffect(() => {
    const priceOf = (plan: PublicPlan) => (billingCycle === "MONTHLY" ? plan.monthlyPrice : plan.annualPrice);
    const chosen = plans.find((plan) => plan.id === selectedPlanId);
    if (!chosen || priceOf(chosen) === null) {
      setSelectedPlanId(plans.find((plan) => priceOf(plan) !== null)?.id || "");
    }
  }, [billingCycle, plans, selectedPlanId]);

  /** Props that connect an input to a business or owner field. */
  const bindBusiness = (field: keyof RegistrationBusiness) => ({
    value: business[field],
    onChange: (e: { target: { value: string } }) => {
      const { value } = e.target;
      setBusiness((prev) => ({ ...prev, [field]: value }));
      if (error) setError(null);
    },
  });

  const bindOwner = (field: keyof RegistrationOwner) => ({
    value: owner[field],
    onChange: (e: { target: { value: string } }) => {
      const { value } = e.target;
      setOwner((prev) => ({ ...prev, [field]: value }));
      if (error) setError(null);
    },
  });

  /** Returns the first problem on a step, or null if the step is fine. */
  const findProblem = (n: number): string | null => {
    if (n === 1) {
      if (!business.name.trim()) return t("register.businessNameRequired", "Business name is required");
      if (!business.email.trim()) return t("register.businessEmailRequired", "Business email is required");
      if (!EMAIL_PATTERN.test(business.email.trim())) return t("register.emailInvalid", "Enter a valid email address");
      if (!business.phone.trim()) return t("register.businessPhoneRequired", "Business phone is required");
      if (!business.address.trim()) return t("register.businessAddressRequired", "Business address is required");
      if (!business.country.trim()) return t("register.businessCountryRequired", "Country is required");
    }
    if (n === 2) {
      if (!owner.firstName.trim()) return t("register.firstNameRequired", "First name is required");
      if (!owner.lastName.trim()) return t("register.lastNameRequired", "Last name is required");
      if (!owner.email.trim()) return t("register.ownerEmailRequired", "Email is required");
      if (!EMAIL_PATTERN.test(owner.email.trim())) return t("register.emailInvalid", "Enter a valid email address");
      if (!owner.phone.trim()) return t("register.ownerPhoneRequired", "Phone number is required");
      if (!owner.password) return t("register.passwordRequired", "Password is required");
      if (owner.password !== owner.confirmPassword) return t("register.passwordMismatch", "Passwords do not match");
      if (owner.password.length < 10) return t("register.passwordLength", "Password must be at least 10 characters");
      if (!PASSWORD_RULES.every((rule) => rule.test(owner.password))) {
        return t("register.passwordComplexity", "Password must contain uppercase, lowercase, number, and special character");
      }
    }
    if (n === 3 && !selectedPlanId) return t("register.selectPlan", "Please select a subscription plan");
    return null;
  };

  const goTo = (n: number) => {
    setDirection(n > step ? 1 : -1);
    setStep(n);
    setError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting || success) return;

    const problem = findProblem(step);
    if (problem) return setError(problem);

    // Pressing Enter or Continue on steps 1 to 3 only moves forward.
    if (step < 4) return goTo(step + 1);

    setError(null);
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
          subscription: { planId: selectedPlanId, billingCycle },
        },
        { idempotencyKey: createId() },
      );

      setSuccess(t("register.success", "Registration submitted successfully!"));
      setTimeout(() => {
        navigate("/login", { replace: true, state: { registrationSubmitted: true } });
      }, 1500);
    } catch (caught) {
      setError((caught as ApiError).message || t("register.error", "Registration failed. Please try again."));
    } finally {
      setSubmitting(false);
    }
  };

  const selectedPlan = plans.find((p) => p.id === selectedPlanId);
  const selectedPrice = billingCycle === "ANNUAL" ? selectedPlan?.annualPrice : selectedPlan?.monthlyPrice;
  const period = billingCycle === "ANNUAL" ? t("register.year", "year") : t("register.month", "month");
  const trialInfo = t("register.trialInfo", "14-day free trial starts after platform approval. No payment required during registration.");

  const eyeButton = (visible: boolean) => (visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />);

  return (
    <MotionConfig reducedMotion="user">
      <div className="grid min-h-[100dvh] w-full lg:grid-cols-[0.8fr_1.2fr]">
        {/* ===== Left panel: progress over a photo ===== */}
        <aside className="hidden overflow-hidden bg-[#0F0A08] text-white lg:sticky lg:top-0 lg:flex lg:h-[100dvh] lg:flex-col lg:justify-between lg:p-10">
          <AnimatePresence initial={false}>
            <motion.img
              key={step}
              src={current.image}
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
              initial={{ opacity: 0, scale: 1.12 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 1 }}
            />
          </AnimatePresence>
          <div className="absolute inset-0 bg-gradient-to-t from-[#0F0A08] via-[#0F0A08]/80 to-[#0F0A08]/50" />
          <div
            className="absolute inset-0 opacity-60 mix-blend-soft-light"
            style={{ background: `linear-gradient(135deg, ${primaryColor} 0%, transparent 55%, ${accentColor} 100%)` }}
          />

          <Link to="/" className="relative inline-flex w-fit items-center gap-2 text-sm font-semibold text-white/80 hover:text-white">
            <ArrowLeft className="h-4 w-4" /> {t("register.backHome", "Back to home")}
          </Link>

          <div className="relative">
            <h2 className="text-3xl font-black leading-tight xl:text-4xl">
              {t("register.panelTitle", "Set up your business in four steps.")}
            </h2>
            <ol className="mt-8">
              {STEPS.map((s, i) => {
                const n = i + 1;
                const done = n < step;
                return (
                  <li key={s.key} className="relative flex gap-4 pb-6 last:pb-0">
                    {n < 4 && (
                      <span className="absolute left-5 top-10 h-[calc(100%-2.5rem)] w-0.5 bg-white/15">
                        <motion.span
                          className="block h-full w-full origin-top"
                          style={{ background: `linear-gradient(to bottom, ${primaryColor}, ${accentColor})` }}
                          initial={false}
                          animate={{ scaleY: done ? 1 : 0 }}
                        />
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => goTo(n)}
                      disabled={!done || submitting || !!success}
                      aria-label={t(`register.${s.key}`, s.title)}
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition ${
                        n <= step ? "border-transparent shadow-lg" : "border-white/20 bg-white/5 text-white/50"
                      }`}
                      style={n <= step ? { background: brand } : undefined}
                    >
                      {done ? <Check className="h-5 w-5" /> : <s.icon className="h-5 w-5" />}
                    </button>
                    <span className={`self-center font-bold ${n === step ? "text-white" : "text-white/60"}`}>
                      {t(`register.${s.key}`, s.title)}
                    </span>
                  </li>
                );
              })}
            </ol>
            <p className="mt-8 flex items-start gap-3 rounded-2xl border border-white/15 bg-gradient-to-br from-white/15 to-white/5 p-4 text-sm text-white/85 backdrop-blur-xl">
              <ShieldCheck className="h-5 w-5 shrink-0" style={{ color: accentColor }} />
              {trialInfo}
            </p>
          </div>
        </aside>

        {/* ===== Right: the form ===== */}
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
            className="absolute -right-24 -top-24 h-80 w-80 rounded-full opacity-20 blur-3xl"
            style={{ background: brand }}
          />

          <Link to="/" className="absolute left-4 top-5 flex items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-foreground lg:hidden">
            <ArrowLeft className="h-4 w-4" /> {t("register.backHome", "Back to home")}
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
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="relative w-full max-w-2xl rounded-[2rem] p-px shadow-2xl"
            style={{ background: `linear-gradient(150deg, ${primaryColor}70, transparent 40%, transparent 60%, ${accentColor}80)` }}
          >
            <div
              className="rounded-[2rem] p-5 backdrop-blur-xl sm:p-9"
              style={{
                background: isDark
                  ? "linear-gradient(160deg, rgba(38,26,20,.96), rgba(22,15,11,.94))"
                  : "linear-gradient(160deg, rgba(255,255,255,.98), rgba(255,250,245,.93))",
              }}
            >
              <header className="mb-6 text-center">
                <Link to="/" className="inline-block transition-transform hover:scale-105">
                  <img src={logo} alt="GrillPOS" className="h-12 w-auto" style={{ filter: `drop-shadow(0 6px 16px ${highlight}50)` }} />
                </Link>
                <h1 className="mt-3 text-3xl font-black tracking-tight text-foreground">{t("register.title", "Create Your Account")}</h1>
                <p className="mt-1 text-sm text-muted-foreground">{t("register.subtitle", "Start your bar and grill management journey")}</p>
              </header>

              {/* Progress */}
              <div className="mb-6">
                <div className="mb-2 flex justify-between text-xs text-muted-foreground">
                  <span className="font-bold" style={{ color: highlight }}>
                    {t("register.step", "Step")} {step} {t("register.of", "of")} 4
                  </span>
                  <span>{t(`register.${current.key}`, current.title)}</span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {STEPS.map((s, i) => (
                    <div key={s.key}>
                      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                        <motion.div className="h-full origin-left" style={{ background: brand }} initial={false} animate={{ scaleX: i < step ? 1 : 0 }} />
                      </div>
                      <span className="mt-1 block text-center text-[11px] text-muted-foreground lg:hidden">
                        {t(`register.short${i + 1}`, s.short)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div aria-live="polite">
                {success && (
                  <div className="mb-4">
                    <Alert variant="success" className="text-sm">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>{success}</span>
                    </Alert>
                  </div>
                )}
                {error && (
                  <motion.div key={error} initial={{ x: 0 }} animate={{ x: [0, -10, 10, -6, 6, 0] }} className="mb-4">
                    <Alert variant="error" className="text-sm">
                      <AlertCircle className="h-4 w-4" />
                      <span>{error}</span>
                    </Alert>
                  </motion.div>
                )}
              </div>

              <form onSubmit={handleSubmit} noValidate>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={step}
                    initial={{ opacity: 0, x: 40 * direction }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -40 * direction }}
                    transition={{ duration: 0.25 }}
                    className="space-y-4"
                  >
                    {step === 1 && (
                      <>
                        <Input {...bindBusiness("name")} label={t("register.businessName", "Business Name")} placeholder={t("register.businessNamePlaceholder", "Enter your business name")} leftIcon={<Building2 className="h-4 w-4" />} required autoFocus autoComplete="organization" />
                        <div className="grid gap-4 sm:grid-cols-2">
                          <Input {...bindBusiness("registrationNumber")} label={t("register.registrationNumber", "Registration Number")} placeholder={t("register.registrationNumberPlaceholder", "e.g., 123456789")} />
                          <Input {...bindBusiness("tinNumber")} label={t("register.tinNumber", "TIN Number")} placeholder={t("register.tinNumberPlaceholder", "e.g., TIN-123456")} />
                        </div>
                        <div className="grid gap-4 sm:grid-cols-2">
                          <Input {...bindBusiness("email")} type="email" label={t("register.businessEmail", "Business Email")} placeholder={t("register.businessEmailPlaceholder", "Enter business email")} leftIcon={<Mail className="h-4 w-4" />} required />
                          <Input {...bindBusiness("phone")} type="tel" label={t("register.businessPhone", "Business Phone")} placeholder={t("register.businessPhonePlaceholder", "Enter phone number")} leftIcon={<Phone className="h-4 w-4" />} required />
                        </div>
                        <Input {...bindBusiness("address")} label={t("register.address", "Business Address")} placeholder={t("register.addressPlaceholder", "Enter business address")} leftIcon={<MapPin className="h-4 w-4" />} required autoComplete="street-address" />
                        <Input {...bindBusiness("country")} label={t("register.country", "Country")} placeholder={t("register.countryPlaceholder", "Enter country")} leftIcon={<Globe className="h-4 w-4" />} required />
                      </>
                    )}

                    {step === 2 && (
                      <>
                        <div className="grid gap-4 sm:grid-cols-2">
                          <Input {...bindOwner("firstName")} label={t("register.firstName", "First Name")} placeholder={t("register.firstNamePlaceholder", "Enter first name")} leftIcon={<User className="h-4 w-4" />} required autoFocus autoComplete="given-name" />
                          <Input {...bindOwner("lastName")} label={t("register.lastName", "Last Name")} placeholder={t("register.lastNamePlaceholder", "Enter last name")} leftIcon={<User className="h-4 w-4" />} required autoComplete="family-name" />
                        </div>
                        <div className="grid gap-4 sm:grid-cols-2">
                          <Input {...bindOwner("email")} type="email" label={t("register.ownerEmail", "Email Address")} placeholder={t("register.ownerEmailPlaceholder", "Enter email")} leftIcon={<Mail className="h-4 w-4" />} required autoComplete="email" />
                          <Input {...bindOwner("phone")} type="tel" label={t("register.ownerPhone", "Phone Number")} placeholder={t("register.ownerPhonePlaceholder", "Enter phone number")} leftIcon={<Phone className="h-4 w-4" />} required autoComplete="tel" />
                        </div>
                        <div className="grid gap-4 sm:grid-cols-2">
                          <Input {...bindOwner("password")} type={showPassword ? "text" : "password"} label={t("register.password", "Password")} placeholder={t("register.passwordPlaceholder", "Create a strong password")} leftIcon={<Lock className="h-4 w-4" />} rightIcon={eyeButton(showPassword)} onRightIconClick={() => setShowPassword((v) => !v)} required autoComplete="new-password" />
                          <Input {...bindOwner("confirmPassword")} type={showConfirmPassword ? "text" : "password"} label={t("register.confirmPassword", "Confirm Password")} placeholder={t("register.confirmPasswordPlaceholder", "Confirm your password")} leftIcon={<Lock className="h-4 w-4" />} rightIcon={eyeButton(showConfirmPassword)} onRightIconClick={() => setShowConfirmPassword((v) => !v)} required autoComplete="new-password" />
                        </div>

                        {/* Rules tick off while the owner types */}
                        <ul className="grid gap-2 rounded-2xl border border-border p-4 text-xs sm:grid-cols-2">
                          {PASSWORD_RULES.map((rule) => {
                            const met = rule.test(owner.password);
                            return (
                              <li key={rule.key} className={`flex items-center gap-2 transition-colors ${met ? "font-semibold text-emerald-500" : "text-muted-foreground"}`}>
                                <motion.span animate={{ scale: met ? [1, 1.4, 1] : 1 }}>
                                  <CheckCircle2 className={`h-4 w-4 ${met ? "" : "opacity-40"}`} />
                                </motion.span>
                                {t(`register.${rule.key}`, rule.label)}
                              </li>
                            );
                          })}
                        </ul>
                      </>
                    )}

                    {step === 3 && (
                      <>
                        <div className="flex justify-center">
                          <div className="inline-flex rounded-full border border-border p-1" aria-label={t("register.billingCycle", "Billing cycle")}>
                            {(["MONTHLY", "ANNUAL"] as BillingCycle[]).map((cycle) => (
                              <button
                                key={cycle}
                                type="button"
                                onClick={() => setBillingCycle(cycle)}
                                aria-pressed={billingCycle === cycle}
                                className={`relative rounded-full px-6 py-2 text-sm font-bold ${billingCycle === cycle ? "text-white" : "text-muted-foreground"}`}
                              >
                                {billingCycle === cycle && <motion.span layoutId="cycle-pill" className="absolute inset-0 rounded-full" style={{ background: brand }} />}
                                <span className="relative">{cycle === "MONTHLY" ? t("register.monthly", "Monthly") : t("register.annual", "Annual")}</span>
                              </button>
                            ))}
                          </div>
                        </div>

                        {loadingPlans && (
                          <div className="flex items-center justify-center gap-2 rounded-2xl border border-border p-8 text-sm text-muted-foreground">
                            <LoaderCircle className="h-5 w-5 animate-spin text-primary" />
                            {t("register.loadingPlans", "Loading available plans...")}
                          </div>
                        )}

                        {!loadingPlans && plans.length === 0 && (
                          <div className="rounded-2xl border border-border p-6 text-center">
                            <p className="text-sm text-muted-foreground">{t("register.noPlans", "No subscription plans are available right now.")}</p>
                            <Button type="button" variant="outline" className="mt-4" icon={<RefreshCw className="h-4 w-4" />} onClick={() => void loadPlans()}>
                              {t("register.retry", "Try again")}
                            </Button>
                          </div>
                        )}

                        <div className="grid gap-4 md:grid-cols-3">
                          {plans.map((plan) => {
                            const price = billingCycle === "ANNUAL" ? plan.annualPrice : plan.monthlyPrice;
                            const unavailable = price === null;
                            const selected = selectedPlanId === plan.id;
                            return (
                              <motion.button
                                key={plan.id}
                                type="button"
                                whileHover={unavailable ? undefined : { y: -6 }}
                                whileTap={unavailable ? undefined : { scale: 0.97 }}
                                disabled={unavailable}
                                aria-pressed={selected}
                                onClick={() => setSelectedPlanId(plan.id)}
                                className={`rounded-2xl border-2 p-4 text-left transition-shadow disabled:cursor-not-allowed disabled:opacity-50 ${selected ? "shadow-xl" : "border-border"}`}
                                style={selected ? { borderColor: highlight, background: `linear-gradient(160deg, ${primaryColor}1f, ${accentColor}0f)` } : undefined}
                              >
                                <span className="mb-2 flex items-center justify-between gap-2">
                                  <span className="font-bold text-foreground">{plan.name}</span>
                                  {selected && <CheckCircle2 className="h-5 w-5 shrink-0" style={{ color: highlight }} />}
                                </span>
                                <span className="block text-xl font-black text-foreground">
                                  {unavailable ? t("register.unavailable", "Unavailable") : formatPrice(price, plan.currency)}
                                </span>
                                {!unavailable && <span className="text-xs text-muted-foreground">/{period}</span>}
                                <span className="my-3 block text-xs text-muted-foreground">
                                  {plan.description || t("register.planDescription", "Complete GrillQ business tools")}
                                </span>
                                {planFeatures(plan).slice(0, 5).map((feature) => (
                                  <span key={feature} className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                                    <Check className="h-3 w-3 shrink-0" style={{ color: highlight }} />
                                    {feature}
                                  </span>
                                ))}
                              </motion.button>
                            );
                          })}
                        </div>
                        <p className="flex items-center gap-2 text-xs text-muted-foreground lg:hidden">
                          <ShieldCheck className="h-4 w-4 shrink-0 text-primary" /> {trialInfo}
                        </p>
                      </>
                    )}

                    {step === 4 && (
                      <>
                        <div className="grid gap-4 md:grid-cols-2">
                          <ReviewCard
                            title={t("register.businessInfo", "Business Information")}
                            editLabel={t("register.edit", "Edit")}
                            onEdit={() => goTo(1)}
                            rows={[
                              [t("register.name", "Name"), business.name],
                              [t("register.email", "Email"), business.email],
                              [t("register.phone", "Phone"), business.phone],
                              [t("register.address", "Address"), business.address],
                              [t("register.country", "Country"), business.country],
                            ]}
                          />
                          <ReviewCard
                            title={t("register.ownerInfo", "Owner Information")}
                            editLabel={t("register.edit", "Edit")}
                            onEdit={() => goTo(2)}
                            rows={[
                              [t("register.name", "Name"), `${owner.firstName} ${owner.lastName}`],
                              [t("register.email", "Email"), owner.email],
                              [t("register.phone", "Phone"), owner.phone],
                            ]}
                          />
                        </div>
                        <ReviewCard
                          title={t("register.subscription", "Subscription Plan")}
                          editLabel={t("register.edit", "Edit")}
                          onEdit={() => goTo(3)}
                          rows={[[selectedPlan?.name ?? "", `${formatPrice(selectedPrice, selectedPlan?.currency)} / ${period}`]]}
                        />
                        <p className="flex items-center gap-2 text-xs text-muted-foreground">
                          <ShieldCheck className="h-4 w-4 shrink-0 text-primary" /> {trialInfo}
                        </p>
                        <p className="text-center text-xs text-muted-foreground">
                          {t("register.confirmation", "By submitting, you confirm the information is accurate and accept our service terms.")}
                        </p>
                      </>
                    )}
                  </motion.div>
                </AnimatePresence>

                <div className="mt-8 flex justify-between gap-4">
                  <Button type="button" variant="outline" disabled={step === 1 || submitting || !!success} onClick={() => goTo(step - 1)} icon={<ChevronLeft className="h-4 w-4" />}>
                    {t("register.back", "Back")}
                  </Button>
                  <Button
                    type="submit"
                    isLoading={submitting}
                    loadingText={t("register.submitting", "Submitting...")}
                    disabled={submitting || !!success}
                    icon={step < 4 ? <ChevronRight className="h-4 w-4" /> : undefined}
                    iconPosition="right"
                    className="shadow-lg"
                    style={{ background: brand }}
                  >
                    {step < 4 ? t("register.continue", "Continue") : t("register.submit", "Submit Registration")}
                  </Button>
                </div>
              </form>

              <p className="mt-6 text-center text-sm text-muted-foreground">
                {t("register.alreadyHaveAccount", "Already have an account?")}{" "}
                <Link to="/login" className="font-bold hover:underline" style={{ color: highlight }}>
                  {t("register.signIn", "Sign in")}
                </Link>
              </p>
            </div>
          </motion.div>
        </main>
      </div>
    </MotionConfig>
  );
}