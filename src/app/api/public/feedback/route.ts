import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { resolvePublicEvent } from '@/lib/admin-helpers';
import { normalizeEmail, normalizePhone, toAsciiDigits } from '@/lib/phone';
import { checkRateLimit, getClientIp } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const sb = getAdminSupabase();
  const ev = await resolvePublicEvent(
    sb,
    req.nextUrl.searchParams.get('event') || req.nextUrl.searchParams.get('eventId')
  );
  if (!ev) return NextResponse.json({ event: null });
  return NextResponse.json({
    event: {
      id: ev.id,
      slug: ev.slug,
      name: ev.name,
      event_date: ev.event_date,
      event_time: ev.event_time,
      venue: ev.venue,
      accent_color: ev.accent_color,
      logo_url: ev.logo_url,
    },
  });
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`feedback:${ip}`, 15, 60_000);
    if (!rl.ok) {
      return NextResponse.json(
        { error: 'تمهل قليلاً قبل إرسال تقييم آخر' },
        { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
      );
    }

    const body = await req.json();
    const rawQuery = toAsciiDigits(String(body.query || '').trim());
    const rating = Math.round(Number(body.rating || 0));
    const comment = String(body.comment || '').trim();

    if (rawQuery.length < 4) {
      return NextResponse.json({ error: 'أدخل رقم الموبايل أو البريد أو كود التذكرة المسجل' }, { status: 400 });
    }
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      return NextResponse.json({ error: 'اختر تقييماً من 1 إلى 5 نجوم' }, { status: 400 });
    }

    const sb = getAdminSupabase();
    const ev = await resolvePublicEvent(sb, body.eventId || body.eventSlug || null);
    if (!ev) return NextResponse.json({ error: 'EVENT_NOT_FOUND' }, { status: 404 });

    const isEmail = rawQuery.includes('@');
    const isCode = /^rtc-/i.test(rawQuery);
    const cleanEmail = isEmail ? normalizeEmail(rawQuery) : '';
    const cleanPhone = !isEmail && !isCode ? normalizePhone(rawQuery) : '';
    const cleanCode = isCode ? rawQuery.toUpperCase().replace(/[^A-Z0-9-]/g, '') : '';

    let att: {
      id: string;
      full_name: string;
      ticket_code: string;
      notes: string | null;
      phones: unknown;
      emails: unknown;
    } | null = null;

    if (cleanCode) {
      const { data } = await sb
        .from('attendees')
        .select('id, full_name, ticket_code, notes, phones, emails')
        .eq('event_id', ev.id)
        .eq('ticket_code', cleanCode)
        .maybeSingle();
      att = data;
    } else if (cleanEmail) {
      const { data } = await sb
        .from('attendees')
        .select('id, full_name, ticket_code, notes, phones, emails')
        .eq('event_id', ev.id)
        .eq('primary_email', cleanEmail)
        .maybeSingle();
      att = data;
      if (!att) {
        const { data: arr } = await sb
          .from('attendees')
          .select('id, full_name, ticket_code, notes, phones, emails')
          .eq('event_id', ev.id)
          .contains('emails', JSON.stringify([cleanEmail]))
          .limit(1);
        att = arr?.[0] || null;
      }
    } else if (cleanPhone) {
      const { data } = await sb
        .from('attendees')
        .select('id, full_name, ticket_code, notes, phones, emails')
        .eq('event_id', ev.id)
        .eq('primary_phone', cleanPhone)
        .maybeSingle();
      att = data;
      if (!att) {
        const { data: arr } = await sb
          .from('attendees')
          .select('id, full_name, ticket_code, notes, phones, emails')
          .eq('event_id', ev.id)
          .contains('phones', JSON.stringify([cleanPhone]))
          .limit(1);
        att = arr?.[0] || null;
      }
    }

    if (!att) {
      return NextResponse.json(
        { error: 'لم يتم العثور على تسجيل مطابق في هذه الفعالية' },
        { status: 404 }
      );
    }

    const updatedNotes = comment
      ? att.notes
        ? `${att.notes}\n[Feedback ★${rating}]: ${comment}`.slice(0, 1200)
        : `[Feedback ★${rating}]: ${comment}`.slice(0, 1200)
      : att.notes;

    const { error: upErr } = await sb
      .from('attendees')
      .update({
        nps_score: rating,
        notes: updatedNotes,
      })
      .eq('id', att.id);

    if (upErr) return NextResponse.json({ error: upErr.message }, { status: 500 });

    const [{ data: chk }, { data: cert }] = await Promise.all([
      sb
        .from('checkins')
        .select('id, scanned_at, gate_name')
        .eq('event_id', ev.id)
        .eq('attendee_id', att.id)
        .maybeSingle(),
      sb
        .from('certificates')
        .select('serial_number, status, issued_at')
        .eq('event_id', ev.id)
        .eq('attendee_id', att.id)
        .maybeSingle(),
    ]);

    return NextResponse.json({
      ok: true,
      attendeeName: att.full_name,
      ticketCode: att.ticket_code,
      rating,
      checkedIn: Boolean(chk),
      certificate: cert || null,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Feedback submission failed' },
      { status: 500 }
    );
  }
}
