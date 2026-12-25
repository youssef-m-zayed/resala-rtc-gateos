'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Building2, Calendar, CheckCircle2, Languages, Moon, Palette, Rocket, Sun } from 'lucide-react';
import { usePreferences } from '@/components/AppPreferencesProvider';

export default function OrgSignupPage() {
  const router = useRouter();
  const { lang, theme, toggleLang, toggleTheme, t } = usePreferences();

  const [orgName, setOrgName] = useState('');
  const [orgSlug, setOrgSlug] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [eventName, setEventName] = useState('');
  const [eventDate, setEventDate] = useState('2026-12-20');
  const [venue, setVenue] = useState('');
  const [accentColor, setAccentColor] = useState('#BE123C');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdInfo, setCreatedInfo] = useState<{ publicUrl: string } | null>(null);

  const previewSlug =
    (orgSlug || orgName)
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'your-org';

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/public/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orgName,
          orgSlug,
          fullName,
          email,
          password,
          eventName,
          eventDate,
          venue,
          accentColor,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || t('تعذر إنشاء المنظمة', 'Signup failed'));
        return;
      }
      setCreatedInfo({ publicUrl: json.publicUrl || '/' });
      router.push(json.redirectTo || '/admin');
    } catch {
      setError(t('تعذر الاتصال بالخادم', 'Network connection error'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F6F8FB] dark:bg-[#070A12] flex flex-col">
      <header className="h-14 bg-white dark:bg-[#0B1120] border-b border-slate-200 dark:border-white/10 px-4 sm:px-6 flex items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-2.5">
          <span
            className="w-8 h-8 rounded-lg text-white font-extrabold text-xs flex items-center justify-center"
            style={{ background: accentColor }}
          >
            GO
          </span>
          <span className="font-extrabold text-sm text-slate-900 dark:text-white">GateOS</span>
        </Link>
        <div className="flex items-center gap-2">
          <Link
            href="/login"
            className="h-9 px-3 rounded-lg border border-slate-200 dark:border-white/10 text-xs font-bold flex items-center"
          >
            {t('لديك حساب؟ دخول', 'Sign In')}
          </Link>
          <button
            type="button"
            onClick={toggleLang}
            className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-white/10 text-xs font-bold flex items-center gap-1"
          >
            <Languages className="w-3.5 h-3.5" />
            {lang === 'ar' ? 'EN' : 'AR'}
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="h-9 w-9 rounded-lg border border-slate-200 dark:border-white/10 flex items-center justify-center"
          >
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 bg-[#0B1120] text-white rounded-3xl p-7 border border-white/[0.08] space-y-5 shadow-studio-dark">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-amber-300 text-xs font-bold">
            <Rocket className="w-3.5 h-3.5" />
            <span>{t('إطلاق منظمتك في 60 ثانية', 'Launch Your Event OS in 60 Seconds')}</span>
          </div>
          <h1 className="text-2xl font-extrabold leading-tight">
            {t('منصة إدارة الفعاليات والتذاكر المستقلة لعلامتك التجارية', 'White-Label Event Ticketing, Gates & Credentials Platform')}
          </h1>
          <ul className="space-y-2.5 text-xs text-slate-300">
            {[
              t('رابط مستقل مخصص لشركتك ونشاطك', 'Dedicated multi-tenant portal URL & custom domain support'),
              t('تذاكر مجانية ومدفوعة + InstaPay وPromo Codes', 'Paid ticket tiers, promo codes & instant proof verification'),
              t('بوابات QR فورية وأوفلاين + تتبع الجلسات وساعات الاعتماد', 'Offline-resilient gate QR & workshop CME/CPD hours'),
              t('بوابة عارضين Lead Scanner + شهادات موثقة بـ SHA-256', 'Exhibitor lead scanner & cryptographic certificates'),
            ].map((item) => (
              <li key={item} className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <div className="p-3.5 rounded-xl bg-white/[0.06] border border-white/10 text-xs">
            <div className="text-slate-400 mb-1">{t('معاينة رابط منظمتك العام:', 'Your Public Portal URL:')}</div>
            <div dir="ltr" className="font-mono font-bold text-amber-300 truncate">
              /{previewSlug}/...
            </div>
          </div>
        </section>

        <section className="lg:col-span-7 bg-white dark:bg-[#0B1120] border border-slate-200/80 dark:border-white/[0.08] rounded-3xl p-6 sm:p-8 shadow-studio-light dark:shadow-studio-dark">
          <form onSubmit={handleSignup} className="space-y-4 text-xs">
            <div className="flex items-center gap-2 font-extrabold text-base text-slate-900 dark:text-white">
              <Building2 className="w-5 h-5 text-[#BE123C]" />
              <span>{t('بيانات المنظمة والفعالية الأولى', 'Organization & First Event Setup')}</span>
            </div>

            {error && (
              <div role="alert" className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-rose-700 dark:text-rose-200 font-bold">
                {error}
              </div>
            )}

            {createdInfo && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">
                {t('تم إنشاء المنظمة بنجاح! جاري التوجيه للوحة التحكم...', 'Organization created! Redirecting to /admin...')}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold mb-1">{t('اسم المنظمة / الشركة *', 'Organization Name *')}</label>
                <input
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  required
                  placeholder={t('أكاديمية النيل / TechConf EG', 'Acme Summits')}
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">{t('الرابط المختصر Slug (اختياري)', 'Custom Slug (optional)')}</label>
                <input
                  value={orgSlug}
                  onChange={(e) => setOrgSlug(e.target.value)}
                  dir="ltr"
                  placeholder="acme-summits"
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">{t('اسم مدير الحساب (Super Admin) *', 'Admin Full Name *')}</label>
                <input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">{t('البريد الإلكتروني للدخول *', 'Work Email *')}</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  dir="ltr"
                  placeholder="founder@company.com"
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-sans"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold mb-1">{t('كلمة المرور (6 أحرف على الأقل) *', 'Password (min 6 chars) *')}</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-slate-200 dark:border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2 flex items-center gap-2 font-extrabold text-slate-700 dark:text-slate-200">
                <Calendar className="w-4 h-4 text-[#BE123C]" />
                <span>{t('الفعالية الافتراضية الأولى', 'First Active Event')}</span>
              </div>
              <input
                value={eventName}
                onChange={(e) => setEventName(e.target.value)}
                placeholder={t('اسم الفعالية الأولى (اختياري)', 'First Event Title (optional)')}
                className="sm:col-span-2 h-11 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
              />
              <input
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                dir="ltr"
                className="h-11 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-sans tabular"
              />
              <input
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                placeholder={t('المقر / القاعة', 'Venue / Hall')}
                className="h-11 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
              />
              <div className="sm:col-span-2 flex items-center gap-3">
                <Palette className="w-4 h-4 text-slate-500" />
                <span className="font-bold">{t('لون الهوية البصرية:', 'Brand Accent Color:')}</span>
                <input
                  type="color"
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  className="w-10 h-8 rounded cursor-pointer border-0"
                />
                <span dir="ltr" className="font-mono text-slate-500">{accentColor}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 rounded-xl text-white font-bold text-sm transition disabled:opacity-60"
              style={{ background: accentColor }}
            >
              {submitting ? t('جاري إنشاء المنصة...', 'Provisioning Workspace...') : t('إنشاء المنظمة والدخول فوراً', 'Create Organization & Launch Console')}
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
