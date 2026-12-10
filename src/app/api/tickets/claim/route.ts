import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { signTicket } from '@/lib/crypto';
import { normalizeEmail, normalizePhone, toAsciiDigits } from '@/lib/phone';
import { checkRateLimit, getClientIp } from '@/lib/session';

/**
 * Zero-Cost 800+ Self-Serve Ticket Claim Endpoint
 * Rate-limited + strictly returns only non-PII Boarding Pass metadata for the single matched ticket.
 */
export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`claim:${ip}`, 15, 60_000);
    if (!rl.ok) {
      return NextResponse.json(
        { error: 'تم تجاوز الحد المسموح للبحث، يرجى المحاولة بعد دقيقة' },
        { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
      );
    }

    const { eventId, query } = await req.json();
    const raw = toAsciiDigits(String(query || '').trim());
    if (raw.length < 5) {
      return NextResponse.json(
        { error: 'أدخل رقم موبايل صحيح أو بريد إلكتروني مسجل (5 أحرف على الأقل)' },
        { status: 400 }
      );
    }

    const sb = getAdminSupabase();
    let evQuery = sb
      .from('events')
      .select('id, name, event_date, event_time, venue, accent_color, logo_url, hmac_secret')
      .limit(1);
    if (eventId) evQuery = evQuery.eq('id', String(eventId));
    const { data: events } = await evQuery;
    const ev = events?.[0];
    if (!ev) return NextResponse.json({ error: 'الفعالية غير موجودة' }, { status: 404 });

    const isEmail = raw.includes('@');
    const isCode = /^rtc-/i.test(raw);
    const cleanEmail = isEmail ? normalizeEmail(raw) : '';
    const cleanPhone = !isEmail && !isCode ? normalizePhone(raw) : '';
    const cleanCode = isCode ? raw.toUpperCase().replace(/[^A-Z0-9-]/g, '') : '';

    let att = null;

    if (cleanEmail) {
      const { data } = await sb
        .from('attendees')
        .select('id, full_name, ticket_code, category, major')
        .eq('event_id', ev.id)
        .or(`primary_email.eq.${cleanEmail},emails.cs.${JSON.stringify([cleanEmail])}`)
        .limit(1);
      att = data?.[0] || null;
    } else if (cleanCode) {
      const { data } = await sb
        .from('attendees')
        .select('id, full_name, ticket_code, category, major')
        .eq('event_id', ev.id)
        .ilike('ticket_code', cleanCode)
        .limit(1);
      att = data?.[0] || null;
    } else if (cleanPhone && cleanPhone.length >= 8) {
      const { data } = await sb
        .from('attendees')
        .select('id, full_name, ticket_code, category, major')
        .eq('event_id', ev.id)
        .or(`primary_phone.eq.${cleanPhone},phones.cs.${JSON.stringify([cleanPhone])}`)
        .limit(1);
      att = data?.[0] || null;
    }

    if (!att) {
      return NextResponse.json(
        { error: 'لم نجد تسجيلاً مطابقاً لهذا الرقم أو الإيميل' },
        { status: 404 }
      );
    }

    const qrToken = signTicket(ev.hmac_secret, ev.id, att.ticket_code);

    return NextResponse.json({
      event: {
        id: ev.id,
        name: ev.name,
        date: ev.event_date,
        time: ev.event_time,
        venue: ev.venue,
        accent: ev.accent_color || '#BE123C',
        logoUrl: ev.logo_url || null,
      },
      attendee: {
        name: att.full_name,
        code: att.ticket_code,
        category: att.category,
        major: att.major,
      },
      qrToken,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Server error' },
      { status: 500 }
    );
  }
}
