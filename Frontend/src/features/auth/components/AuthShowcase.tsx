// /features/auth/components/AuthShowcase.tsx
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Activity, ArrowLeft, BarChart3, Bell } from "lucide-react";
import { useTranslation } from "@/app/providers/LanguageProvider";
import heroBar from "@/assets/images/landing/hero-bar.jpg";
import grill from "@/assets/images/landing/grill.jpg";
import cocktails from "@/assets/images/landing/cocktails.jpg";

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

export function AuthShowcase({ primary, accent }: { primary: string; accent: string }) {
  const { t } = useTranslation();
  const [index, setIndex] = useState(0);
  const slide = SLIDES[index];

  useEffect(() => {
    const timer = setTimeout(() => setIndex((i) => (i + 1) % SLIDES.length), 6000);
    return () => clearTimeout(timer);
  }, [index]);

  return (
    <aside className="hidden overflow-hidden bg-[#0F0A08] text-white lg:sticky lg:top-0 lg:flex lg:h-[100dvh] lg:flex-col lg:justify-between lg:p-12">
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