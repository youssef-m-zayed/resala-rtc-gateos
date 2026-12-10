import crypto from 'crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { signTicket } from '@/lib/crypto';
import { normalizeEmail, normalizePhone } from '@/lib/phone';
import { dispatchEmailForTarget } from '@/lib/dispatch-service';
import { dispatchBranchWebhook } from '@/lib/webhooks';
import { logAudit } from '@/lib/realtime';
import { escapeHtml } from '@/lib/email-templates';
import { emitDomainEvent } from '@/lib/event-bus';

export interface PricingResult {
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
}

export function calculateOrderPricing(
  subtotalCents: number,
  promo?: { discount_type?: string; discount_value?: number } | null
): PricingResult {
  const cleanSubtotal = Math.max(0, Math.round(subtotalCents || 0));
  if (!promo || !promo.discount_value || promo.discount_value <= 0) {
    return { subtotalCents: cleanSubtotal, discountCents: 0, totalCents: cleanSubtotal };
  }
  let discountCents = 0;
  if (promo.discount_type === 'percent') {
    const pct = Math.min(100, Math.max(0, Number(promo.discount_value)));
    discountCents = Math.round((cleanSubtotal * pct) / 100);
  } else {
    discountCents = Math.min(cleanSubtotal, Math.max(0, Math.round(Number(promo.discount_value))));
  }
  return {
    subtotalCents: cleanSubtotal,
    discountCents,
    totalCents: Math.max(0, cleanSubtotal - discountCents),
  };
}

export function formatMoney(cents: number, currency = 'EGP'): string {
  const major = (Number(cents || 0) / 100).toLocaleString('en-US', {
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${major} ${currency}`;
}

export function buildInvoiceHtml(params: {
  orderId: string;
  orgName: string;
  eventName: string;
  eventDate: string;
  tierName: string;
  buyerName: string;
  buyerEmail?: string | null;
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
  currency: string;
  paymentMethod: string;
  paidAt: string;
  accentColor?: string;
}): string {
  const accent = /^#[0-9A-Fa-f]{6}$/.test(params.accentColor || '') ? params.accentColor! : '#BE123C';
  return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>Invoice ${escapeHtml(params.orderId.slice(0, 8).toUpperCase())}</title></head>
<body style="font-family:'Cairo','Segoe UI',sans-serif;background:#f8fafc;color:#0f172a;padding:24px;">
  <div style="max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
    <div style="background:#0B1120;color:#ffffff;padding:22px 26px;border-bottom:4px solid ${accent};display:flex;justify-content:space-between;align-items:center;">
      <div>
        <div style="font-size:12px;color:#cbd5e1;">${escapeHtml(params.orgName)}</div>
        <h1 style="margin:4px 0 0;font-size:18px;">فاتورة إلكترونية / Official Receipt</h1>
      </div>
      <div style="font-family:monospace;font-size:12px;color:#fbbf24;">#${escapeHtml(params.orderId.slice(0, 8).toUpperCase())}</div>
    </div>
    <div style="padding:24px;font-size:13px;line-height:1.7;">
      <p><b>الفعالية:</b> ${escapeHtml(params.eventName)} (${escapeHtml(params.eventDate)})</p>
      <p><b>العميل:</b> ${escapeHtml(params.buyerName)} ${params.buyerEmail ? `— ${escapeHtml(params.buyerEmail)}` : ''}</p>
      <p><b>فئة التذكرة:</b> ${escapeHtml(params.tierName)}</p>
      <p><b>وسيلة الدفع:</b> ${escapeHtml(params.paymentMethod)} • <b>التاريخ:</b> ${escapeHtml(new Date(params.paidAt).toLocaleString('ar-EG'))}</p>
      <table style="width:100%;border-collapse:collapse;margin-top:16px;border-top:1px solid #e2e8f0;">
        <tr><td style="padding:8px 0;">السعر الأساسي</td><td style="text-align:end;font-weight:700;">${escapeHtml(formatMoney(params.subtotalCents, params.currency))}</td></tr>
        <tr><td style="padding:8px 0;">الخصم</td><td style="text-align:end;color:#059669;font-weight:700;">-${escapeHtml(formatMoney(params.discountCents, params.currency))}</td></tr>
        <tr style="border-top:2px solid #0f172a;"><td style="padding:10px 0;font-weight:800;">الإجمالي المدفوع</td><td style="text-align:end;font-size:16px;font-weight:800;">${escapeHtml(formatMoney(params.totalCents, params.currency))}</td></tr>
      </table>
    </div>
  </div>
</body></html>`;
}

export async function finalizePaidOrderAndProvisionAttendee(params: {
  sb: SupabaseClient;
  orderId: string;
  reviewedBy: string;
  origin: string;
}) {
  const { sb, orderId, reviewedBy, origin } = params;
  const { data: order, error: ordErr } = await sb
    .from('orders')
    .select('*')
    .eq('id', orderId)
    .maybeSingle();

  if (ordErr || !order) {
    return { ok: false as const, error: 'ORDER_NOT_FOUND', status: 404 };
  }

  const [{ data: ev }, { data: org }, tierRes, promoRes] = await Promise.all([
    sb.from('events').select('*').eq('id', order.event_id).single(),
    sb.from('organizations').select('*').eq('id', order.organization_id).single(),
    order.tier_id
      ? sb.from('ticket_tiers').select('*').eq('id', order.tier_id).maybeSingle()
      : Promise.resolve({ data: null }),
    order.promo_code_id
      ? sb.from('promo_codes').select('*').eq('id', order.promo_code_id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  if (!ev) return { ok: false as const, error: 'EVENT_NOT_FOUND', status: 404 };

  const tier = tierRes.data;
  const promo = promoRes.data;
  const wasAlreadyPaid = order.status === 'paid';

  let attendee: {
    id: string;
    ticket_code: string;
    full_name: string;
    category: string;
    primary_email?: string | null;
    emails?: unknown;
    pass_token?: string | null;
  } | null = null;

  if (order.attendee_id) {
    const { data: exAtt } = await sb
      .from('attendees')
      .select('id, ticket_code, full_name, category, primary_email, emails, pass_token')
      .eq('id', order.attendee_id)
      .maybeSingle();
    attendee = exAtt;
  }

  const cleanEmail = order.buyer_email ? normalizeEmail(String(order.buyer_email)) : '';
  const cleanPhone = order.buyer_phone ? normalizePhone(String(order.buyer_phone)) : '';

  if (!attendee) {
    if (cleanPhone && cleanPhone.length >= 7) {
      const { data } = await sb
        .from('attendees')
        .select('id, ticket_code, full_name, category, primary_email, emails, pass_token')
        .eq('event_id', ev.id)
        .eq('primary_phone', cleanPhone)
        .limit(1);
      attendee = data?.[0] || null;
    }
    if (!attendee && cleanEmail && cleanEmail.includes('@')) {
      const { data } = await sb
        .from('attendees')
        .select('id, ticket_code, full_name, category, primary_email, emails, pass_token')
        .eq('event_id', ev.id)
        .eq('primary_email', cleanEmail)
        .limit(1);
      attendee = data?.[0] || null;
    }
  }

  const passToken = attendee?.pass_token || crypto.randomBytes(16).toString('hex');
  const categoryLabel = tier?.name || order.buyer_category || 'مشارك';

  if (!attendee) {
    const ticketCode = `GT-${crypto.randomInt(100, 999)}${Date.now().toString().slice(-4)}`;
    const tags = ['paid_order'];
    if (order.ref_source) tags.push(String(order.ref_source));
    if (tier?.name) tags.push(`tier:${tier.name}`);

    const { data: created, error: insErr } = await sb
      .from('attendees')
      .insert({
        organization_id: ev.organization_id,
        event_id: ev.id,
        ticket_code: ticketCode,
        full_name: order.buyer_name,
        primary_email: cleanEmail || null,
        primary_phone: cleanPhone || null,
        emails: cleanEmail ? [cleanEmail] : [],
        phones: cleanPhone ? [cleanPhone] : [],
        category: categoryLabel,
        major: order.buyer_major || null,
        source: order.ref_source || `checkout:${order.payment_method}`,
        tags,
        tier_id: order.tier_id || null,
        pass_token: passToken,
        networking_opt_in: Boolean(order.networking_opt_in),
        networking_headline: order.networking_headline || null,
        networking_company: order.networking_company || null,
        networking_linkedin: order.networking_linkedin || null,
      })
      .select('id, ticket_code, full_name, category, primary_email, emails, pass_token')
      .single();

    if (insErr || !created) {
      return { ok: false as const, error: insErr?.message || 'ATTENDEE_PROVISION_FAILED', status: 500 };
    }
    attendee = created;
  } else if (order.tier_id) {
    await sb
      .from('attendees')
      .update({
        tier_id: order.tier_id,
        category: categoryLabel,
        networking_opt_in: Boolean(order.networking_opt_in),
        networking_headline: order.networking_headline || undefined,
      })
      .eq('id', attendee.id);
  }

  const nowIso = new Date().toISOString();
  const { data: updatedOrder } = await sb
    .from('orders')
    .update({
      status: 'paid',
      attendee_id: attendee.id,
      reviewed_by: reviewedBy,
      reviewed_at: nowIso,
    })
    .eq('id', order.id)
    .select()
    .single();

  if (!wasAlreadyPaid) {
    if (tier) {
      await sb
        .from('ticket_tiers')
        .update({ sold_count: Number(tier.sold_count || 0) + 1 })
        .eq('id', tier.id);
    }
    if (promo) {
      await sb
        .from('promo_codes')
        .update({ used_count: Number(promo.used_count || 0) + 1 })
        .eq('id', promo.id);
    }

    await logAudit({
      organizationId: ev.organization_id,
      eventId: ev.id,
      actorRole: reviewedBy,
      action: 'order.paid',
      detail: `Order ${order.id.slice(0, 8)} paid (${formatMoney(order.total_cents, order.currency)}) for ${attendee.full_name}`,
      metadata: { orderId: order.id, totalCents: order.total_cents, paymentMethod: order.payment_method },
    });

    await dispatchBranchWebhook(
      'order.paid',
      {
        orderId: order.id,
        eventId: ev.id,
        attendeeId: attendee.id,
        ticketCode: attendee.ticket_code,
        buyerName: attendee.full_name,
        totalCents: order.total_cents,
        currency: order.currency,
        paymentMethod: order.payment_method,
      },
      ev.organization_id
    );

    await emitDomainEvent({
      organizationId: ev.organization_id,
      eventId: ev.id,
      eventType: 'order.paid',
      payload: {
        orderId: order.id,
        attendeeId: attendee.id,
        ticketCode: attendee.ticket_code,
        fullName: attendee.full_name,
        buyerName: attendee.full_name,
        category: categoryLabel,
        totalCents: order.total_cents,
        currency: order.currency,
        paymentMethod: order.payment_method,
      },
    });

    if (attendee.primary_email && attendee.primary_email.includes('@')) {
      const passUrl = `${origin}/pass/${attendee.pass_token || passToken}`;
      const amountLine =
        order.total_cents > 0
          ? `تم تأكيد دفعتك (${formatMoney(order.total_cents, order.currency)}) لفئة ${categoryLabel}.`
          : `تم تأكيد تذكرتك المجانية في فئة ${categoryLabel}.`;
      await dispatchEmailForTarget({
        orgName: org?.name,
        event: ev,
        attendee,
        recipientEmail: attendee.primary_email,
        type: 'ticket',
        subjectTemplate: `تذكرتك وفاتورة الدخول: {{event}} — {{code}}`,
        bodyTemplate: `أهلاً {{name}}، ${amountLine} يمكنك استعراض بطاقة المحفظة والجدول الشخصي من هنا: ${passUrl}`,
        origin,
      }).catch(() => {});
    }
  }

  const invoiceHtml = buildInvoiceHtml({
    orderId: order.id,
    orgName: org?.name || 'GateOS',
    eventName: ev.name,
    eventDate: ev.event_date,
    tierName: categoryLabel,
    buyerName: order.buyer_name,
    buyerEmail: order.buyer_email,
    subtotalCents: order.subtotal_cents,
    discountCents: order.discount_cents,
    totalCents: order.total_cents,
    currency: order.currency,
    paymentMethod: order.payment_method,
    paidAt: updatedOrder?.reviewed_at || nowIso,
    accentColor: org?.accent_color || ev.accent_color,
  });

  return {
    ok: true as const,
    order: updatedOrder || order,
    attendee,
    qrToken: signTicket(ev.hmac_secret, ev.id, attendee.ticket_code),
    passUrl: `/pass/${attendee.pass_token || passToken}`,
    invoiceHtml,
  };
}
