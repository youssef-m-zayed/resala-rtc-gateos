import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { logAudit } from '@/lib/realtime';
import {
  GATE_COOKIE,
  checkRateLimit,
  getClientIp,
  getGateOrAdminFromRequest,
  signSessionToken,
} from '@/lib/session';

function safeEquals(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return crypto.timingSafeEqual(ab, bb);
}

export async function GET(req: NextRequest) {
  const session = await getGateOrAdminFromRequest(req);
  if (!session) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
  const sb = getAdminSupabase();
  let evQuery = sb
    .from('events')
    .select('id, organization_id, name, event_date, event_time, venue, capacity, accent_color, logo_url, categories')
    .limit(1);
  if (session.type === 'gate' && session.eventId) {
    evQuery = evQuery.eq('id', session.eventId);
  }
  const { data: events } = await evQuery;
  const ev = events?.[0] || null;
  return NextResponse.json({
    authenticated: true,
    role: session.role,
    gateName: session.type === 'gate' ? session.gateName : 'Admin Gate',
    event: ev,
  });
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`gate_pin:${ip}`, 15, 60_000);
    if (!rl.ok) {
      return NextResponse.json(
        { error: 'TOO_MANY_ATTEMPTS', retryAfter: rl.retryAfterSec },
        { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
      );
    }

    const body = await req.json();
    const pin = String(body.pin || '').trim();
    const eventId = String(body.eventId || '').trim();
    const gateName = String(body.gateName || 'البوابة الرئيسية').trim();

    if (!pin) {
      return NextResponse.json({ error: 'PIN_REQUIRED' }, { status: 400 });
    }

    const sb = getAdminSupabase();
    let evQuery = sb
      .from('events')
      .select('id, organization_id, name, event_date, event_time, venue, capacity, accent_color, logo_url, categories, kiosk_pin')
      .limit(1);
    if (eventId) evQuery = evQuery.eq('id', eventId);

    const { data: events, error } = await evQuery;
    const ev = events?.[0];
    if (error || !ev) {
      return NextResponse.json({ error: 'EVENT_NOT_FOUND' }, { status: 404 });
    }

    if (!safeEquals(pin, String(ev.kiosk_pin || '1234'))) {
      return NextResponse.json({ error: 'INVALID_GATE_PIN' }, { status: 401 });
    }

    const token = await signSessionToken({
      type: 'gate',
      role: 'gate_staff',
      eventId: ev.id,
      organizationId: ev.organization_id,
      gateName,
      exp: Date.now() + 1000 * 60 * 60 * 18, // 18 hours for full event day
    });

    await logAudit({
      organizationId: ev.organization_id,
      eventId: ev.id,
      actorRole: 'gate_staff',
      action: 'gate.unlocked',
      detail: `Gate session unlocked (${gateName})`,
      metadata: { ip, gateName },
    });

    const { kiosk_pin: _pin, ...safeEvent } = ev;
    void _pin;

    const res = NextResponse.json({
      ok: true,
      role: 'gate_staff',
      gateName,
      event: safeEvent,
    });
    res.cookies.set(GATE_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 18,
    });
    return res;
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'GATE_AUTH_ERROR' },
      { status: 500 }
    );
  }
}
