'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Banknote,
  CheckCircle2,
  ExternalLink,
  FileText,
  Percent,
  Plus,
  Receipt,
  Ticket,
  Trash2,
  XCircle,
} from 'lucide-react';
import { usePreferences } from '@/components/AppPreferencesProvider';

interface TierRow {
  id: string;
  name: string;
  description?: string | null;
  price_cents: number;
  currency: string;
  quota: number;
  sold_count: number;
  allowed_sessions: string[];
  active: boolean;
}

interface PromoRow {
  id: string;
  code: string;
  discount_type: 'percent' | 'fixed';
  discount_value: number;
  max_uses: number;
  used_count: number;
  active: boolean;
}

interface OrderRow {
  id: string;
  buyer_name: string;
  buyer_email?: string | null;
  buyer_phone?: string | null;
  subtotal_cents: number;
  discount_cents: number;
  total_cents: number;
  currency: string;
  payment_method: string;
  payment_reference?: string | null;
  payment_proof_url?: string | null;
  status: 'pending_review' | 'paid' | 'rejected' | 'refunded';
  reject_reason?: string | null;
  created_at: string;
  ticket_tiers?: { name: string } | null;
  promo_codes?: { code: string } | null;
}

interface AgendaOption {
  id: string;
  title: string;
  start_time: string;
}

export function FinanceOrdersTab({ eventId }: { eventId?: string }) {
  const { t } = usePreferences();
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [tiers, setTiers] = useState<TierRow[]>([]);
  const [promoCodes, setPromoCodes] = useState<PromoRow[]>([]);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [agendaSessions, setAgendaSessions] = useState<AgendaOption[]>([]);
  const [metrics, setMetrics] = useState({
    grossPaidCents: 0,
    discountTotalCents: 0,
    pendingCount: 0,
    paidCount: 0,
  });

  // Payment settings
  const [instapay, setInstapay] = useState('');
  const [vodafoneCash, setVodafoneCash] = useState('');
  const [payInstructions, setPayInstructions] = useState('');
  const [savingPayConfig, setSavingPayConfig] = useState(false);

  // Create Tier form
  const [tierName, setTierName] = useState('');
  const [tierPriceEgp, setTierPriceEgp] = useState('0');
  const [tierQuota, setTierQuota] = useState('200');
  const [tierDesc, setTierDesc] = useState('');
  const [tierSessions, setTierSessions] = useState<string[]>([]);

  // Create Promo form
  const [promoCode, setPromoCode] = useState('');
  const [promoType, setPromoType] = useState<'percent' | 'fixed'>('percent');
  const [promoValue, setPromoValue] = useState('25');
  const [promoMax, setPromoMax] = useState('100');

  // Orders filter & invoice preview
  const [orderFilter, setOrderFilter] = useState<'all' | 'pending_review' | 'paid' | 'rejected'>('all');
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [invoicePreviewHtml, setInvoicePreviewHtml] = useState('');

  const loadCommerce = useCallback(async () => {
    setLoading(true);
    try {
      const qs = eventId ? `?eventId=${encodeURIComponent(eventId)}` : '';
      const res = await fetch(`/api/admin/commerce${qs}`, { cache: 'no-store' });
      if (res.ok) {
        const d = await res.json();
        setTiers(d.tiers || []);
        setPromoCodes(d.promoCodes || []);
        setOrders(d.orders || []);
        setAgendaSessions(d.agendaSessions || []);
        setMetrics(d.metrics || { grossPaidCents: 0, discountTotalCents: 0, pendingCount: 0, paidCount: 0 });
        setInstapay(d.event?.instapay_handle || '');
        setVodafoneCash(d.event?.vodafone_cash_number || '');
        setPayInstructions(d.event?.payment_instructions || '');
      }
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    loadCommerce();
  }, [loadCommerce]);

  async function savePaymentSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingPayConfig(true);
    try {
      const res = await fetch('/api/admin/event', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventId,
          instapay_handle: instapay,
          vodafone_cash_number: vodafoneCash,
          payment_instructions: payInstructions,
        }),
      });
      if (res.ok) {
        setNotice(t('تم حفظ بيانات استقبال المدفوعات (InstaPay / Vodafone Cash) ✓', 'Payment receiving handles saved ✓'));
      }
    } finally {
      setSavingPayConfig(false);
    }
  }

  async function handleCreateTier(e: React.FormEvent) {
    e.preventDefault();
    if (!tierName.trim()) return;
    const res = await fetch('/api/admin/commerce', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'tier',
        eventId,
        name: tierName,
        priceEgp: Number(tierPriceEgp || 0),
        quota: Number(tierQuota || 200),
        description: tierDesc,
        allowedSessions: tierSessions,
      }),
    });
    if (res.ok) {
      setTierName('');
      setTierPriceEgp('0');
      setTierDesc('');
      setTierSessions([]);
      setNotice(t('تمت إضافة فئة التذكرة بنجاح', 'Ticket tier created'));
      loadCommerce();
    }
  }

  async function handleCreatePromo(e: React.FormEvent) {
    e.preventDefault();
    if (!promoCode.trim()) return;
    const res = await fetch('/api/admin/commerce', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'promo',
        eventId,
        code: promoCode,
        discountType: promoType,
        discountValue: Number(promoValue || 0),
        maxUses: Number(promoMax || 100),
      }),
    });
    if (res.ok) {
      setPromoCode('');
      setNotice(t('تم إنشاء كود الخصم', 'Promo code created'));
      loadCommerce();
    }
  }

  async function handleOrderAction(orderId: string, action: 'approve' | 'reject') {
    let reason = '';
    if (action === 'reject') {
      reason = window.prompt(t('سبب رفض الإيصال (يُسجل في الطلب):', 'Reason for rejection:'), 'إيصال غير واضح / لم يصل التحويل') || '';
      if (!reason) return;
    }
    setBusyOrderId(orderId);
    try {
      const res = await fetch('/api/admin/commerce', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'order', id: orderId, action, reason }),
      });
      const json = await res.json();
      if (res.ok) {
        setNotice(
          action === 'approve'
            ? t('تم اعتماد الطلب وإصدار التذكرة والفاتورة وإرسالها للمشتري ✓', 'Order approved & ticket dispatched ✓')
            : t('تم رفض الطلب', 'Order rejected')
        );
        if (json.invoiceHtml) setInvoicePreviewHtml(json.invoiceHtml);
        loadCommerce();
      } else {
        setNotice(json.error || 'Action failed');
      }
    } finally {
      setBusyOrderId(null);
    }
  }

  async function removeCommerceItem(kind: 'tier' | 'promo', id: string) {
    await fetch(`/api/admin/commerce?kind=${kind}&id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    loadCommerce();
  }

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 rounded-2xl bg-slate-200 dark:bg-white/10" />
          ))}
        </div>
        <div className="h-72 rounded-2xl bg-slate-200 dark:bg-white/10" />
      </div>
    );
  }

  const filteredOrders = orders.filter((o) => orderFilter === 'all' || o.status === orderFilter);

  return (
    <div className="space-y-6">
      {notice && (
        <div className="px-4 py-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-800 dark:text-emerald-200 flex items-center justify-between">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} className="underline">
            {t('إخفاء', 'Dismiss')}
          </button>
        </div>
      )}

      {/* Revenue KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-4">
          <div className="text-xs font-bold text-slate-500">{t('صافي الإيرادات المعتمدة', 'Net Paid Revenue')}</div>
          <div className="text-2xl font-extrabold font-sans tabular text-emerald-600 dark:text-emerald-400 mt-1">
            {(metrics.grossPaidCents / 100).toLocaleString()} EGP
          </div>
        </div>
        <div className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-4">
          <div className="text-xs font-bold text-slate-500">{t('إيصالات بانتظار المراجعة', 'Pending Proofs')}</div>
          <div className={`text-2xl font-extrabold font-sans tabular mt-1 ${metrics.pendingCount > 0 ? 'text-amber-500' : 'text-slate-900 dark:text-white'}`}>
            {metrics.pendingCount}
          </div>
        </div>
        <div className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-4">
          <div className="text-xs font-bold text-slate-500">{t('الطلبات المدفوعة', 'Paid Orders')}</div>
          <div className="text-2xl font-extrabold font-sans tabular mt-1 text-slate-900 dark:text-white">
            {metrics.paidCount}
          </div>
        </div>
        <div className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-4">
          <div className="text-xs font-bold text-slate-500">{t('إجمالي خصومات Promo', 'Promo Discounts')}</div>
          <div className="text-2xl font-extrabold font-sans tabular mt-1 text-slate-900 dark:text-white">
            {(metrics.discountTotalCents / 100).toLocaleString()} EGP
          </div>
        </div>
      </div>

      {/* Payment Gateway Receiving Handles */}
      <section className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm space-y-3">
        <div className="flex items-center gap-2 font-extrabold text-sm">
          <Banknote className="w-4 h-4 text-emerald-500" />
          <span>{t('بيانات استقبال التحويلات المالية (InstaPay & Vodafone Cash)', 'Manual Transfer Receiving Details')}</span>
        </div>
        <form onSubmit={savePaymentSettings} className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <input
            value={instapay}
            onChange={(e) => setInstapay(e.target.value)}
            dir="ltr"
            placeholder="username@instapay"
            className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono"
          />
          <input
            value={vodafoneCash}
            onChange={(e) => setVodafoneCash(e.target.value)}
            dir="ltr"
            placeholder="010xxxxxxxx (Vodafone Cash)"
            className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono"
          />
          <input
            value={payInstructions}
            onChange={(e) => setPayInstructions(e.target.value)}
            placeholder={t('ملاحظات الدفع للعميل (اختياري)', 'Customer instructions')}
            className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
          />
          <button
            type="submit"
            disabled={savingPayConfig}
            className="h-10 px-4 rounded-xl bg-[#0B1120] dark:bg-[#BE123C] text-white font-bold"
          >
            {savingPayConfig ? t('جاري الحفظ...', 'Saving...') : t('حفظ بيانات التحويل', 'Save Payment Details')}
          </button>
        </form>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Ticket Tiers Management */}
        <section className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2 font-extrabold text-sm">
            <Ticket className="w-4 h-4 text-[#BE123C]" />
            <span>{t('فئات التذاكر والأسعار والورش المسموحة', 'Ticket Tiers & Session Access')}</span>
          </div>
          <form onSubmit={handleCreateTier} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <input
              value={tierName}
              onChange={(e) => setTierName(e.target.value)}
              required
              placeholder={t('اسم الفئة * (مثال: تذكرة VIP / Early Bird)', 'Tier Name *')}
              className="sm:col-span-2 h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
            />
            <input
              type="number"
              min={0}
              value={tierPriceEgp}
              onChange={(e) => setTierPriceEgp(e.target.value)}
              dir="ltr"
              placeholder="Price EGP (0 = Free)"
              className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-sans tabular"
            />
            <input
              type="number"
              min={1}
              value={tierQuota}
              onChange={(e) => setTierQuota(e.target.value)}
              dir="ltr"
              placeholder="Quota"
              className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-sans tabular"
            />
            <input
              value={tierDesc}
              onChange={(e) => setTierDesc(e.target.value)}
              placeholder={t('وصف المزايا', 'Tier perks & description')}
              className="sm:col-span-2 h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
            />
            {agendaSessions.length > 0 && (
              <div className="sm:col-span-2 p-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 space-y-1.5">
                <div className="font-bold text-[11px] text-slate-500">
                  {t('الورش/الجلسات المسموح بدخولها بهذه التذكرة (اختياري — اتركه فارغاً للدخول الكامل):', 'Allowed Workshop Sessions (empty = all access):')}
                </div>
                <div className="flex flex-wrap gap-2">
                  {agendaSessions.map((s) => {
                    const checked = tierSessions.includes(s.id);
                    return (
                      <label key={s.id} className="inline-flex items-center gap-1 cursor-pointer bg-white dark:bg-[#131C31] px-2 py-1 rounded border border-slate-200 dark:border-white/10">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setTierSessions((prev) =>
                              e.target.checked ? [...prev, s.id] : prev.filter((x) => x !== s.id)
                            )
                          }
                        />
                        <span>{s.title}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
            <button
              type="submit"
              className="sm:col-span-2 h-10 px-4 rounded-xl bg-[#0B1120] dark:bg-[#BE123C] text-white font-bold inline-flex items-center justify-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('إضافة فئة تذكرة', 'Add Ticket Tier')}</span>
            </button>
          </form>

          <div className="space-y-2 max-h-60 overflow-y-auto">
            {tiers.map((tr) => (
              <div key={tr.id} className="p-3 rounded-xl border border-slate-200 dark:border-white/10 flex items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-bold text-slate-900 dark:text-white">
                    {tr.name} —{' '}
                    <span className="text-[#BE123C] font-sans tabular">
                      {tr.price_cents === 0 ? t('مجاني', 'Free') : `${tr.price_cents / 100} ${tr.currency}`}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 font-sans tabular">
                    {t('المباع:', 'Sold:')} {tr.sold_count} / {tr.quota}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => removeCommerceItem('tier', tr.id)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Promo Codes Management */}
        <section className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2 font-extrabold text-sm">
            <Percent className="w-4 h-4 text-sky-500" />
            <span>{t('أكواد الخصم الترويجية (Promo Codes)', 'Promotional Discount Codes')}</span>
          </div>
          <form onSubmit={handleCreatePromo} className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <input
              value={promoCode}
              onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
              required
              dir="ltr"
              placeholder="VIP50"
              className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono uppercase"
            />
            <select
              value={promoType}
              onChange={(e) => setPromoType(e.target.value as 'percent' | 'fixed')}
              className="h-10 px-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
            >
              <option value="percent">{t('نسبة %', 'Percent %')}</option>
              <option value="fixed">{t('مبلغ ثابت EGP', 'Fixed EGP')}</option>
            </select>
            <input
              type="number"
              min={1}
              value={promoValue}
              onChange={(e) => setPromoValue(e.target.value)}
              dir="ltr"
              placeholder="25"
              className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-sans tabular"
            />
            <input
              type="number"
              min={1}
              value={promoMax}
              onChange={(e) => setPromoMax(e.target.value)}
              dir="ltr"
              placeholder="Max uses"
              className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-sans tabular"
            />
            <button
              type="submit"
              className="col-span-2 sm:col-span-4 h-10 px-4 rounded-xl bg-[#0B1120] dark:bg-[#BE123C] text-white font-bold inline-flex items-center justify-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('إضافة كود خصم', 'Create Promo Code')}</span>
            </button>
          </form>

          <div className="space-y-2 max-h-60 overflow-y-auto">
            {promoCodes.map((p) => (
              <div key={p.id} className="p-3 rounded-xl border border-slate-200 dark:border-white/10 flex items-center justify-between gap-2 text-xs">
                <div>
                  <span dir="ltr" className="inline-block font-mono font-extrabold text-slate-900 dark:text-white me-2">
                    {p.code}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-sky-100 dark:bg-sky-950 text-sky-700 dark:text-sky-300 font-sans tabular font-bold">
                    {p.discount_type === 'percent' ? `${p.discount_value}% OFF` : `${p.discount_value / 100} EGP OFF`}
                  </span>
                  <div className="text-[11px] text-slate-500 mt-0.5 font-sans tabular">
                    {t('الاستخدام:', 'Used:')} {p.used_count} / {p.max_uses}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => removeCommerceItem('promo', p.id)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Payment Proof Review & Orders Table */}
      <section className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-extrabold text-sm">
            <Receipt className="w-4 h-4 text-amber-500" />
            <span>{t('الطلبات ومراجعة إيصالات الدفع', 'Orders & Payment Receipt Verification')}</span>
          </div>
          <div className="flex flex-wrap gap-1.5 text-xs">
            {(
              [
                ['all', t('الكل', 'All')],
                ['pending_review', t('بانتظار المراجعة', 'Pending Review')],
                ['paid', t('مدفوع ✓', 'Paid')],
                ['rejected', t('مرفوض', 'Rejected')],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setOrderFilter(k)}
                className={`px-3 py-1.5 rounded-lg font-bold ${
                  orderFilter === k
                    ? 'bg-[#0B1120] dark:bg-[#BE123C] text-white'
                    : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        {filteredOrders.length === 0 ? (
          <div className="text-xs text-slate-400 text-center py-8 border border-dashed border-slate-200 dark:border-white/10 rounded-xl">
            {t('لا توجد طلبات ضمن هذا الفلتر بعد.', 'No orders matching this filter yet.')}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead className="border-b border-slate-200 dark:border-white/10 text-slate-500">
                <tr>
                  <th className="py-2 text-start">{t('المشتري', 'Buyer')}</th>
                  <th className="py-2 text-start">{t('الباقة / الخصم', 'Tier & Promo')}</th>
                  <th className="py-2 text-start">{t('المبلغ', 'Total')}</th>
                  <th className="py-2 text-start">{t('التحويل والإيصال', 'Method & Proof')}</th>
                  <th className="py-2 text-start">{t('الحالة', 'Status')}</th>
                  <th className="py-2 text-end">{t('إجراء', 'Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                {filteredOrders.map((o) => (
                  <tr key={o.id}>
                    <td className="py-2.5">
                      <div className="font-bold text-slate-900 dark:text-white">{o.buyer_name}</div>
                      <div dir="ltr" className="text-[11px] text-slate-500 font-sans">
                        {o.buyer_phone || o.buyer_email}
                      </div>
                    </td>
                    <td className="py-2.5">
                      <div className="font-semibold">{o.ticket_tiers?.name || 'General'}</div>
                      {o.promo_codes?.code && (
                        <span dir="ltr" className="inline-block font-mono text-[10px] px-1.5 py-0.5 rounded bg-sky-100 text-sky-700">
                          {o.promo_codes.code}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 font-sans tabular font-bold">
                      {o.total_cents === 0 ? t('مجاني', 'Free') : `${o.total_cents / 100} ${o.currency}`}
                    </td>
                    <td className="py-2.5">
                      <div className="font-bold uppercase text-[11px]">{o.payment_method}</div>
                      {o.payment_reference && (
                        <div dir="ltr" className="text-[11px] text-slate-500 font-mono">
                          Ref: {o.payment_reference}
                        </div>
                      )}
                      {o.payment_proof_url && (
                        <a
                          href={o.payment_proof_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sky-600 font-bold inline-flex items-center gap-1 hover:underline"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>{t('عرض الإيصال', 'View Proof')}</span>
                        </a>
                      )}
                    </td>
                    <td className="py-2.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                          o.status === 'paid'
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : o.status === 'rejected'
                              ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                        }`}
                      >
                        {o.status === 'paid'
                          ? t('مدفوع ✓', 'Paid')
                          : o.status === 'rejected'
                            ? t('مرفوض', 'Rejected')
                            : t('مراجعة مطلوبة', 'Pending')}
                      </span>
                    </td>
                    <td className="py-2.5 text-end">
                      {o.status === 'pending_review' && (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyOrderId === o.id}
                            onClick={() => handleOrderAction(o.id, 'approve')}
                            className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{t('اعتماد وإصدار التذكرة', 'Approve & Issue')}</span>
                          </button>
                          <button
                            type="button"
                            disabled={busyOrderId === o.id}
                            onClick={() => handleOrderAction(o.id, 'reject')}
                            className="h-8 px-2.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold inline-flex items-center gap-1"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>{t('رفض', 'Reject')}</span>
                          </button>
                        </div>
                      )}
                      {o.status === 'paid' && (
                        <button
                          type="button"
                          onClick={() => handleOrderAction(o.id, 'approve')}
                          className="h-7 px-2.5 rounded-lg border border-slate-200 dark:border-white/15 text-[11px] font-bold inline-flex items-center gap-1"
                        >
                          <FileText className="w-3 h-3" />
                          <span>{t('الفاتورة', 'Invoice')}</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Invoice HTML Modal */}
      {invoicePreviewHtml && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0B1120] rounded-2xl max-w-2xl w-full p-5 space-y-3 border border-slate-200 dark:border-white/10 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-sm">{t('فاتورة الطلب الإلكترونية', 'Official Order Invoice')}</h3>
              <button
                type="button"
                onClick={() => setInvoicePreviewHtml('')}
                className="px-3 py-1 rounded-lg bg-slate-100 dark:bg-white/10 text-xs font-bold"
              >
                {t('إغلاق', 'Close')}
              </button>
            </div>
            <iframe
              title="Order Invoice"
              srcDoc={invoicePreviewHtml}
              className="w-full h-96 rounded-xl border border-slate-200 bg-white"
            />
          </div>
        </div>
      )}
    </div>
  );
}
