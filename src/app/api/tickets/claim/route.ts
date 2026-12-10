import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { signTicket } from '@/lib/crypto';
import { normalizeEmail, normalizePhone, toAsciiDigits } from '@/lib/phone';
import { checkRateLimit, getClientIp } from '@/lib/session';
import { resolvePublicEvent } from '@/lib/admin-helpers';

function normalizeArabicWord(input: string): string {
  return toAsciiDigits(String(input || ''))
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^a-z0-9\u0621-\u064A]/g, '');
}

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

    const { eventId, eventSlug, query, verifier } = await req.json();
    const raw = toAsciiDigits(String(query || '').trim());
    const rawVerifier = toAsciiDigits(String(verifier || '').trim());

    if (raw.length < 5) {
      return NextResponse.json(
        { error: 'أدخل رقم موبايل صحيح أو بريد إلكتروني مسجل (5 أحرف على الأقل)' },
        { status: 400 }
      );
    }
    if (rawVerifier.length < 2) {
      return NextResponse.json(
        { error: 'للحماية: أدخل أول كلمة من الاسم المسجل أو آخر 4 أرقام من الموبايل' },
        { status: 400 }
      );
    }

    const sb = getAdminSupabase();
    const ev = await resolvePublicEvent(sb, eventId || eventSlug || null);
    if (!ev) return NextResponse.json({ error: 'الفعالية غير موجودة' }, { status: 404 });

    const isEmail = raw.includes('@');
    const isCode = /^rtc-/i.test(raw);
    const cleanEmail = isEmail ? normalizeEmail(raw) : '';
    const cleanPhone = !isEmail && !isCode ? normalizePhone(raw) : '';
    const cleanCode = isCode ? raw.toUpperCase().replace(/[^A-Z0-9-]/g, '') : '';

    let att: {
      id: string;
      full_name: string;
      ticket_code: string;
      category: string;
      major: string | null;
      primary_phone: string | null;
      phones: unknown;
      tags: unknown;
      pass_token?: string | null;
    } | null = null;

    if (cleanEmail) {
      const { data } = await sb
        .from('attendees')
        .select('id, full_name, ticket_code, category, major, primary_phone, phones, tags, pass_token')
        .eq('event_id', ev.id)
        .or(`primary_email.eq.${cleanEmail},emails.cs.${JSON.stringify([cleanEmail])}`)
        .limit(1);
      att = data?.[0] || null;
    } else if (cleanCode) {
      const { data } = await sb
        .from('attendees')
        .select('id, full_name, ticket_code, category, major, primary_phone, phones, tags, pass_token')
        .eq('event_id', ev.id)
        .ilike('ticket_code', cleanCode)
        .limit(1);
      att = data?.[0] || null;
    } else if (cleanPhone && cleanPhone.length >= 8) {
      const { data } = await sb
        .from('attendees')
        .select('id, full_name, ticket_code, category, major, primary_phone, phones, tags, pass_token')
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

    // Two-factor match: first name word OR last 4 digits of any registered phone
    const verifierDigits = rawVerifier.replace(/\D/g, '');
    const allPhones = [
      att.primary_phone,
      ...(Array.isArray(att.phones) ? att.phones.map(String) : []),
    ]
      .filter(Boolean)
      .map((p) => toAsciiDigits(String(p)).replace(/\D/g, ''));

    const phoneLast4Matches =
      verifierDigits.length >= 4 &&
      allPhones.some((digits) => digits.endsWith(verifierDigits.slice(-4)));

    const firstWord = (att.full_name || '').trim().split(/\s+/)[0] || '';
    const verifierFirstWord = rawVerifier.trim().split(/\s+/)[0] || '';
    const nameMatches =
      normalizeArabicWord(firstWord).length >= 2 &&
      normalizeArabicWord(firstWord) === normalizeArabicWord(verifierFirstWord);

    if (!phoneLast4Matches && !nameMatches) {
      return NextResponse.json(
        { error: 'تعذر التحقق: تأكد من مطابقة أول كلمة من الاسم أو آخر 4 أرقام من الموبايل' },
        { status: 403 }
      );
    }

    const qrToken = signTicket(ev.hmac_secret, ev.id, att.ticket_code);
    const isWaitlist = Array.isArray(att.tags) && att.tags.includes('waitlist');

    return NextResponse.json({
      event: {
        id: ev.id,
        slug: ev.slug,
        name: ev.name,
        date: ev.event_date,
        time: ev.event_time,
        venue: ev.venue,
        accent: ev.accent_color || '#BE123C',
        logoUrl: ev.logo_url || null,
        socialShareTemplate: ev.social_share_template || null,
      },
      attendee: {
        name: att.full_name,
        code: att.ticket_code,
        category: att.category,
        major: att.major,
        waitlist: isWaitlist,
        passToken: att.pass_token || null,
      },
      passUrl: att.pass_token ? `/pass/${att.pass_token}` : null,
      qrToken,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Server error' },
      { status: 500 }
    );
  }
}
