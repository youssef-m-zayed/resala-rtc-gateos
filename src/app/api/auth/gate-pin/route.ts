import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { logAudit } from '@/lib/realtime';
import { resolveOrgEvent, resolvePublicEvent } from '@/lib/admin-helpers';
import {
  GATE_COOKIE,
  GATE_LOCKED_COOKIE,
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
  if (req.cookies.get(GATE_LOCKED_COOKIE)?.value === '1') {
    return NextResponse.json({ authenticated: false, locked: true }, { status: 401 });
  }
  const session = await getGateOrAdminFromRequest(req);
  if (!session) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
  const sb = getAdminSupabase();
  const eventRef =
    req.nextUrl.searchParams.get('event') ||
    req.nextUrl.searchParams.get('eventId') ||
    (session.type === 'gate' ? session.eventId : null);

  const ev =
    session.type === 'admin' && !req.nextUrl.searchParams.get('event') && !req.nextUrl.searchParams.get('eventId')
      ? await resolveOrgEvent(sb, session.organizationId, null)
      : await resolvePublicEvent(sb, eventRef);
  const safeEvent = ev
    ? {
        id: ev.id,
        organization_id: ev.organization_id,
        name: ev.name,
        event_date: ev.event_date,
        event_time: ev.event_time,
        venue: ev.venue,
        capacity: ev.capacity,
        accent_color: ev.accent_color,
        logo_url: ev.logo_url,
        categories: ev.categories,
      }
    : null;

  return NextResponse.json({
    authenticated: true,
    role: session.role,
    gateName: session.type === 'gate' ? session.gateName : 'Admin Gate',
    event: safeEvent,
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
    const eventRef = String(body.eventId || body.eventSlug || '').trim();
    const gateName = String(body.gateName || 'البوابة الرئيسية').trim();

    if (!pin) {
      return NextResponse.json({ error: 'PIN_REQUIRED' }, { status: 400 });
    }

    const sb = getAdminSupabase();
    const ev = await resolvePublicEvent(sb, eventRef || null);
    if (!ev) {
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
      exp: Date.now() + 1000 * 60 * 60 * 18,
    });

    await logAudit({
      organizationId: ev.organization_id,
      eventId: ev.id,
      actorRole: 'gate_staff',
      action: 'gate.unlocked',
      detail: `Gate session unlocked (${gateName})`,
      metadata: { ip, gateName },
    });

    const { hmac_secret: _h, kiosk_pin: _p, ...safeEvent } = ev;
    void _h;
    void _p;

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
    res.cookies.set(GATE_LOCKED_COOKIE, '', { path: '/', maxAge: 0 });
    return res;
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'GATE_AUTH_ERROR' },
      { status: 500 }
    );
  }
}
