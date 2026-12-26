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
  const accent = accentColor || '#4F46E5';

  const links = [
    { href: '/', label: t('المنصة', 'Overview') },
    { href: '/register', label: t('التذاكر', 'Ticketing') },
    { href: '/claim', label: t('استلام التذكرة', 'Claim') },
    { href: '/live', label: t('البث المباشر', 'Live Stage') },
    { href: '/verify', label: t('التحقق', 'Verify') },
    { href: '/feedback', label: t('التقييم', 'Feedback') },
  ];

  return (
    <div className="sticky top-0 z-40">
      <header className="h-14 bg-[#050507]/85 backdrop-blur-xl border-b border-white/[0.08] px-4 sm:px-6 flex items-center justify-between gap-3 text-white">
        <div className="flex items-center gap-2.5 min-w-0 shrink">
          <Link href="/" className="flex items-center gap-2.5 min-w-0 group">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={eventName || 'GateOS'}
                width={28}
                height={28}
                className="w-7 h-7 rounded-lg object-cover bg-white/10 p-0.5 border border-white/15 shrink-0"
              />
            ) : (
              <svg
                width="28"
                height="28"
                viewBox="0 0 28 28"
                fill="none"
                aria-hidden="true"
                className="shrink-0"
              >
                <rect width="28" height="28" rx="7" fill={accent} />
                <path
                  d="M9 10.5C9 9.67157 9.67157 9 10.5 9H17.5C18.3284 9 19 9.67157 19 10.5V17.5C19 18.3284 18.3284 19 17.5 19H10.5C9.67157 19 9 18.3284 9 17.5V10.5Z"
                  stroke="white"
                  strokeWidth="1.75"
                />
                <circle cx="14" cy="14" r="2.2" fill="#38BDF8" />
              </svg>
            )}
            <span className="font-bold text-sm tracking-tight text-white truncate max-w-[180px] sm:max-w-[260px]">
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
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
                  active
                    ? 'bg-white/[0.1] text-white'
                    : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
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
            className="h-8 px-2.5 rounded-lg border border-white/[0.1] text-[11px] font-semibold text-zinc-300 hover:text-white hover:bg-white/[0.06] flex items-center gap-1.5 transition"
          >
            <Languages className="w-3.5 h-3.5" />
            {lang === 'ar' ? 'EN' : 'AR'}
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="h-8 w-8 rounded-lg border border-white/[0.1] text-zinc-300 hover:text-white hover:bg-white/[0.06] flex items-center justify-center transition"
          >
            {theme === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
          </button>
          <Link
            href="/login"
            className="h-8 px-3 rounded-lg text-white text-xs font-semibold flex items-center gap-1.5 hover:opacity-90 transition shadow-sm"
            style={{ background: accent }}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t('لوحة التحكم', 'Console')}</span>
          </Link>
        </div>
      </header>

      <nav
        aria-label="Compact Navigation"
        className="xl:hidden flex items-center gap-1 overflow-x-auto px-3 py-1.5 bg-[#090B10]/95 backdrop-blur-md border-b border-white/[0.08]"
      >
        {links.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`px-2 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap transition ${
                active ? 'text-white' : 'text-zinc-400 hover:text-white hover:bg-white/[0.06]'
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
