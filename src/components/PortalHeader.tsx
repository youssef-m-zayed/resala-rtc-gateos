'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Languages, Moon, ShieldCheck, Sun } from 'lucide-react';
import { usePreferences } from '@/components/AppPreferencesProvider';

export function PortalHeader({
  eventName,
  accentColor,
  logoUrl,
}: {
  eventName?: string;
  accentColor?: string;
  logoUrl?: string | null;
}) {
  const pathname = usePathname();
  const { lang, theme, toggleLang, toggleTheme, t } = usePreferences();
  const accent = accentColor || '#0071E3';

  const links = [
    { href: '/', label: t('نظرة عامة', 'Overview') },
    { href: '/register', label: t('التذاكر', 'Ticketing') },
    { href: '/claim', label: t('استلام التذكرة', 'Claim') },
    { href: '/live', label: t('المسرح المباشر', 'Live Stage') },
    { href: '/verify', label: t('التحقق', 'Verify') },
    { href: '/feedback', label: t('التقييم', 'Feedback') },
  ];

  return (
    <div className="sticky top-0 z-40">
      <header className="h-14 bg-white/85 dark:bg-[#1D1D1F]/85 backdrop-blur-xl border-b border-black/[0.06] dark:border-white/[0.08] px-4 sm:px-6 flex items-center justify-between gap-3 text-[#1D1D1F] dark:text-white">
        <div className="flex items-center gap-2.5 min-w-0 shrink">
          <Link href="/" className="flex items-center gap-2.5 min-w-0 group">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={eventName || 'GateOS'}
                width={28}
                height={28}
                className="w-7 h-7 rounded-lg object-cover bg-white p-0.5 border border-black/10 dark:border-white/15 shrink-0"
              />
            ) : (
              <svg width="26" height="26" viewBox="0 0 26 26" fill="none" aria-hidden="true" className="shrink-0">
                <rect width="26" height="26" rx="7" fill="#1D1D1F" />
                <circle cx="13" cy="13" r="4.5" stroke="#FFFFFF" strokeWidth="1.8" />
                <circle cx="13" cy="13" r="1.6" fill={accent} />
              </svg>
            )}
            <span dir="ltr" className="font-semibold text-sm tracking-tight truncate max-w-[165px] sm:max-w-[260px]">
              {eventName || 'GateOS'}
            </span>
          </Link>
        </div>

        <nav aria-label="Primary" className="hidden xl:flex items-center gap-1 shrink-0">
          {links.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition whitespace-nowrap ${
                  active
                    ? 'bg-black/[0.06] dark:bg-white/[0.12] text-[#1D1D1F] dark:text-white font-semibold'
                    : 'text-[#6E6E73] dark:text-zinc-300 hover:text-[#1D1D1F] dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={toggleLang}
            className="h-8 px-2.5 rounded-full border border-black/[0.08] dark:border-white/[0.12] text-[11px] font-medium text-[#1D1D1F] dark:text-zinc-200 hover:bg-black/[0.04] dark:hover:bg-white/[0.08] flex items-center gap-1.5 transition"
          >
            <Languages className="w-3.5 h-3.5 text-[#6E6E73] dark:text-zinc-300" />
            {lang === 'ar' ? 'EN' : 'AR'}
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="h-8 w-8 rounded-full border border-black/[0.08] dark:border-white/[0.12] text-[#1D1D1F] dark:text-zinc-200 hover:bg-black/[0.04] dark:hover:bg-white/[0.08] flex items-center justify-center transition"
          >
            {theme === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
          </button>
          <Link
            href="/login"
            className="h-8 px-3.5 rounded-full text-white text-xs font-medium flex items-center gap-1.5 hover:opacity-90 transition"
            style={{ background: accent }}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t('بوابة الفريق', 'Team Console')}</span>
          </Link>
        </div>
      </header>

      <nav
        aria-label="Compact Navigation"
        className="xl:hidden flex items-center gap-0.5 overflow-x-auto px-2.5 py-1.5 bg-[#F5F5F7]/95 dark:bg-[#1D1D1F]/95 backdrop-blur-md border-b border-black/[0.06] dark:border-white/[0.08]"
      >
        {links.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`px-2 py-1 rounded-full text-[11px] font-medium whitespace-nowrap transition ${
                active ? 'text-white' : 'text-[#6E6E73] dark:text-zinc-300 hover:text-[#1D1D1F] dark:hover:text-white'
              }`}
              style={active ? { background: accent } : undefined}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
