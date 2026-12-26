'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Languages,
  Lock,
  Mail,
  Moon,
  QrCode,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { usePreferences } from '@/components/AppPreferencesProvider';

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawNext = searchParams.get('next') || '';
  const reason = searchParams.get('reason');
  const rawTab = searchParams.get('tab');
  const initialTab = rawTab === 'code' ? 'code' : rawTab === 'gate' ? 'gate' : 'supabase';
  const prefillEmail = searchParams.get('email') || '';
  const { lang, theme, toggleLang, toggleTheme, t } = usePreferences();

  const [tab, setTab] = useState<'code' | 'supabase' | 'gate'>(initialTab);
  const [accessCode, setAccessCode] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [email, setEmail] = useState(prefillEmail);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const [recoveryStep, setRecoveryStep] = useState<'request' | 'confirm'>('request');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [recoveryNewPassword, setRecoveryNewPassword] = useState('');
  const [recoveryMsg, setRecoveryMsg] = useState('');
  const [recoveryBusy, setRecoveryBusy] = useState(false);
  const [pin, setPin] = useState('');
  const [gateName, setGateName] = useState('البوابة الرئيسية');
  const [loading, setLoading] = useState(false);
  const [cloudLatencyMs, setCloudLatencyMs] = useState<number | null>(null);

  useEffect(() => {
    const start = performance.now();
    fetch('/api/health', { cache: 'no-store' })
      .then((r) => {
        if (r.ok) setCloudLatencyMs(Math.max(1, Math.round(performance.now() - start)));
      })
      .catch(() => {});
  }, []);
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
        const msgMap: Record<string, string> = {
          INVALID_CREDENTIALS: t('البريد الإلكتروني أو كلمة المرور غير صحيحة.', 'Invalid email or password.'),
          INVALID_ACCESS_CODE: t('رمز الإدارة غير صحيح.', 'Invalid Admin Access Code.'),
          EMAIL_AND_PASSWORD_REQUIRED: t('أدخل البريد الإلكتروني وكلمة المرور.', 'Email and password are required.'),
          TOO_MANY_ATTEMPTS: t('محاولات كثيرة متتالية، انتظر دقيقة.', 'Too many attempts, wait a minute.'),
        };
        setError(msgMap[String(data.error)] || data.error || t('بيانات الدخول غير صحيحة', 'Invalid credentials'));
        return;
      }
      const roleDest = data.redirectTo || '/admin';
      let dest = roleDest;
      if (rawNext && rawNext.startsWith('/')) {
        if (roleDest === '/admin') {
          dest = rawNext;
        } else if (roleDest === '/exhibitor' && rawNext.startsWith('/exhibitor')) {
          dest = rawNext;
        } else if (roleDest === '/staff' && (rawNext.startsWith('/staff') || rawNext.startsWith('/gate'))) {
          dest = rawNext;
        }
      }
      router.push(dest);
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

  async function handleRecoveryRequest() {
    setRecoveryBusy(true);
    setRecoveryMsg('');
    setError('');
    try {
      const res = await fetch('/api/auth/recovery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'request', email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || t('تعذر إرسال رمز الاستعادة', 'Recovery request failed'));
        return;
      }
      setRecoveryMsg(data.message || '');
      if (data.sent && data.method === 'otp') {
        setRecoveryStep('confirm');
      }
    } catch {
      setError(t('تعذر الاتصال بالخادم', 'Network error'));
    } finally {
      setRecoveryBusy(false);
    }
  }

  async function handleRecoveryConfirm(e?: React.SyntheticEvent) {
    e?.preventDefault();
    setRecoveryBusy(true);
    setError('');
    try {
      const res = await fetch('/api/auth/recovery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'confirm',
          email,
          code: recoveryCode,
          newPassword: recoveryNewPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || t('تعذر تأكيد كلمة المرور الجديدة', 'Failed to reset password'));
        return;
      }
      router.push(data.redirectTo || '/admin');
      router.refresh();
    } catch {
      setError(t('تعذر الاتصال بالخادم', 'Network error'));
    } finally {
      setRecoveryBusy(false);
    }
  }

  return (
    <div className="min-h-screen flex bg-[#F5F5F7] dark:bg-[#000000]">
      {/* Executive Obsidian Panel */}
      <aside className="hidden lg:flex w-80 bg-[#1D1D1F] text-slate-300 flex-col justify-between p-7 border-e border-white/10">
        <div className="space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#0071E3] text-white font-extrabold text-sm flex items-center justify-center">
              GO
            </div>
            <div>
              <div className="text-white font-extrabold text-sm">GateOS</div>
              <div className="text-xs text-slate-400">{t('بوابة دخول فريق التنظيم والإدارة', 'Team & Organizer Access Portal')}</div>
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t border-white/10 text-xs leading-relaxed text-slate-300">
            <div className="p-3.5 rounded-xl bg-white/[0.04] border border-white/10 space-y-1">
              <div className="font-bold text-white flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                {t('دخول المنظمين بحسابات مستقلة', 'Personal Organizer Accounts')}
              </div>
              <p className="text-slate-400">
                {t('يوجّهك النظام تلقائياً إلى لوحة الإدارة أو بوابة المنظمين /staff حسب دورك.', 'Routes automatically to /admin or /staff workspace according to your RBAC role.')}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-white/[0.04] border border-white/10 space-y-1">
              <div className="font-bold text-white flex items-center gap-1.5">
                <QrCode className="w-4 h-4 text-amber-400" />
                {t('كل البوابات من شاشة واحدة', 'One Login Across Roles')}
              </div>
              <p className="text-slate-400">
                {t('المدير يدخل لـ /admin، المنظم لـ /staff، والراعي/العارض لـ /exhibitor، أو البوابات السريعة بـ Gate PIN.', 'Directors route to /admin, crew to /staff, sponsors to /exhibitor, and door scanners via Gate PIN.')}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-between text-[11px]">
              <span className="flex items-center gap-2 text-slate-300 font-semibold">
                <span className={`w-2 h-2 rounded-full ${cloudLatencyMs !== null ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
                {cloudLatencyMs !== null ? t('متصل بالسحابة', 'Cloud Edge Online') : t('جاري الاتصال...', 'Connecting...')}
              </span>
              {cloudLatencyMs !== null && (
                <span dir="ltr" className="font-mono font-bold text-emerald-400 tabular">{cloudLatencyMs}ms</span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 text-xs">
          <Link href="/" className="text-slate-400 hover:text-white flex items-center gap-2 transition">
            <ArrowRight className="w-3.5 h-3.5" />
            {t('الرئيسية', 'Event Home')}
          </Link>
          <Link href="/signup" className="text-amber-400 hover:underline font-bold">
            {t('منظمة جديدة؟ سجّل هنا', 'New Org? Sign Up')}
          </Link>
        </div>
      </aside>

      {/* Main Auth Area */}
      <main className="flex-1 flex flex-col">
        <header className="h-14 px-6 border-b border-slate-200 dark:border-white/10 bg-white dark:bg-[#1D1D1F] flex items-center justify-between">
          <Link href="/" className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#0071E3]" />
            <span>GateOS</span>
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
          <div className="max-w-md w-full bg-white dark:bg-[#1D1D1F] border border-slate-200/80 dark:border-white/[0.08] rounded-2xl p-6 shadow-studio-light dark:shadow-studio-dark space-y-5">
            <div>
              <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
                {t('تسجيل دخول الفريق', 'Team Sign In')}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {t('ادخل ببريدك وكلمة المرور، أو فعّل جهاز البوابة بـ PIN، أو استخدم رمز الإدارة.', 'Sign in with Email & Password, Gate Kiosk PIN, or Admin Key.')}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.08]">
              {[
                { key: 'supabase' as const, label: t('البريد وكلمة المرور', 'Email & Pass') },
                { key: 'gate' as const, label: t('البوابة PIN', 'Gate PIN') },
                { key: 'code' as const, label: t('رمز الإدارة', 'Admin Key') },
              ].map((item) => {
                const active = tab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => { setTab(item.key); setError(''); }}
                    className={`relative py-2 px-2 rounded-lg text-xs font-bold transition ${
                      active ? 'text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="login-mode-pill"
                        transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                        className="absolute inset-0 rounded-lg bg-white dark:bg-[#2C2C2E] shadow-sm border border-slate-200/60 dark:border-white/[0.08]"
                      />
                    )}
                    <span className="relative z-10">{item.label}</span>
                  </button>
                );
              })}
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
                    {t('رمز دخول الإدارة السحابي', 'Admin Access Code')}
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute top-3.5 start-3.5" />
                    <input
                      type={showCode ? 'text' : 'password'}
                      value={accessCode}
                      onChange={(e) => setAccessCode(e.target.value)}
                      required
                      autoComplete="current-password"
                      placeholder={t('أدخل رمز الإدارة', 'Enter admin access code')}
                      className="w-full h-11 ps-10 pe-10 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm font-sans tabular"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCode((v) => !v)}
                      aria-label={showCode ? t('إخفاء الرمز', 'Hide code') : t('إظهار الرمز', 'Show code')}
                      className="absolute top-2.5 end-2.5 w-7 h-7 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-200/60 dark:hover:bg-white/10"
                    >
                      {showCode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-11 rounded-xl bg-[#0071E3] hover:bg-[#005BB5] text-white text-sm font-bold transition disabled:opacity-60"
                >
                  {loading ? t('جاري التحقق...', 'Verifying...') : t('دخول لوحة الإدارة', 'Sign In to Admin Console')}
                </button>
              </form>
            )}

            {tab === 'supabase' && (
              <form onSubmit={handleAdminSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    {t('البريد الإلكتروني الشخصي', 'Organizer Email')}
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute top-3.5 start-3.5" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      dir="ltr"
                      placeholder="name@company.com"
                      className="w-full h-11 ps-10 pe-4 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm font-sans"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    {t('كلمة المرور أو الكود الشخصي', 'Password or Personal PIN')}
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute top-3.5 start-3.5" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      placeholder={t('أدخل كلمة المرور أو الكود الشخصي', 'Enter password or personal PIN')}
                      className="w-full h-11 ps-10 pe-10 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm font-sans"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? t('إخفاء كلمة المرور', 'Hide password') : t('إظهار كلمة المرور', 'Show password')}
                      className="absolute top-2.5 end-2.5 w-7 h-7 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-200/60 dark:hover:bg-white/10"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-11 rounded-xl bg-[#0071E3] hover:bg-[#005BB5] text-white text-sm font-bold transition disabled:opacity-60"
                >
                  {loading ? t('جاري تسجيل الدخول...', 'Signing in...') : t('دخول بوابة الفريق', 'Sign In to Workspace')}
                </button>

                <div className="flex items-center justify-between text-xs pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setRecoveryOpen((v) => !v);
                      setRecoveryMsg('');
                      setError('');
                    }}
                    className="text-[#0071E3] hover:underline font-semibold"
                  >
                    {t('نسيت كلمة المرور؟ استعادة عبر البريد', 'Forgot password? Reset via email')}
                  </button>
                  <Link href="/signup" className="text-slate-500 hover:text-slate-900 dark:hover:text-white font-semibold">
                    {t('إنشاء منظمة جديدة', 'New Org')}
                  </Link>
                </div>

                {recoveryOpen && (
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 space-y-3 text-xs">
                    {recoveryStep === 'request' ? (
                      <>
                        <div className="font-bold text-slate-800 dark:text-slate-200">
                          {t('إرسال رمز استعادة إلى بريدك المسجل', 'Send recovery code to your email')}
                        </div>
                        <button
                          type="button"
                          disabled={recoveryBusy || !email.includes('@')}
                          onClick={handleRecoveryRequest}
                          className="w-full h-9 rounded-lg bg-[#1D1D1F] dark:bg-white dark:text-black text-white font-bold disabled:opacity-50"
                        >
                          {recoveryBusy
                            ? t('جاري الإرسال...', 'Sending...')
                            : t('إرسال رمز التحقق الآن', 'Send Recovery Code')}
                        </button>
                      </>
                    ) : (
                      <div className="space-y-2">
                        <input
                          value={recoveryCode}
                          onChange={(e) => setRecoveryCode(e.target.value)}
                          placeholder={t('أدخل الرمز المكون من 6 أرقام', '6-digit code')}
                          dir="ltr"
                          className="w-full h-9 px-3 rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono"
                        />
                        <input
                          type="password"
                          value={recoveryNewPassword}
                          onChange={(e) => setRecoveryNewPassword(e.target.value)}
                          placeholder={t('كلمة المرور الجديدة (6+ أحرف)', 'New password (6+ chars)')}
                          className="w-full h-9 px-3 rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10"
                        />
                        <button
                          type="button"
                          disabled={recoveryBusy}
                          onClick={handleRecoveryConfirm}
                          className="w-full h-9 rounded-lg bg-[#0071E3] text-white font-bold"
                        >
                          {recoveryBusy ? t('جاري التحديث...', 'Updating...') : t('تعيين كلمة المرور والدخول', 'Reset Password & Sign In')}
                        </button>
                      </div>
                    )}
                    {recoveryMsg && (
                      <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 leading-relaxed">
                        {recoveryMsg}
                      </div>
                    )}
                  </div>
                )}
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
                    className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-[#2C2C2E] border border-slate-200 dark:border-white/10 text-sm font-semibold"
                  >
                    <option value="البوابة الرئيسية">البوابة الرئيسية (Main Gate)</option>
                    <option value="بوابة VIP">بوابة VIP (VIP Gate)</option>
                    <option value="مكتب الاستقبال">مكتب الاستقبال (Registration Desk)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    {t('رمز البوابة (Gate PIN)', 'Gate Kiosk PIN')}
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    required
                    placeholder={t('أدخل رمز البوابة', 'Enter Gate PIN')}
                    className="w-full h-11 px-4 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm font-sans tracking-widest text-center tabular"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-11 rounded-xl bg-[#1D1D1F] dark:bg-[#0071E3] text-white text-sm font-bold transition disabled:opacity-60"
                >
                  {loading ? t('جاري التفعيل...', 'Unlocking...') : t('فتح بوابة الدخول', 'Open Gate Scanner')}
                </button>
              </form>
            )}
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.08] flex items-center justify-between text-[11px]">
              <span className="flex items-center gap-2 text-slate-700 dark:text-slate-300 font-semibold">
                <span className={`w-2 h-2 rounded-full ${cloudLatencyMs !== null ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
                {cloudLatencyMs !== null ? t('متصل بالسحابة', 'Cloud Edge Online') : t('جاري الاتصال...', 'Connecting...')}
              </span>
              {cloudLatencyMs !== null && (
                <span dir="ltr" className="font-mono font-bold text-emerald-700 dark:text-emerald-400 tabular">{cloudLatencyMs}ms</span>
              )}
            </div>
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
        <div className="min-h-screen flex items-center justify-center bg-[#F5F5F7] dark:bg-[#000000]">
          <div className="w-80 h-72 rounded-2xl bg-slate-200 dark:bg-white/10 animate-pulse" />
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
