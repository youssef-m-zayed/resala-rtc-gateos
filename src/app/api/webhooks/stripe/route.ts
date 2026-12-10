import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { finalizePaidOrderAndProvisionAttendee } from '@/lib/commerce';

function verifyStripeSignature(rawBody: string, sigHeader: string, secret: string): boolean {
  const parts = sigHeader.split(',').reduce<Record<string, string>>((acc, item) => {
    const [k, v] = item.split('=');
    if (k && v) acc[k.trim()] = v.trim();
    return acc;
  }, {});
  const t = parts.t;
  const v1 = parts.v1;
  if (!t || !v1) return false;
  const expected = crypto.createHmac('sha256', secret).update(`${t}.${rawBody}`).digest('hex');
  const a = Buffer.from(v1);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const sig = req.headers.get('stripe-signature') || '';
    const secret = process.env.STRIPE_WEBHOOK_SECRET || '';

    if (!secret) {
      return NextResponse.json({ error: 'STRIPE_WEBHOOK_SECRET_NOT_CONFIGURED' }, { status: 503 });
    }
    if (!verifyStripeSignature(rawBody, sig, secret)) {
      return NextResponse.json({ error: 'INVALID_STRIPE_SIGNATURE' }, { status: 401 });
    }

    const event = JSON.parse(rawBody);
    const type = String(event?.type || '');
    if (type !== 'checkout.session.completed' && type !== 'payment_intent.succeeded') {
      return NextResponse.json({ ok: true, ignored: type });
    }

    const obj = event?.data?.object || {};
    const orderId = String(obj?.metadata?.orderId || obj?.client_reference_id || '').trim();
    if (!orderId) {
      return NextResponse.json({ ok: true, skipped: 'NO_ORDER_ID_METADATA' });
    }

    const sb = getAdminSupabase();
    const res = await finalizePaidOrderAndProvisionAttendee({
      sb,
      orderId,
      reviewedBy: 'stripe_webhook',
      origin: req.nextUrl.origin,
    });

    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: res.status });
    }
    return NextResponse.json({ ok: true, orderId, status: 'paid' });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Stripe webhook error' },
      { status: 500 }
    );
  }
}
