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
  const accent = accentColor || '#BE123C';

  const links = [
    { href: '/', label: t('الرئيسية', 'Home') },
    { href: '/register', label: t('سجّل الآن', 'Register') },
    { href: '/claim', label: t('تذكرتك', 'Claim') },
    { href: '/live', label: t('تفاعل القاعة', 'Live Q&A') },
    { href: '/verify', label: t('الشهادات', 'Verify') },
    { href: '/feedback', label: t('التقييم', 'Feedback') },
  ];

  return (
    <div className="sticky top-0 z-30">
      <header className="h-14 bg-white/95 dark:bg-[#0B1120]/95 backdrop-blur-md border-b border-slate-200/80 dark:border-white/[0.08] px-4 sm:px-6 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0 shrink">
          <Link href="/" className="flex items-center gap-2.5 min-w-0">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={eventName || 'GateOS'}
                width={32}
                height={32}
                className="w-8 h-8 rounded-lg object-cover bg-white p-0.5 border border-slate-200 dark:border-white/10 shrink-0"
              />
            ) : (
              <span
                className="w-8 h-8 rounded-lg text-white font-extrabold text-xs flex items-center justify-center shrink-0"
                style={{ background: accent }}
              >
                GO
              </span>
            )}
            <span className="font-extrabold text-sm text-slate-900 dark:text-white truncate max-w-[200px] sm:max-w-[280px]">
              {eventName || 'GateOS'}
            </span>
          </Link>
        </div>

        <nav aria-label="Primary" className="hidden xl:flex items-center gap-1 bg-slate-100 dark:bg-white/5 p-1 rounded-xl border border-slate-200/70 dark:border-white/10 shrink-0">
          {links.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap ${
                  active
                    ? 'bg-white dark:bg-[#131C31] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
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
            className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/5 flex items-center gap-1.5"
          >
            <Languages className="w-3.5 h-3.5" />
            {lang === 'ar' ? 'EN' : 'AR'}
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="h-9 w-9 rounded-lg border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/5 flex items-center justify-center"
          >
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
          <Link
            href="/login"
            className="h-9 px-3 rounded-lg bg-[#0B1120] dark:bg-white/10 text-white text-xs font-bold flex items-center gap-1.5 hover:opacity-90 transition"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden sm:inline">{t('دخول الفريق', 'Staff Login')}</span>
          </Link>
        </div>
      </header>

      <nav
        aria-label="Compact Navigation"
        className="xl:hidden flex items-center gap-1 overflow-x-auto px-3 py-1.5 bg-slate-50 dark:bg-[#0B1120] border-b border-slate-200 dark:border-white/10"
      >
        {links.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`px-2 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition ${
                active
                  ? 'bg-[#0B1120] dark:bg-[#BE123C] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/10'
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
