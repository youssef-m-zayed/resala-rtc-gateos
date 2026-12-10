import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { resolvePublicEvent } from '@/lib/admin-helpers';
import { normalizeEmail, normalizePhone } from '@/lib/phone';
import { checkRateLimit, getClientIp } from '@/lib/session';
import { calculateOrderPricing, finalizePaidOrderAndProvisionAttendee } from '@/lib/commerce';
import { logAudit } from '@/lib/realtime';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const eventRef = req.nextUrl.searchParams.get('event') || req.nextUrl.searchParams.get('eventId');
    const orgSlug = req.nextUrl.searchParams.get('org');
    const tierId = req.nextUrl.searchParams.get('tierId');
    const promoCodeRaw = (req.nextUrl.searchParams.get('promoCode') || '').trim().toUpperCase();

    const sb = getAdminSupabase();
    const ev = await resolvePublicEvent(sb, eventRef, orgSlug);
    if (!ev) return NextResponse.json({ error: 'EVENT_NOT_FOUND' }, { status: 404 });

    let subtotalCents = 0;
    let currency = 'EGP';
    if (tierId) {
      const { data: tier } = await sb
        .from('ticket_tiers')
        .select('id, price_cents, currency, active')
        .eq('id', tierId)
        .eq('event_id', ev.id)
        .maybeSingle();
      if (!tier || !tier.active) {
        return NextResponse.json({ error: 'INVALID_TIER' }, { status: 400 });
      }
      subtotalCents = Number(tier.price_cents || 0);
      currency = tier.currency || 'EGP';
    }

    let promo: { id: string; code: string; discount_type: string; discount_value: number } | null = null;
    let promoError = '';
    if (promoCodeRaw) {
      const { data: pRow } = await sb
        .from('promo_codes')
        .select('*')
        .eq('event_id', ev.id)
        .ilike('code', promoCodeRaw)
        .maybeSingle();

      if (!pRow || !pRow.active) {
        promoError = 'كود الخصم غير صالح';
      } else if (pRow.used_count >= pRow.max_uses) {
        promoError = 'تم استهلاك الحد الأقصى لكود الخصم';
      } else if (pRow.expires_at && new Date(pRow.expires_at).getTime() < Date.now()) {
        promoError = 'انتهت صلاحية كود الخصم';
      } else {
        promo = pRow;
      }
    }

    const pricing = calculateOrderPricing(subtotalCents, promo);
    return NextResponse.json({
      ...pricing,
      currency,
      promoValid: Boolean(promo),
      promo: promo
        ? { id: promo.id, code: promo.code, discount_type: promo.discount_type, discount_value: promo.discount_value }
        : null,
      promoError: promoError || null,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Quote calculation error' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`public_checkout:${ip}`, 12, 60_000);
    if (!rl.ok) {
      return NextResponse.json(
        { error: 'تم تجاوز الحد المسموح للطلبات، حاول بعد دقيقة' },
        { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
      );
    }

    const body = await req.json();
    const fullName = String(body.fullName || '').trim();
    const cleanEmail = body.email ? normalizeEmail(String(body.email)) : '';
    const cleanPhone = body.phone ? normalizePhone(String(body.phone)) : '';
    const buyerCategory = String(body.category || '').trim() || 'مشارك';
    const buyerMajor = body.major ? String(body.major).trim() : null;
    const tierId = body.tierId ? String(body.tierId).trim() : null;
    const promoCodeRaw = String(body.promoCode || '').trim().toUpperCase();
    const paymentMethod = String(body.paymentMethod || 'free').trim();
    const paymentReference = body.paymentReference ? String(body.paymentReference).trim() : null;
    const paymentProofUrl = body.paymentProofUrl ? String(body.paymentProofUrl).trim() : null;
    const networkingOptIn = Boolean(body.networkingOptIn);
    const networkingHeadline = body.networkingHeadline ? String(body.networkingHeadline).trim() : null;
    const networkingCompany = body.networkingCompany ? String(body.networkingCompany).trim() : null;
    const networkingLinkedin = body.networkingLinkedin ? String(body.networkingLinkedin).trim() : null;

    const rawRef = String(body.ref || body.utmSource || '').trim();
    const refSource = rawRef
      ? `ref:${rawRef.replace(/[^a-zA-Z0-9_\u0621-\u064A-]/g, '').slice(0, 40)}`
      : 'checkout';

    if (fullName.length < 3) {
      return NextResponse.json({ error: 'يرجى كتابة الاسم الثلاثي على الأقل' }, { status: 400 });
    }
    if (!cleanPhone && !cleanEmail) {
      return NextResponse.json({ error: 'يرجى إدخال رقم الموبايل أو البريد الإلكتروني' }, { status: 400 });
    }

    const sb = getAdminSupabase();
    const ev = await resolvePublicEvent(
      sb,
      body.eventId || body.eventSlug || null,
      body.orgSlug || null
    );
    if (!ev) return NextResponse.json({ error: 'الفعالية غير موجودة' }, { status: 404 });
    if (ev.allow_public_registration === false) {
      return NextResponse.json({ error: 'التسجيل مغلق حالياً لهذه الفعالية' }, { status: 403 });
    }

    let tier = null;
    if (tierId) {
      const { data: tierRow } = await sb
        .from('ticket_tiers')
        .select('*')
        .eq('id', tierId)
        .eq('event_id', ev.id)
        .eq('active', true)
        .maybeSingle();

      if (!tierRow) {
        return NextResponse.json({ error: 'فئة التذكرة المحددة غير متاحة' }, { status: 400 });
      }
      if (Number(tierRow.sold_count || 0) >= Number(tierRow.quota || 0)) {
        return NextResponse.json({ error: 'اكتملت حصة هذه الفئة من التذاكر' }, { status: 409 });
      }
      tier = tierRow;
    }

    let promo = null;
    if (promoCodeRaw) {
      const { data: pRow } = await sb
        .from('promo_codes')
        .select('*')
        .eq('event_id', ev.id)
        .ilike('code', promoCodeRaw)
        .eq('active', true)
        .maybeSingle();

      if (!pRow || pRow.used_count >= pRow.max_uses) {
        return NextResponse.json({ error: 'كود الخصم غير صالح أو منتهي الاستخدام' }, { status: 400 });
      }
      if (pRow.expires_at && new Date(pRow.expires_at).getTime() < Date.now()) {
        return NextResponse.json({ error: 'انتهت صلاحية كود الخصم' }, { status: 400 });
      }
      promo = pRow;
    }

    const subtotalCents = tier ? Number(tier.price_cents || 0) : 0;
    const currency = tier?.currency || 'EGP';
    const pricing = calculateOrderPricing(subtotalCents, promo);

    const validMethods = ['free', 'instapay', 'vodafone_cash', 'paymob', 'stripe'];
    const resolvedMethod =
      pricing.totalCents === 0
        ? 'free'
        : validMethods.includes(paymentMethod) && paymentMethod !== 'free'
          ? paymentMethod
          : 'instapay';

    if (
      pricing.totalCents > 0 &&
      (resolvedMethod === 'instapay' || resolvedMethod === 'vodafone_cash') &&
      !paymentReference &&
      !paymentProofUrl
    ) {
      return NextResponse.json(
        { error: 'يرجى إرفاق صورة إيصال التحويل أو إدخال رقم مرجع العملية' },
        { status: 400 }
      );
    }

    const { data: order, error: ordErr } = await sb
      .from('orders')
      .insert({
        organization_id: ev.organization_id,
        event_id: ev.id,
        tier_id: tier?.id || null,
        promo_code_id: promo?.id || null,
        buyer_name: fullName,
        buyer_email: cleanEmail || null,
        buyer_phone: cleanPhone || null,
        buyer_category: tier?.name || buyerCategory,
        buyer_major: buyerMajor,
        networking_opt_in: networkingOptIn,
        networking_headline: networkingHeadline,
        networking_company: networkingCompany,
        networking_linkedin: networkingLinkedin,
        ref_source: refSource,
        subtotal_cents: pricing.subtotalCents,
        discount_cents: pricing.discountCents,
        total_cents: pricing.totalCents,
        currency,
        payment_method: resolvedMethod,
        payment_reference: paymentReference,
        payment_proof_url: paymentProofUrl,
        status: pricing.totalCents === 0 ? 'paid' : 'pending_review',
      })
      .select()
      .single();

    if (ordErr || !order) {
      return NextResponse.json({ error: ordErr?.message || 'ORDER_CREATE_FAILED' }, { status: 500 });
    }

    if (pricing.totalCents === 0) {
      const origin = req.nextUrl.origin;
      const provisioned = await finalizePaidOrderAndProvisionAttendee({
        sb,
        orderId: order.id,
        reviewedBy: promo ? 'promo_auto' : 'free_checkout',
        origin,
      });

      if (!provisioned.ok) {
        return NextResponse.json({ error: provisioned.error }, { status: provisioned.status });
      }

      return NextResponse.json(
        {
          ok: true,
          status: 'paid',
          order: provisioned.order,
          attendee: {
            id: provisioned.attendee.id,
            name: provisioned.attendee.full_name,
            code: provisioned.attendee.ticket_code,
            category: provisioned.attendee.category,
          },
          event: {
            id: ev.id,
            slug: ev.slug,
            name: ev.name,
            date: ev.event_date,
            time: ev.event_time,
            venue: ev.venue,
            accent: ev.accent_color,
            logoUrl: ev.logo_url,
          },
          qrToken: provisioned.qrToken,
          passUrl: provisioned.passUrl,
        },
        { status: 201 }
      );
    }

    await logAudit({
      organizationId: ev.organization_id,
      eventId: ev.id,
      actorRole: 'public_buyer',
      action: 'order.pending_review',
      detail: `Submitted ${resolvedMethod} payment proof (${pricing.totalCents / 100} ${currency}) by ${fullName}`,
      metadata: { orderId: order.id, reference: paymentReference },
    });

    return NextResponse.json(
      {
        ok: true,
        status: 'pending_review',
        order: {
          id: order.id,
          total_cents: order.total_cents,
          discount_cents: order.discount_cents,
          currency: order.currency,
          payment_method: order.payment_method,
          payment_reference: order.payment_reference,
          status: order.status,
        },
        message: 'تم استلام طلبك وإيصال الدفع بنجاح! سيتم مراجعته وإرسال تذكرتك والفاتورة قريباً.',
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Checkout failed' },
      { status: 500 }
    );
  }
}
