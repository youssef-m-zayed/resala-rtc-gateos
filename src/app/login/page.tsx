'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { KeyRound, Lock, Mail, Moon, QrCode, ShieldCheck, Sun, Languages, ArrowRight } from 'lucide-react';
import { usePreferences } from '@/components/AppPreferencesProvider';

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get('next') || '/admin';
  const reason = searchParams.get('reason');
  const { lang, theme, toggleLang, toggleTheme, t } = usePreferences();

  const [tab, setTab] = useState<'code' | 'supabase' | 'gate'>('code');
  const [accessCode, setAccessCode] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pin, setPin] = useState('');
  const [gateName, setGateName] = useState('البوابة الرئيسية');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(
    reason === 'admin_required'
      ? t('جلسة البوابة لا تسمح بالدخول للوحة الإدارة — سجّل بحساب الإدارة.', 'Gate session cannot access Admin console — please sign in as Admin.')
      : ''
  );

  async function handleAdminSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const payload =
        tab === 'supabase'
          ? { mode: 'supabase', email, password }
          : { mode: 'code', accessCode };

      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || t('بيانات الدخول غير صحيحة', 'Invalid credentials'));
        return;
      }
      router.push(nextPath.startsWith('/admin') ? nextPath : '/admin');
      router.refresh();
    } catch {
      setError(t('تعذر الاتصال بالخادم', 'Network error'));
    } finally {
      setLoading(false);
    }
  }

  async function handleGateSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/gate-pin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin, gateName }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || t('رمز البوابة غير صحيح', 'Invalid Gate PIN'));
        return;
      }
      router.push('/gate');
      router.refresh();
    } catch {
      setError(t('تعذر الاتصال بالخادم', 'Network error'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex bg-[#F6F8FB] dark:bg-[#070A12]">
      {/* Executive Obsidian Left Panel */}
      <aside className="hidden lg:flex w-80 bg-[#0B1120] text-slate-300 flex-col justify-between p-7 border-e border-white/10">
        <div className="space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#BE123C] text-white font-extrabold text-sm flex items-center justify-center">
              RTC
            </div>
            <div>
              <div className="text-white font-extrabold text-sm">GateOS Enterprise</div>
              <div className="text-xs text-slate-400">{t('بوابة الأمان والصلاحيات RBAC', 'RBAC Security Gateway')}</div>
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t border-white/10 text-xs leading-relaxed text-slate-300">
            <div className="p-3.5 rounded-xl bg-white/[0.04] border border-white/10 space-y-1">
              <div className="font-bold text-white flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                {t('جلسة الإدارة (Admin)', 'Admin Session')}
              </div>
              <p className="text-slate-400">
                {t('وصول كامل لـ CRM الـ 800+ مشارك، استوديو الشهادات، والربط السحابي.', 'Full access to 800+ CRM, certificate studio, and webhooks.')}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-white/[0.04] border border-white/10 space-y-1">
              <div className="font-bold text-white flex items-center gap-1.5">
                <QrCode className="w-4 h-4 text-amber-400" />
                {t('رمز البوابة المعزول (Gate PIN)', 'Isolated Gate PIN')}
              </div>
              <p className="text-slate-400">
                {t('تفعيل فوري لـ 6+ موبايلات على البوابة في ثوانٍ بدون صلاحيات إدارية.', 'Instant 6+ gate phone activation in seconds with zero admin exposure.')}
              </p>
            </div>
          </div>
        </div>

        <Link
          href="/"
          className="text-xs text-slate-400 hover:text-white flex items-center gap-2 transition"
        >
          <ArrowRight className="w-3.5 h-3.5" />
          {t('العودة للصفحة الرئيسية', 'Back to Home')}
        </Link>
      </aside>

      {/* Main Auth Area */}
      <main className="flex-1 flex flex-col">
        <header className="h-14 px-6 border-b border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1120] flex items-center justify-between">
          <Link href="/" className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#BE123C]" />
            <span>GateOS Cloud</span>
          </Link>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleLang}
              className="h-9 px-3 rounded-lg border border-slate-200 dark:border-white/10 text-xs font-bold flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-white/5"
            >
              <Languages className="w-3.5 h-3.5" />
              {lang === 'ar' ? 'EN' : 'AR'}
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="h-9 w-9 rounded-lg border border-slate-200 dark:border-white/10 flex items-center justify-center hover:bg-slate-50 dark:hover:bg-white/5"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <div className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-6 shadow-sm space-y-5">
            <div>
              <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
                {t('تسجيل الدخول الآمن', 'Secure Access Portal')}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {t('اختر نوع الجلسة: لوحة الإدارة أو منظم بوابة الدخول.', 'Choose session type: Admin Console or Gate Staff Kiosk.')}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200/70 dark:border-white/10">
              <button
                type="button"
                onClick={() => { setTab('code'); setError(''); }}
                className={`py-2 px-2 rounded-lg text-xs font-bold transition ${
                  tab === 'code'
                    ? 'bg-white dark:bg-[#131C31] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {t('كود الإدارة', 'Admin Code')}
              </button>
              <button
                type="button"
                onClick={() => { setTab('supabase'); setError(''); }}
                className={`py-2 px-2 rounded-lg text-xs font-bold transition ${
                  tab === 'supabase'
                    ? 'bg-white dark:bg-[#131C31] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {t('حساب Supabase', 'Supabase Auth')}
              </button>
              <button
                type="button"
                onClick={() => { setTab('gate'); setError(''); }}
                className={`py-2 px-2 rounded-lg text-xs font-bold transition ${
                  tab === 'gate'
                    ? 'bg-white dark:bg-[#131C31] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {t('دخول البوابة PIN', 'Gate PIN')}
              </button>
            </div>

            {error && (
              <div role="alert" className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold">
                {error}
              </div>
            )}

            {tab === 'code' && (
              <form onSubmit={handleAdminSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    {t('رمز دخول الإدارة السحابي (Admin Secret)', 'Admin Access Secret')}
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute top-3.5 start-3.5" />
                    <input
                      type="password"
                      value={accessCode}
                      onChange={(e) => setAccessCode(e.target.value)}
                      required
                      placeholder="RTC-ADMIN-2026"
                      dir="ltr"
                      className="w-full h-11 ps-10 pe-4 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm font-mono"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-11 rounded-xl bg-[#BE123C] hover:bg-[#9F1239] text-white text-sm font-bold transition disabled:opacity-60"
                >
                  {loading ? t('جاري التحقق...', 'Verifying...') : t('دخول لوحة الإدارة', 'Sign In to Admin Console')}
                </button>
              </form>
            )}

            {tab === 'supabase' && (
              <form onSubmit={handleAdminSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    {t('البريد الإلكتروني', 'Email Address')}
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute top-3.5 start-3.5" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      dir="ltr"
                      placeholder="admin@resala-rtc.org"
                      className="w-full h-11 ps-10 pe-4 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    {t('كلمة المرور', 'Password')}
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute top-3.5 start-3.5" />
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      dir="ltr"
                      className="w-full h-11 ps-10 pe-4 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-11 rounded-xl bg-[#BE123C] hover:bg-[#9F1239] text-white text-sm font-bold transition disabled:opacity-60"
                >
                  {loading ? t('جاري تسجيل الدخول...', 'Signing in...') : t('دخول عبر Supabase Auth', 'Sign In via Supabase Auth')}
                </button>
              </form>
            )}

            {tab === 'gate' && (
              <form onSubmit={handleGateSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    {t('اسم البوابة', 'Gate Name')}
                  </label>
                  <select
                    value={gateName}
                    onChange={(e) => setGateName(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm font-semibold"
                  >
                    <option value="البوابة الرئيسية">البوابة الرئيسية (Main Gate)</option>
                    <option value="بوابة VIP">بوابة VIP (VIP Gate)</option>
                    <option value="مكتب الاستقبال">مكتب الاستقبال (Registration Desk)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    {t('رمز البوابة (Event Gate PIN)', 'Event Gate PIN')}
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    required
                    placeholder="1234"
                    dir="ltr"
                    className="w-full h-11 px-4 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm font-mono tracking-widest text-center"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-11 rounded-xl bg-[#0B1120] dark:bg-[#BE123C] text-white text-sm font-bold transition disabled:opacity-60"
                >
                  {loading ? t('جاري التفعيل...', 'Unlocking...') : t('فتح بوابة الدخول (/gate)', 'Unlock Gate Scanner')}
                </button>
              </form>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#F6F8FB] dark:bg-[#070A12]">
          <div className="w-80 h-72 rounded-2xl bg-slate-200 dark:bg-white/10 animate-pulse" />
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
