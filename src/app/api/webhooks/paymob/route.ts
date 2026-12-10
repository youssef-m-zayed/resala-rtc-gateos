import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { finalizePaidOrderAndProvisionAttendee } from '@/lib/commerce';

export async function POST(req: NextRequest) {
  try {
    const hmacSecret = process.env.PAYMOB_HMAC_SECRET || '';
    if (!hmacSecret) {
      return NextResponse.json({ error: 'PAYMOB_HMAC_SECRET_NOT_CONFIGURED' }, { status: 503 });
    }

    const body = await req.json();
    const obj = body?.obj || body;
    const providedHmac = String(req.nextUrl.searchParams.get('hmac') || body?.hmac || '').trim().toLowerCase();

    // Paymob standard concatenated HMAC fields
    const fields = [
      obj?.amount_cents,
      obj?.created_at,
      obj?.currency,
      obj?.error_occured,
      obj?.has_parent_transaction,
      obj?.id,
      obj?.integration_id,
      obj?.is_3d_secure,
      obj?.is_auth,
      obj?.is_capture,
      obj?.is_refunded,
      obj?.is_standalone_payment,
      obj?.is_voided,
      obj?.order?.id,
      obj?.owner,
      obj?.pending,
      obj?.source_data?.pan,
      obj?.source_data?.sub_type,
      obj?.source_data?.type,
      obj?.success,
    ]
      .map((v) => (v === undefined || v === null ? '' : String(v)))
      .join('');

    const expectedHmac = crypto.createHmac('sha512', hmacSecret).update(fields).digest('hex').toLowerCase();
    const a = Buffer.from(providedHmac);
    const b = Buffer.from(expectedHmac);
    if (!providedHmac || a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return NextResponse.json({ error: 'INVALID_PAYMOB_HMAC' }, { status: 401 });
    }

    if (!obj?.success || obj?.is_voided || obj?.is_refunded) {
      return NextResponse.json({ ok: true, ignored: 'PAYMENT_NOT_CAPTURED' });
    }

    const orderId = String(obj?.order?.merchant_order_id || obj?.merchant_order_id || '').trim();
    if (!orderId) {
      return NextResponse.json({ ok: true, skipped: 'NO_MERCHANT_ORDER_ID' });
    }

    const sb = getAdminSupabase();
    const res = await finalizePaidOrderAndProvisionAttendee({
      sb,
      orderId,
      reviewedBy: 'paymob_webhook',
      origin: req.nextUrl.origin,
    });
    if (!res.ok) return NextResponse.json({ error: res.error }, { status: res.status });
    return NextResponse.json({ ok: true, orderId, status: 'paid' });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Paymob webhook error' },
      { status: 500 }
    );
  }
}
