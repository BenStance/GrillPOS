// /pages/LandingPage.tsx
import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import Particles, { ParticlesProvider } from '@tsparticles/react';
import { loadSlim } from '@tsparticles/slim';
import { useTheme } from '@/app/providers/ThemeProvider';
import { useTranslation } from '@/app/providers/LanguageProvider';
import {
  Activity,
  BarChart3,
  Bell,
  Shield,
  Sun,
  Moon,
  ArrowRight,
  CheckCircle2,
  Clock,
  Wifi,
  Building2,
  UtensilsCrossed,
} from 'lucide-react';
import logo from '@/assets/images/logo.png';

export function LandingPage() {
  const { t } = useTranslation();
  const { mode, toggleMode, isDark, colorPalette } = useTheme();
  const [isAnimating, setIsAnimating] = useState(false);
  const [mounted, setMounted] = useState(false);

  const primaryColor = colorPalette?.primary || '#C73A2B';
  const secondaryColor = colorPalette?.secondary || '#2C1810';
  const accentColor = colorPalette?.accent || '#D4A843';

  const particlesInit = useCallback(async (engine: any) => {
    await loadSlim(engine);
  }, []);

  useEffect(() => {
    setMounted(true);
    const timer = setTimeout(() => setIsAnimating(true), 300);
    return () => clearTimeout(timer);
  }, []);

  if (!mounted) return null;

  const particleColor = isDark ? accentColor : primaryColor;
  const particleLinkColor = isDark ? accentColor : primaryColor;

  // Feature cards data
  const features = [
    {
      icon: Activity,
      title: t('landing.features.operations.title', 'Real-Time Operations'),
      desc: t('landing.features.operations.desc', 'Instant visibility of sales, inventory levels, and order status — updated live as transactions occur.'),
      delay: 0.2
    },
    {
      icon: BarChart3,
      title: t('landing.features.analytics.title', 'Business Analytics'),
      desc: t('landing.features.analytics.desc', 'Daily, monthly, and annual sales reports, inventory trends, and performance insights in one dashboard.'),
      delay: 0.3
    },
    {
      icon: Bell,
      title: t('landing.features.notifications.title', 'Smart Notifications'),
      desc: t('landing.features.notifications.desc', 'Automatic alerts for low stock, subscription expiry, failed logins, and important business activities.'),
      delay: 0.4
    }
  ];

  const trustIndicators = [
    { icon: CheckCircle2, label: t('landing.trust.realtime', 'Real‑time Data') },
    { icon: Clock, label: t('landing.trust.uptime', '99.9% Uptime') },
    { icon: Wifi, label: t('landing.trust.availability', 'Availability') },
    { icon: Shield, label: t('landing.trust.security', 'Enterprise Security') },
  ];

  return (
    <ParticlesProvider init={particlesInit}>
    <main className="relative h-[100dvh] min-h-[100dvh] w-full overflow-hidden">
      {/* ===== Background ===== */}
      <div className="absolute inset-0 z-0">
        <div className={`absolute inset-0 transition-colors duration-700 ${
          isDark 
            ? 'bg-gradient-to-br from-[#0F0A08] via-[#1A120E] to-[#0F0A08]' 
            : 'bg-gradient-to-br from-[#F8F6F3] via-[#F0EDE8] to-[#F8F6F3]'
        }`} />
        
        <motion.div
          animate={{ scale: [1, 1.2, 1], x: [0, 100, 0], y: [0, -50, 0] }}
          transition={{ duration: 20, repeat: Infinity, repeatType: "reverse" }}
          className={`absolute top-1/4 -left-20 w-96 h-96 rounded-full blur-3xl opacity-30 ${
            isDark ? 'bg-[#C73A2B]' : 'bg-[#C73A2B]'
          }`}
        />
        
        <motion.div
          animate={{ scale: [1, 1.3, 1], x: [0, -80, 0], y: [0, 60, 0] }}
          transition={{ duration: 25, repeat: Infinity, repeatType: "reverse" }}
          className={`absolute bottom-1/4 -right-20 w-96 h-96 rounded-full blur-3xl opacity-30 ${
            isDark ? 'bg-[#D4A843]' : 'bg-[#D4A843]'
          }`}
        />

        {isDark && (
          <div 
            className="absolute inset-0 opacity-10"
            style={{
              backgroundImage: `radial-gradient(circle at 1px 1px, ${accentColor} 1px, transparent 1px)`,
              backgroundSize: '40px 40px',
            }}
          />
        )}
      </div>

      {/* ===== Particles ===== */}
      <Particles
        id="tsparticles"
        options={{
          background: { color: { value: 'transparent' } },
          fpsLimit: 60,
          interactivity: {
            events: {
              onHover: { enable: true, mode: 'repulse' },
              onClick: { enable: true, mode: 'push' },
              resize: true,
            },
            modes: {
              repulse: { distance: 100, duration: 0.4 },
              push: { quantity: 2 },
            },
          },
          particles: {
            color: { value: particleColor },
            links: {
              color: particleLinkColor,
              distance: 150,
              enable: true,
              opacity: isDark ? 0.08 : 0.12,
              width: 1,
            },
            move: {
              enable: true,
              speed: 0.6,
              direction: 'none',
              random: true,
              straight: false,
              outModes: { default: 'bounce' },
            },
            number: {
              density: { enable: true, width: 800, height: 800 },
              value: isDark ? 30 : 50,
            },
            opacity: { value: isDark ? 0.1 : 0.15 },
            shape: { type: 'circle' },
            size: { value: { min: 1, max: 2 } },
          },
          detectRetina: true,
        }}
        className="absolute inset-0 pointer-events-none z-0"
      />

      {/* ===== Theme Toggle ===== */}
      <button
        onClick={toggleMode}
        className="absolute top-4 right-4 z-50 p-2.5 rounded-xl backdrop-blur-md shadow-lg hover:shadow-xl transition-all duration-300 border group"
        style={{
          background: isDark ? 'rgba(44, 24, 16, 0.3)' : 'rgba(255, 255, 255, 0.8)',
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

      {/* ===== Main Content - Centered Vertically ===== */}
      <div className="relative z-10 flex h-full w-full items-center justify-center">
        <div className="mx-auto w-full max-w-6xl px-4 py-4 sm:px-6">
          <div className={`max-w-6xl mx-auto text-center transition-all duration-1000 transform ${
            isAnimating ? 'translate-y-0 opacity-100' : 'translate-y-8 opacity-0'
          }`}>
            
            {/* ===== Logo ===== */}
            <motion.div
              animate={{ y: [0, -10, 0] }}
              transition={{ y: { duration: 2.5, repeat: Infinity, repeatType: 'loop', ease: 'easeInOut' } }}
              className="relative inline-flex mb-6"
            >
              <div className="relative">
                <div 
                  className="absolute inset-0 rounded-full blur-3xl opacity-60"
                  style={{ background: `radial-gradient(circle, ${primaryColor} 0%, ${accentColor} 100%)` }}
                />
                <div 
                  className="absolute inset-0 rounded-full blur-2xl opacity-40"
                  style={{ background: `radial-gradient(circle, ${accentColor} 0%, transparent 70%)` }}
                />
                {logo ? (
                  <img
                    src={logo}
                    alt="GrillPOS logo"
                    className="h-24 w-auto sm:h-28 md:h-32 lg:h-36 relative z-10 drop-shadow-2xl"
                    style={{ 
                      filter: isDark 
                        ? `drop-shadow(0 0 25px ${accentColor}) drop-shadow(0 0 10px ${primaryColor})`
                        : `drop-shadow(0 0 20px ${primaryColor}80)`
                    }}
                  />
                ) : (
                  <div className={`relative z-10 rounded-2xl p-4 shadow-2xl ${
                    isDark ? 'bg-[#2C1810]/50 backdrop-blur-md' : 'bg-white'
                  }`}>
                    <UtensilsCrossed className={`w-20 h-20 ${isDark ? 'text-[#D4A843]' : 'text-[#C73A2B]'}`} strokeWidth={1.5} />
                  </div>
                )}
              </div>
            </motion.div>

            {/* ===== Tagline ===== */}
            <p className={`text-lg md:text-xl mb-6 font-medium ${
              isDark ? 'text-[#C4B5A5]' : 'text-[#5C4B3F]'
            }`}>
              {t('landing.tagline', 'Complete POS & Management for Bars and Grills')}
            </p>
            
            {/* ===== Feature Cards - Hidden on mobile (sm and below) ===== */}
            <div className="hidden sm:grid sm:grid-cols-3 gap-4 sm:gap-5 max-w-5xl mx-auto">
              {features.map((feature, idx) => (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: feature.delay }}
                  whileHover={{ y: -6, scale: 1.02 }}
                  className="group p-5 rounded-xl backdrop-blur-md shadow-lg transition-all duration-300 hover:shadow-2xl cursor-default"
                  style={{ 
                    background: isDark 
                      ? `linear-gradient(135deg, rgba(199, 58, 43, 0.2), rgba(212, 168, 67, 0.1))`
                      : `linear-gradient(135deg, rgba(199, 58, 43, 0.05), rgba(248, 246, 243, 0.9))`,
                    border: `1px solid ${isDark ? `${accentColor}30` : `${primaryColor}20`}`,
                    backdropFilter: 'blur(16px)'
                  }}
                >
                  <div 
                    className="w-12 h-12 rounded-xl p-2.5 mb-3 mx-auto transition-all duration-300 group-hover:scale-110 group-hover:shadow-lg"
                    style={{ 
                      background: `linear-gradient(135deg, ${primaryColor}, ${accentColor})`,
                      boxShadow: isDark ? `0 0 15px ${accentColor}60` : 'none'
                    }}
                  >
                    <feature.icon className="w-full h-full text-white" strokeWidth={1.8} />
                  </div>
                  <h3 className={`text-base font-bold mb-1.5 ${
                    isDark ? 'text-[#F5F0EB]' : 'text-[#1A120E]'
                  }`}>
                    {feature.title}
                  </h3>
                  <p className={`text-xs ${
                    isDark ? 'text-[#C4B5A5]' : 'text-[#5C4B3F]'
                  }`}>
                    {feature.desc}
                  </p>
                </motion.div>
              ))}
            </div>

            {/* ===== Buttons ===== */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.7 }}
              className="flex flex-col sm:flex-row gap-3 justify-center mt-6"
            >
              <Link to="/login">
                <button
                  className="inline-flex items-center justify-center gap-2 rounded-xl px-8 py-3.5 text-sm font-bold text-white transition-all duration-300 hover:shadow-2xl hover:scale-105 group relative overflow-hidden"
                  style={{ 
                    background: `linear-gradient(135deg, ${primaryColor}, ${accentColor})`,
                    boxShadow: isDark ? `0 0 20px ${accentColor}60` : `0 4px 15px ${primaryColor}50`
                  }}
                >
                  <span className="relative z-10 flex items-center gap-2">
                    {t('landing.cta.signin', 'Sign In')}
                    <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
                  </span>
                  <div className="absolute inset-0 bg-white opacity-0 group-hover:opacity-20 transition-opacity duration-300" />
                </button>
              </Link>
              <Link to="/register">
                <button
                  className="inline-flex items-center justify-center gap-2 rounded-xl border-2 px-8 py-3.5 text-sm font-bold transition-all duration-300 hover:shadow-xl hover:scale-105"
                  style={{
                    color: isDark ? '#F5F0EB' : primaryColor,
                    borderColor: isDark ? accentColor : primaryColor,
                    background: isDark ? 'rgba(212, 168, 67, 0.1)' : 'rgba(255, 255, 255, 0.65)',
                  }}
                >
                  {t('landing.cta.register', 'Register Business')}
                  <Building2 className="w-4 h-4" />
                </button>
              </Link>
            </motion.div>

            {/* ===== Trust Indicators ===== */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.9 }}
              className="flex flex-wrap items-center justify-center gap-6 mt-6"
            >
              {trustIndicators.map((item, idx) => (
                <div key={idx} className="flex items-center gap-1.5">
                  <item.icon className="w-3.5 h-3.5" style={{ color: isDark ? accentColor : primaryColor }} />
                  <span className={`text-xs font-medium ${
                    isDark ? 'text-[#C4B5A5]' : 'text-[#5C4B3F]'
                  }`}>
                    {item.label}
                  </span>
                </div>
              ))}
            </motion.div>
          </div>
        </div>
      </div>

      {/* ===== Bottom fade ===== */}
      <div className="absolute bottom-0 left-0 right-0 h-16 pointer-events-none z-20"
        style={{ 
          background: `linear-gradient(to top, ${isDark ? 'rgba(15,10,8,0.9)' : 'rgba(248,246,243,0.9)'}, transparent)`
        }}
      />
    </main>
    </ParticlesProvider>
  );
}