// /pages/LandingPage.tsx
import { useCallback, useEffect, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  AnimatePresence, MotionConfig, motion, useMotionTemplate, useMotionValue,
  useScroll, useSpring, useTransform,
} from 'framer-motion';
import Particles, { ParticlesProvider } from '@tsparticles/react';
import { loadSlim } from '@tsparticles/slim';
import { useTheme } from '@/app/providers/ThemeProvider';
import { useTranslation } from '@/app/providers/LanguageProvider';
import {
  Activity, ArrowRight, BarChart3, Bell, Building2, CheckCircle2, ChevronDown, Clock,
  CreditCard, Globe, Headphones, Lock, Menu, Monitor, Moon, Package, Shield, Smartphone,
  Sparkles, Sun, TrendingUp, Users, UtensilsCrossed, Wifi, X, type LucideIcon,
} from 'lucide-react';
import logo from '@/assets/images/logo.png';
import heroBar from '@/assets/images/landing/hero-bar.jpg';
import grill from '@/assets/images/landing/grill.jpg';
import cocktails from '@/assets/images/landing/cocktails.jpg';
import posTerminal from '@/assets/images/landing/pos-terminal.jpg';
import kitchen from '@/assets/images/landing/kitchen.jpg';
import barInterior from '@/assets/images/landing/bar-interior.jpg';
import dashboard from '@/assets/images/landing/dashboard.jpg';
import beer from '@/assets/images/landing/beer.jpg';
import steak from '@/assets/images/landing/steak.jpg';
import crowd from '@/assets/images/landing/crowd.jpg';

/* ================================================================== */
/*  Seeded demo data                                                   */
/* ================================================================== */
const SALES = [
  { day: 'Mon', value: 4200 }, { day: 'Tue', value: 5100 }, { day: 'Wed', value: 6800 },
  { day: 'Thu', value: 7400 }, { day: 'Fri', value: 11200 }, { day: 'Sat', value: 13800 },
  { day: 'Sun', value: 9600 },
];
const MAX_SALE = Math.max(...SALES.map((s) => s.value));

const ORDERS = [
  { id: '#1042', table: 'Table 6', items: '2× Ribeye, 1× Craft Beer', total: '$84.50', status: 'Served' },
  { id: '#1043', table: 'Bar 2', items: '3× Cocktail, 1× Wings', total: '$46.00', status: 'Preparing' },
  { id: '#1044', table: 'Table 11', items: '1× Burger, 2× Soda', total: '$32.75', status: 'Pending' },
  { id: '#1045', table: 'Table 4', items: '1× Steak, 1× Wine', total: '$98.20', status: 'Served' },
] as const;

const INVENTORY = [
  { name: 'Ribeye Steak', stock: 12, unit: 'kg', level: 35, status: 'Low' },
  { name: 'Craft Beer', stock: 48, unit: 'bottles', level: 72, status: 'OK' },
  { name: 'Chicken Wings', stock: 20, unit: 'kg', level: 18, status: 'Critical' },
  { name: 'House Wine', stock: 36, unit: 'bottles', level: 64, status: 'OK' },
] as const;

const STATS = [
  { label: 'Today’s Revenue', value: '$12,480', change: '+18.2%', icon: TrendingUp },
  { label: 'Orders Today', value: '142', change: '+9.4%', icon: Package },
  { label: 'Active Tables', value: '24 / 30', change: '80%', icon: Users },
  { label: 'Avg. Ticket', value: '$87.90', change: '+4.1%', icon: CreditCard },
];

const STATUS_CLASS = {
  Served: 'bg-emerald-500/15 text-emerald-500',
  Preparing: 'bg-amber-500/15 text-amber-500',
  Pending: 'bg-rose-500/15 text-rose-500',
  OK: 'bg-emerald-500/15 text-emerald-500',
  Low: 'bg-amber-500/15 text-amber-500',
  Critical: 'bg-rose-500/15 text-rose-500',
};

const NAV = [
  ['hero', 'landing.nav.home', 'Home'],
  ['features', 'landing.nav.features', 'Features'],
  ['showcase', 'landing.nav.product', 'Product'],
  ['analytics', 'landing.nav.analytics', 'Analytics'],
  ['inventory', 'landing.nav.inventory', 'Inventory'],
] as const;

const EASE = [0.22, 1, 0.36, 1] as const;

/* ================================================================== */
/*  Reusable building blocks                                           */
/* ================================================================== */
const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });

/** A see-through version of any colour, used to build the gradients. */
const alpha = (color: string, percent: number) => `color-mix(in srgb, ${color} ${percent}%, transparent)`;

function Reveal({ children, delay = 0, x = 0, className = '' }: {
  children: ReactNode; delay?: number; x?: number; className?: string;
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, x, y: x ? 0 : 40, filter: 'blur(8px)' }}
      whileInView={{ opacity: 1, x: 0, y: 0, filter: 'blur(0px)' }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.8, delay, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}

/** Gradient text whose colours slowly flow. */
function GradientText({ children }: { children: ReactNode }) {
  return (
    <motion.span
      className="bg-clip-text text-transparent"
      style={{
        backgroundImage: 'linear-gradient(90deg, var(--p), var(--a), #ff7a45, var(--p))',
        backgroundSize: '300% 100%',
      }}
      animate={{ backgroundPosition: ['0% 50%', '100% 50%', '0% 50%'] }}
      transition={{ duration: 8, repeat: Infinity, ease: 'linear' }}
    >
      {children}
    </motion.span>
  );
}

function Badge({ children }: { children: ReactNode }) {
  return (
    <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-[color:var(--line)] bg-[image:var(--soft)] px-4 py-1.5 text-xs font-bold uppercase tracking-widest text-[color:var(--hl)]">
      <Sparkles className="h-3.5 w-3.5" />
      {children}
    </span>
  );
}

function SectionHeading({ badge, title, subtitle }: { badge: string; title: string; subtitle: string }) {
  return (
    <Reveal className="mx-auto mb-14 max-w-3xl text-center">
      <Badge>{badge}</Badge>
      <h2 className="text-3xl font-black tracking-tight text-[color:var(--ink)] sm:text-5xl">{title}</h2>
      <p className="mx-auto mt-4 max-w-2xl text-base text-[color:var(--muted)] sm:text-lg">{subtitle}</p>
    </Reveal>
  );
}

/** Glass card with a soft glow that follows the mouse. */
function GlowCard({ children, className = '' }: { children: ReactNode; className?: string }) {
  const x = useMotionValue(-500);
  const y = useMotionValue(-500);
  const glow = useMotionTemplate`radial-gradient(320px circle at ${x}px ${y}px, var(--glow), transparent 70%)`;

  const move = (e: MouseEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    x.set(e.clientX - box.left);
    y.set(e.clientY - box.top);
  };

  return (
    <motion.div
      onMouseMove={move}
      whileHover={{ y: -6 }}
      className={`group relative h-full overflow-hidden rounded-3xl border border-[color:var(--line)] bg-[image:var(--card)] shadow-xl backdrop-blur-xl ${className}`}
    >
      <motion.div className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100" style={{ background: glow }} />
      <div className="relative h-full">{children}</div>
    </motion.div>
  );
}

/** Primary (gradient) and secondary (outline) call-to-action links. */
function Cta({ to, children, variant = 'solid', className = '' }: {
  to: string; children: ReactNode; variant?: 'solid' | 'outline' | 'glass'; className?: string;
}) {
  const styles = {
    solid: 'bg-[image:var(--brand)] text-white shadow-lg shadow-black/20',
    outline: 'border-2 border-[color:var(--a)] text-[color:var(--ink)] bg-[image:var(--soft)]',
    glass: 'border border-white/30 bg-gradient-to-r from-white/20 to-white/5 text-white backdrop-blur-md',
  };
  return (
    <Link
      to={to}
      className={`group relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-2xl px-7 py-3.5 text-sm font-bold transition duration-300 hover:-translate-y-0.5 hover:shadow-2xl ${styles[variant]} ${className}`}
    >
      {/* light sweep on hover */}
      <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/30 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
      <span className="relative flex items-center gap-2">{children}</span>
    </Link>
  );
}

function Checklist({ points }: { points: string[] }) {
  return (
    <ul className="space-y-3">
      {points.map((point, i) => (
        <motion.li
          key={point}
          initial={{ opacity: 0, x: -16 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          transition={{ delay: i * 0.12 }}
          className="flex items-start gap-3 text-sm text-[color:var(--muted)]"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[color:var(--hl)]" />
          {point}
        </motion.li>
      ))}
    </ul>
  );
}

/** Photo with a brand-tinted linear gradient and a zoom on hover. */
function Photo({ src, alt, className = '', children }: {
  src: string; alt: string; className?: string; children?: ReactNode;
}) {
  return (
    <div className={`group relative overflow-hidden ${className}`}>
      <img src={src} alt={alt} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-110" />
      <div className="absolute inset-0 bg-[image:var(--photo)]" />
      {children}
    </div>
  );
}

/* ================================================================== */
/*  Navigation                                                         */
/* ================================================================== */
function Navbar() {
  const { t } = useTranslation();
  const { isDark, toggleMode } = useTheme();
  const [active, setActive] = useState<string>('hero');
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const { scrollY, scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 30 });

  useEffect(() => scrollY.on('change', (v) => setScrolled(v > 30)), [scrollY]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(e.target.id)),
      { rootMargin: '-45% 0px -50% 0px' },
    );
    NAV.forEach(([id]) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);

  const go = (id: string) => {
    setOpen(false);
    scrollTo(id);
  };

  // The bar sits on the dark hero photo until you scroll, so it uses white text there.
  const onPhoto = !scrolled && !open;
  const text = onPhoto ? 'text-white' : 'text-[color:var(--ink)]';

  return (
    <motion.header
      initial={{ y: -100 }}
      animate={{ y: 0 }}
      transition={{ duration: 0.7, ease: EASE }}
      className="fixed inset-x-0 top-0 z-50 px-3 pt-3"
    >
      <nav className={`relative mx-auto flex h-16 max-w-7xl items-center justify-between overflow-hidden rounded-2xl border px-4 transition-all duration-500 ${
        onPhoto ? 'border-transparent' : 'border-[color:var(--line)] bg-[image:var(--nav)] shadow-2xl backdrop-blur-2xl'
      }`}>
        <button onClick={() => go('hero')} className="flex items-center gap-2" aria-label="Go to top">
          <img src={logo} alt="GrillPOS" className="h-10 w-auto" />
          <span className={`hidden text-lg font-black sm:block ${text}`}>GrillPOS</span>
        </button>

        <div className="hidden items-center gap-1 lg:flex">
          {NAV.map(([id, key, label]) => (
            <button
              key={id}
              onClick={() => go(id)}
              className={`relative rounded-full px-4 py-2 text-sm font-semibold transition ${active === id ? 'text-white' : `${text} opacity-75 hover:opacity-100`}`}
            >
              {active === id && (
                <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-full bg-[image:var(--brand)]" transition={{ type: 'spring', stiffness: 380, damping: 32 }} />
              )}
              <span className="relative">{t(key, label)}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <motion.button whileTap={{ scale: 0.85, rotate: 45 }} onClick={toggleMode} aria-label="Toggle theme" className={`rounded-xl p-2.5 ${text}`}>
            {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </motion.button>
          <Link to="/login" className={`hidden rounded-xl px-4 py-2 text-sm font-bold hover:opacity-75 sm:block ${text}`}>
            {t('landing.cta.signin', 'Sign In')}
          </Link>
          <Cta to="/register" className="!hidden !px-5 !py-2.5 sm:!inline-flex">
            {t('landing.cta.register', 'Register')} <ArrowRight className="h-4 w-4" />
          </Cta>
          <button onClick={() => setOpen(!open)} aria-label="Toggle menu" aria-expanded={open} className={`rounded-xl p-2 lg:hidden ${text}`}>
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>

        <motion.div className="absolute bottom-0 left-0 h-[3px] w-full origin-left bg-[image:var(--brand)]" style={{ scaleX: progress }} />
      </nav>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16, scale: 0.96 }}
            className="mx-auto mt-2 max-w-7xl rounded-2xl border border-[color:var(--line)] bg-[image:var(--page)] p-3 shadow-2xl lg:hidden"
          >
            {NAV.map(([id, key, label], i) => (
              <motion.button
                key={id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.05 }}
                onClick={() => go(id)}
                className={`block w-full rounded-xl px-4 py-3 text-left font-semibold ${active === id ? 'bg-[image:var(--brand)] text-white' : 'text-[color:var(--ink)]'}`}
              >
                {t(key, label)}
              </motion.button>
            ))}
            <div className="mt-2 grid grid-cols-2 gap-2">
              <Cta to="/login" variant="outline">{t('landing.cta.signin', 'Sign In')}</Cta>
              <Cta to="/register">{t('landing.cta.register', 'Register')}</Cta>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  );
}

/* ================================================================== */
/*  Hero                                                               */
/* ================================================================== */
const HERO_SLIDES = [heroBar, grill, cocktails];

function Hero({ trust }: { trust: { icon: LucideIcon; label: string }[] }) {
  const { t } = useTranslation();
  const [slide, setSlide] = useState(0);
  const { scrollY } = useScroll();
  const imageY = useTransform(scrollY, [0, 800], [0, 200]);
  const fade = useTransform(scrollY, [0, 650], [1, 0.1]);

  useEffect(() => {
    const timer = setInterval(() => setSlide((s) => (s + 1) % HERO_SLIDES.length), 6000);
    return () => clearInterval(timer);
  }, []);

  return (
    <section id="hero" className="relative flex min-h-screen items-center overflow-hidden">
      <motion.div className="absolute inset-0" style={{ y: imageY }}>
        <AnimatePresence initial={false}>
          <motion.img
            key={slide}
            src={HERO_SLIDES[slide]}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
            initial={{ opacity: 0, scale: 1.18 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ opacity: { duration: 1.5 }, scale: { duration: 7, ease: 'linear' } }}
          />
        </AnimatePresence>
      </motion.div>

      {/* Layered linear-gradient overlays */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#0F0A08]/95 via-[#0F0A08]/70 to-[#0F0A08]/20" />
      <div
        className="absolute inset-0 mix-blend-soft-light"
        style={{ background: 'linear-gradient(135deg, var(--p) 0%, transparent 45%, var(--a) 100%)' }}
      />
      <div className="absolute inset-x-0 bottom-0 h-24" style={{ background: 'linear-gradient(to top, var(--base), transparent)' }} />

      <motion.div style={{ opacity: fade }} className="relative mx-auto grid w-full max-w-7xl items-center gap-12 px-5 pb-28 pt-32 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-gradient-to-r from-white/20 to-white/5 px-4 py-1.5 text-xs font-bold text-white backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5 text-[color:var(--a)]" />
              {t('landing.hero.badge', 'Built for Bars & Grills')}
            </span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 40, filter: 'blur(12px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            transition={{ delay: 0.35, duration: 0.9, ease: EASE }}
            className="mt-6 text-5xl font-black leading-[1.05] tracking-tight text-white sm:text-6xl xl:text-7xl"
          >
            {t('landing.hero.title1', 'Run Your Bar & Grill')}{' '}
            <GradientText>{t('landing.hero.title2', 'Smarter, Faster, Profitable')}</GradientText>
          </motion.h1>

          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }} className="mt-6 max-w-xl text-base text-white/80 sm:text-lg">
            {t('landing.hero.desc', 'Complete POS & management for bars and grills — real-time sales, inventory, analytics, and smart notifications in one beautiful dashboard.')}
          </motion.p>

          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.75 }} className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Cta to="/login">{t('landing.cta.signin', 'Sign In')} <ArrowRight className="h-4 w-4" /></Cta>
            <Cta to="/register" variant="glass">{t('landing.cta.register', 'Register Business')} <Building2 className="h-4 w-4" /></Cta>
          </motion.div>

          <div className="mt-10 flex flex-wrap gap-3">
            {trust.map(({ icon: Icon, label }, i) => (
              <motion.span
                key={label}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.9 + i * 0.1 }}
                className="flex items-center gap-2 rounded-full bg-gradient-to-r from-white/15 to-transparent px-3 py-1.5 text-xs font-medium text-white/85"
              >
                <Icon className="h-4 w-4 text-[color:var(--a)]" /> {label}
              </motion.span>
            ))}
          </div>
        </div>

        {/* Floating dashboard preview */}
        <motion.div initial={{ opacity: 0, x: 60, rotateY: -20 }} animate={{ opacity: 1, x: 0, rotateY: -6 }} transition={{ delay: 0.4, duration: 1 }} style={{ transformPerspective: 1200 }} className="relative hidden lg:block">
          <motion.div
            animate={{ y: [0, -14, 0] }}
            transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
            className="rounded-[2rem] bg-gradient-to-br from-white/50 via-white/10 to-white/30 p-px shadow-2xl"
          >
            <div className="overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#2C1810]/90 to-[#0F0A08]/90 text-white backdrop-blur-2xl">
              <Photo src={posTerminal} alt="POS terminal in use" className="h-52" />
              <div className="p-5">
                <div className="mb-3 flex items-center justify-between text-sm font-bold">
                  {t('landing.hero.preview.title', 'Live Dashboard')}
                  <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10px] uppercase tracking-wider text-white/70">Sample data</span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {STATS.slice(0, 2).map((s) => (
                    <div key={s.label} className="rounded-2xl bg-gradient-to-br from-white/15 to-white/5 p-3">
                      <p className="flex items-center gap-1.5 text-[11px] text-white/60"><s.icon className="h-3.5 w-3.5 text-[color:var(--a)]" /> {s.label}</p>
                      <p className="mt-1 text-xl font-black">{s.value}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
          <motion.div
            animate={{ y: [0, 10, 0] }}
            transition={{ duration: 4, repeat: Infinity }}
            className="absolute -bottom-8 -left-8 flex items-center gap-3 rounded-2xl border border-white/20 bg-gradient-to-r from-[#1A120E]/95 to-[#2C1810]/90 p-4 text-white shadow-2xl"
          >
            <span className="rounded-xl bg-gradient-to-br from-amber-500/40 to-amber-500/10 p-2"><Bell className="h-5 w-5 text-amber-300" /></span>
            <span className="text-xs"><b className="block text-sm">Low Stock</b>Chicken Wings · 20 kg left</span>
          </motion.div>
        </motion.div>
      </motion.div>

      <motion.button onClick={() => scrollTo('features')} animate={{ y: [0, 8, 0] }} transition={{ duration: 1.8, repeat: Infinity }} className="absolute bottom-6 left-1/2 -translate-x-1/2 text-[color:var(--hl)]" aria-label="Scroll down">
        <ChevronDown className="h-8 w-8" />
      </motion.button>
    </section>
  );
}

/* ================================================================== */
/*  Moving photo strip                                                 */
/* ================================================================== */
function PhotoStrip() {
  const photos = [barInterior, beer, steak, crowd, kitchen, grill, cocktails];
  return (
    <div className="relative overflow-hidden py-10" aria-hidden="true">
      <motion.div className="flex w-max gap-5 pr-5" animate={{ x: ['0%', '-50%'] }} transition={{ duration: 40, repeat: Infinity, ease: 'linear' }}>
        {[...photos, ...photos].map((src, i) => (
          <Photo key={i} src={src} alt="" className="h-40 w-64 rounded-3xl shadow-xl sm:h-48 sm:w-80" />
        ))}
      </motion.div>
      <div className="pointer-events-none absolute inset-y-0 left-0 w-24" style={{ background: 'linear-gradient(to right, var(--base), transparent)' }} />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-24" style={{ background: 'linear-gradient(to left, var(--base), transparent)' }} />
    </div>
  );
}

/* ================================================================== */
/*  Page                                                               */
/* ================================================================== */
export function LandingPage() {
  const { t } = useTranslation();
  const { isDark, colorPalette } = useTheme();
  const [day, setDay] = useState(5); // selected bar in the revenue chart

  const primary = colorPalette?.primary || '#C73A2B';
  const secondary = colorPalette?.secondary || '#2C1810';
  const accent = colorPalette?.accent || '#D4A843';
  const base = isDark ? '#0F0A08' : '#F8F6F3';

  /* All theme colours and gradients are defined once, here. */
  const theme = {
    '--p': primary,
    '--a': accent,
    '--base': base,
    '--hl': isDark ? accent : primary,
    '--ink': isDark ? '#F5F0EB' : secondary,
    '--muted': isDark ? '#C4B5A5' : '#5C4B3F',
    '--line': alpha(isDark ? accent : primary, 20),
    '--glow': alpha(accent, 28),
    '--brand': `linear-gradient(135deg, ${primary}, ${accent})`,
    '--page': isDark
      ? 'linear-gradient(160deg, #0F0A08, #1F140F 50%, #0F0A08)'
      : 'linear-gradient(160deg, #F8F6F3, #F1E9E1 50%, #F8F6F3)',
    '--nav': isDark
      ? 'linear-gradient(90deg, rgba(20,13,10,.92), rgba(44,24,16,.82))'
      : 'linear-gradient(90deg, rgba(255,255,255,.94), rgba(250,241,232,.86))',
    '--card': isDark
      ? 'linear-gradient(145deg, rgba(255,255,255,.08), rgba(255,255,255,.02))'
      : 'linear-gradient(145deg, rgba(255,255,255,.98), rgba(255,247,238,.82))',
    '--soft': `linear-gradient(135deg, ${alpha(primary, 14)}, ${alpha(accent, 8)})`,
    '--photo': `linear-gradient(to top, rgba(15,10,8,.82) 0%, ${alpha(primary, 22)} 50%, ${alpha(accent, 8)} 100%)`,
    background: 'var(--page)',
  } as CSSProperties;

  const particlesInit = useCallback(async (engine: any) => {
    await loadSlim(engine);
  }, []);

  const trust = [
    { icon: CheckCircle2, label: t('landing.trust.realtime', 'Real‑time Data') },
    { icon: Clock, label: t('landing.trust.uptime', '99.9% Uptime') },
    { icon: Wifi, label: t('landing.trust.availability', 'Availability') },
    { icon: Shield, label: t('landing.trust.security', 'Enterprise Security') },
  ];

  const features = [
    { icon: Activity, image: crowd, title: t('landing.features.operations.title', 'Real-Time Operations'), desc: t('landing.features.operations.desc', 'Instant visibility of sales, inventory levels, and order status — updated live as transactions occur.') },
    { icon: BarChart3, image: dashboard, title: t('landing.features.analytics.title', 'Business Analytics'), desc: t('landing.features.analytics.desc', 'Daily, monthly, and annual sales reports, inventory trends, and performance insights in one dashboard.') },
    { icon: Bell, image: beer, title: t('landing.features.notifications.title', 'Smart Notifications'), desc: t('landing.features.notifications.desc', 'Automatic alerts for low stock, subscription expiry, failed logins, and important business activities.') },
  ];

  const showcases = [
    {
      image: cocktails, icon: CreditCard,
      tag: t('landing.showcase.pos', 'Fast POS Checkout'),
      title: t('landing.showcase.posTitle', 'Orders That Move as Fast as Your Bar'),
      desc: t('landing.showcase.posDesc', 'Take orders at the table, at the bar, or at the counter. Send them straight to the kitchen and bar screens — no shouting, no missed tickets.'),
      points: [
        t('landing.showcase.posPoint1', 'Table-side ordering with instant sync'),
        t('landing.showcase.posPoint2', 'Split bills, tips & multiple payment methods'),
        t('landing.showcase.posPoint3', 'Offline mode — keep selling if the internet drops'),
      ],
    },
    {
      image: grill, icon: UtensilsCrossed,
      tag: t('landing.showcase.kitchen', 'Kitchen Display'),
      title: t('landing.showcase.kitchenTitle', 'A Kitchen That Never Loses a Ticket'),
      desc: t('landing.showcase.kitchenDesc', 'Orders appear on the kitchen screen the second they’re placed. Color-coded timers show what’s on time and what needs attention.'),
      points: [
        t('landing.showcase.kitchenPoint1', 'Live ticket timers & color alerts'),
        t('landing.showcase.kitchenPoint2', 'Mark items out of stock instantly'),
        t('landing.showcase.kitchenPoint3', 'Works on any tablet or monitor'),
      ],
    },
  ];

  const devices = [
    { icon: Monitor, title: t('landing.showcase.device1', 'Desktop Dashboard'), desc: t('landing.showcase.device1Desc', 'Full control from the back office.') },
    { icon: Smartphone, title: t('landing.showcase.device2', 'Mobile & Tablet'), desc: t('landing.showcase.device2Desc', 'Take orders anywhere on the floor.') },
    { icon: Globe, title: t('landing.showcase.device3', 'Cloud Synced'), desc: t('landing.showcase.device3Desc', 'Every device stays in real time.') },
  ];

  const gallery = [
    { src: barInterior, label: t('landing.gallery.item1', 'Bar Interior'), span: 'col-span-2 row-span-2' },
    { src: beer, label: t('landing.gallery.item2', 'Craft Beer'), span: '' },
    { src: steak, label: t('landing.gallery.item3', 'Grilled Steak'), span: '' },
    { src: crowd, label: t('landing.gallery.item4', 'Happy Hour'), span: '' },
    { src: kitchen, label: t('landing.gallery.item5', 'Kitchen'), span: '' },
    { src: dashboard, label: t('landing.gallery.item6', 'Business Analytics'), span: 'col-span-2' },
  ];

  return (
    <MotionConfig reducedMotion="user">
      <ParticlesProvider init={particlesInit}>
        <main className="relative min-h-screen w-full overflow-x-hidden" style={theme}>
          <Particles
            id="tsparticles"
            className="pointer-events-none fixed inset-0 z-0"
            options={{
              fullScreen: { enable: false },
              background: { color: { value: 'transparent' } },
              fpsLimit: 60,
              particles: {
                color: { value: isDark ? accent : primary },
                links: { enable: true, color: isDark ? accent : primary, distance: 150, opacity: 0.1, width: 1 },
                move: { enable: true, speed: 0.5, outModes: { default: 'bounce' } },
                number: { value: isDark ? 24 : 40, density: { enable: true, width: 800, height: 800 } },
                opacity: { value: 0.14 },
                size: { value: { min: 1, max: 2 } },
              },
              detectRetina: true,
            }}
          />

          <Navbar />

          <div className="relative z-10">
            <Hero trust={trust} />
            <PhotoStrip />

            {/* ===== Features ===== */}
            <section id="features" className="scroll-mt-20 px-5 py-24">
              <div className="mx-auto max-w-7xl">
                <SectionHeading
                  badge={t('landing.features.badge', 'Why GrillPOS')}
                  title={t('landing.features.title', 'Everything Your Bar & Grill Needs')}
                  subtitle={t('landing.features.subtitle', 'From the bar to the kitchen, from the floor to the back office — one system that keeps it all in sync.')}
                />
                <div className="grid gap-6 md:grid-cols-3">
                  {features.map((f, i) => (
                    <Reveal key={f.title} delay={i * 0.12}>
                      <GlowCard>
                        <Photo src={f.image} alt={f.title} className="h-48" />
                        <div className="relative p-6">
                          <span className="absolute -top-8 left-6 rounded-2xl bg-[image:var(--brand)] p-3.5 text-white shadow-xl transition-transform group-hover:-rotate-6 group-hover:scale-110">
                            <f.icon className="h-7 w-7" />
                          </span>
                          <h3 className="mt-6 text-xl font-extrabold text-[color:var(--ink)]">{f.title}</h3>
                          <p className="mt-2 text-sm leading-relaxed text-[color:var(--muted)]">{f.desc}</p>
                        </div>
                      </GlowCard>
                    </Reveal>
                  ))}
                </div>
              </div>
            </section>

            {/* ===== Product showcase ===== */}
            <section id="showcase" className="scroll-mt-20 px-5 py-24">
              <div className="mx-auto max-w-7xl">
                <SectionHeading
                  badge={t('landing.showcase.badge', 'See It In Action')}
                  title={t('landing.showcase.title', 'Built for the Floor, the Bar & the Kitchen')}
                  subtitle={t('landing.showcase.subtitle', 'Every screen, every device, every station — connected in real time.')}
                />

                {showcases.map((s, i) => (
                  <div key={s.title} className="mb-24 grid items-center gap-12 lg:grid-cols-2">
                    <Reveal x={i % 2 ? 60 : -60} className={i % 2 ? 'lg:order-2' : ''}>
                      <div className="rounded-[2rem] bg-[image:var(--brand)] p-[3px] shadow-2xl">
                        <Photo src={s.image} alt={s.tag} className="h-80 rounded-[1.85rem] sm:h-[26rem]">
                          <span className="absolute bottom-5 left-5 flex items-center gap-3 rounded-2xl bg-gradient-to-r from-black/70 to-black/30 py-2 pl-2 pr-5 text-sm font-bold text-white backdrop-blur-md">
                            <span className="rounded-xl bg-[image:var(--brand)] p-2"><s.icon className="h-5 w-5" /></span>
                            {s.tag}
                          </span>
                        </Photo>
                      </div>
                    </Reveal>
                    <Reveal delay={0.1}>
                      <h3 className="text-2xl font-black text-[color:var(--ink)] sm:text-4xl">{s.title}</h3>
                      <p className="my-5 text-base text-[color:var(--muted)]">{s.desc}</p>
                      <Checklist points={s.points} />
                      <Link to="/register" className="group mt-7 inline-flex items-center gap-2 text-sm font-bold text-[color:var(--hl)]">
                        {t('landing.showcase.try', 'Try it free')}
                        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-2" />
                      </Link>
                    </Reveal>
                  </div>
                ))}

                <div className="grid gap-5 sm:grid-cols-3">
                  {devices.map((d, i) => (
                    <Reveal key={d.title} delay={i * 0.1}>
                      <GlowCard className="p-7 text-center">
                        <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[image:var(--brand)] text-white shadow-lg">
                          <d.icon className="h-7 w-7" />
                        </span>
                        <h4 className="font-extrabold text-[color:var(--ink)]">{d.title}</h4>
                        <p className="mt-1 text-sm text-[color:var(--muted)]">{d.desc}</p>
                      </GlowCard>
                    </Reveal>
                  ))}
                </div>
              </div>
            </section>

            {/* ===== Analytics ===== */}
            <section id="analytics" className="scroll-mt-20 px-5 py-24">
              <div className="mx-auto max-w-7xl">
                <SectionHeading
                  badge={t('landing.analytics.badge', 'Live Demo Data')}
                  title={t('landing.analytics.title', 'See Your Business at a Glance')}
                  subtitle={t('landing.analytics.subtitle', 'This is a live preview of your dashboard — seeded with sample data so you can see exactly what you’ll get.')}
                />

                <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
                  {STATS.map((s, i) => (
                    <Reveal key={s.label} delay={i * 0.08}>
                      <GlowCard className="p-5">
                        <div className="flex items-center justify-between">
                          <span className="rounded-xl bg-[image:var(--soft)] p-2 text-[color:var(--hl)]"><s.icon className="h-5 w-5" /></span>
                          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs font-bold text-emerald-500">{s.change}</span>
                        </div>
                        <p className="mt-4 text-2xl font-black text-[color:var(--ink)]">{s.value}</p>
                        <p className="text-xs text-[color:var(--muted)]">{s.label}</p>
                      </GlowCard>
                    </Reveal>
                  ))}
                </div>

                <div className="grid gap-6 lg:grid-cols-5">
                  <Reveal className="lg:col-span-3">
                    <GlowCard className="p-6">
                      <div className="flex items-start justify-between">
                        <div>
                          <h3 className="text-sm font-bold text-[color:var(--muted)]">{t('landing.analytics.chartTitle', 'Weekly Revenue')}</h3>
                          <p className="text-3xl font-black text-[color:var(--ink)]">${SALES[day].value.toLocaleString()}</p>
                          <p className="text-xs text-[color:var(--hl)]">{SALES[day].day} · Sample data</p>
                        </div>
                      </div>
                      <div className="mt-6 flex h-56 items-end gap-2 sm:gap-4">
                        {SALES.map((d, i) => (
                          <button key={d.day} onClick={() => setDay(i)} onMouseEnter={() => setDay(i)} aria-label={`${d.day}: $${d.value}`} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                            <motion.span
                              initial={{ height: 0 }}
                              whileInView={{ height: `${(d.value / MAX_SALE) * 85}%` }}
                              viewport={{ once: true }}
                              transition={{ delay: i * 0.08, type: 'spring', stiffness: 80 }}
                              className={`block w-full rounded-xl bg-[image:var(--brand)] transition-opacity ${day === i ? 'opacity-100 shadow-lg' : 'opacity-40'}`}
                            />
                            <span className="text-[11px] font-semibold text-[color:var(--muted)]">{d.day}</span>
                          </button>
                        ))}
                      </div>
                    </GlowCard>
                  </Reveal>

                  <Reveal delay={0.1} className="lg:col-span-2">
                    <GlowCard className="p-6">
                      <h3 className="mb-4 flex items-center justify-between text-sm font-bold text-[color:var(--ink)]">
                        {t('landing.analytics.ordersTitle', 'Live Orders')}
                        <span className="flex items-center gap-1.5 text-xs text-emerald-500">
                          <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" /> Demo
                        </span>
                      </h3>
                      <div className="space-y-3">
                        {ORDERS.map((o, i) => (
                          <motion.div
                            key={o.id}
                            initial={{ opacity: 0, x: 30 }}
                            whileInView={{ opacity: 1, x: 0 }}
                            viewport={{ once: true }}
                            transition={{ delay: i * 0.12 }}
                            whileHover={{ scale: 1.03 }}
                            className="flex items-center justify-between gap-3 rounded-2xl bg-[image:var(--soft)] p-3.5"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[color:var(--ink)]">{o.id} · {o.table}</p>
                              <p className="truncate text-[11px] text-[color:var(--muted)]">{o.items}</p>
                            </div>
                            <div className="text-right">
                              <p className="text-xs font-black text-[color:var(--hl)]">{o.total}</p>
                              <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${STATUS_CLASS[o.status]}`}>{o.status}</span>
                            </div>
                          </motion.div>
                        ))}
                      </div>
                    </GlowCard>
                  </Reveal>
                </div>
              </div>
            </section>

            {/* ===== Inventory ===== */}
            <section id="inventory" className="scroll-mt-20 px-5 py-24">
              <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-2">
                <Reveal x={-60}>
                  <Badge>{t('landing.inventory.badge', 'Inventory Control')}</Badge>
                  <h2 className="text-3xl font-black tracking-tight text-[color:var(--ink)] sm:text-5xl">
                    {t('landing.inventory.title', 'Never Run Out of What Sells Best')}
                  </h2>
                  <p className="my-5 text-base text-[color:var(--muted)]">
                    {t('landing.inventory.desc', 'Track every bottle, every steak, every ingredient in real time. Get alerts before you run out — not after a customer complains.')}
                  </p>
                  <Checklist points={[
                    t('landing.inventory.point1', 'Automatic low-stock alerts'),
                    t('landing.inventory.point2', 'Recipe-level ingredient tracking'),
                    t('landing.inventory.point3', 'Waste & shrinkage reports'),
                  ]} />
                </Reveal>

                <Reveal x={60}>
                  <GlowCard className="p-7">
                    <h3 className="mb-5 flex items-center justify-between font-bold text-[color:var(--ink)]">
                      {t('landing.inventory.panelTitle', 'Stock Levels')}
                      <Package className="h-5 w-5 text-[color:var(--hl)]" />
                    </h3>
                    <div className="space-y-5">
                      {INVENTORY.map((item, i) => (
                        <div key={item.name}>
                          <div className="mb-2 flex items-center justify-between text-xs">
                            <span className="font-bold text-[color:var(--ink)]">{item.name}</span>
                            <span className="flex items-center gap-2 text-[color:var(--muted)]">
                              {item.stock} {item.unit}
                              <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${STATUS_CLASS[item.status]}`}>{item.status}</span>
                            </span>
                          </div>
                          <div className="h-3 overflow-hidden rounded-full bg-gradient-to-r from-black/10 to-black/5">
                            <motion.div
                              initial={{ width: 0 }}
                              whileInView={{ width: `${item.level}%` }}
                              viewport={{ once: true }}
                              transition={{ duration: 1.1, delay: i * 0.12, ease: EASE }}
                              className={`h-full rounded-full ${
                                item.status === 'Critical' ? 'bg-gradient-to-r from-red-500 to-orange-500'
                                  : item.status === 'Low' ? 'bg-gradient-to-r from-amber-500 to-yellow-400'
                                  : 'bg-[image:var(--brand)]'
                              }`}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </GlowCard>
                </Reveal>
              </div>
            </section>

            {/* ===== Gallery (bento grid) ===== */}
            <section className="px-5 py-24">
              <div className="mx-auto max-w-7xl">
                <SectionHeading
                  badge="Gallery"
                  title={t('landing.gallery.title', 'Made for Places Like Yours')}
                  subtitle={t('landing.gallery.subtitle', 'Bars, grills, pubs, and restaurants — GrillPOS fits right in.')}
                />
                <div className="grid auto-rows-[160px] grid-cols-2 gap-4 md:auto-rows-[220px] md:grid-cols-4">
                  {gallery.map((g, i) => (
                    <Reveal key={g.label} delay={i * 0.08} className={g.span}>
                      <Photo src={g.src} alt={g.label} className="h-full rounded-3xl shadow-xl">
                        <span className="absolute bottom-4 left-4 translate-y-1 text-sm font-bold text-white transition-transform group-hover:-translate-y-1">{g.label}</span>
                      </Photo>
                    </Reveal>
                  ))}
                </div>
              </div>
            </section>

            {/* ===== Final CTA ===== */}
            <section id="cta" className="px-5 py-24">
              <Reveal className="relative mx-auto max-w-6xl overflow-hidden rounded-[2.5rem] shadow-2xl">
                <img src={steak} alt="" className="absolute inset-0 h-full w-full object-cover" />
                <div
                  className="absolute inset-0"
                  style={{ background: `linear-gradient(125deg, rgba(15,10,8,.94) 0%, ${alpha(primary, 85)} 60%, ${alpha(accent, 70)} 100%)` }}
                />
                <div className="relative px-6 py-20 text-center text-white">
                  <motion.span animate={{ y: [0, -8, 0] }} transition={{ duration: 2.5, repeat: Infinity }} className="mb-6 inline-flex rounded-3xl bg-gradient-to-br from-white/30 to-white/5 p-4 backdrop-blur-md">
                    <UtensilsCrossed className="h-9 w-9" />
                  </motion.span>
                  <h2 className="text-3xl font-black sm:text-5xl">{t('landing.cta.title', 'Ready to Run a Smarter Bar & Grill?')}</h2>
                  <p className="mx-auto mt-4 max-w-xl text-white/85">
                    {t('landing.cta.desc', 'Join bars and grills already using GrillPOS to save time, cut waste, and grow revenue.')}
                  </p>
                  <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
                    <Cta to="/register">{t('landing.cta.register', 'Register Business')} <ArrowRight className="h-4 w-4" /></Cta>
                    <Cta to="/login" variant="glass">{t('landing.cta.signin', 'Sign In')}</Cta>
                  </div>
                  <div className="mt-9 flex flex-wrap justify-center gap-6">
                    {trust.map(({ icon: Icon, label }) => (
                      <span key={label} className="flex items-center gap-1.5 text-xs font-medium text-white/85">
                        <Icon className="h-4 w-4" /> {label}
                      </span>
                    ))}
                  </div>
                </div>
              </Reveal>
            </section>

            {/* ===== Footer ===== */}
            <footer className="px-5 pb-8">
              <div className="mx-auto max-w-7xl">
                <div className="mb-8 h-px bg-gradient-to-r from-transparent via-[color:var(--a)] to-transparent" />
                <div className="flex flex-col items-center justify-between gap-4 text-xs text-[color:var(--muted)] sm:flex-row">
                  <div className="flex items-center gap-2">
                    <img src={logo} alt="GrillPOS" className="h-7 w-auto" />
                    <span className="text-sm font-black text-[color:var(--ink)]">GrillPOS</span>
                  </div>
                  <p>© {new Date().getFullYear()} GrillPOS. {t('landing.footer.rights', 'All rights reserved.')}</p>
                  <div className="flex gap-4">
                    <span className="flex items-center gap-1.5"><Headphones className="h-4 w-4" /> {t('landing.footer.support', '24/7 Support')}</span>
                    <span className="flex items-center gap-1.5"><Lock className="h-4 w-4" /> {t('landing.footer.secure', 'Secure & Encrypted')}</span>
                  </div>
                </div>
              </div>
            </footer>
          </div>
        </main>
      </ParticlesProvider>
    </MotionConfig>
  );
}