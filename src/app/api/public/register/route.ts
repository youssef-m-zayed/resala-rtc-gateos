import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { checkRateLimit, getClientIp } from '@/lib/session';
import { resolvePublicEvent } from '@/lib/admin-helpers';
import { normalizeEmail, normalizePhone } from '@/lib/phone';
import { signTicket } from '@/lib/crypto';
import { dispatchEmailForTarget } from '@/lib/dispatch-service';
import { dispatchBranchWebhook } from '@/lib/webhooks';
import { logAudit } from '@/lib/realtime';
import { emitDomainEvent } from '@/lib/event-bus';

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`public_reg:${ip}`, 10, 60_000);
    if (!rl.ok) {
      return NextResponse.json(
        { error: 'تم تجاوز الحد المسموح للتسجيل، حاول بعد دقيقة' },
        { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
      );
    }

    const body = await req.json();
    const fullName = String(body.fullName || '').trim();
    const cleanEmail = body.email ? normalizeEmail(String(body.email)) : '';
    const cleanPhone = body.phone ? normalizePhone(String(body.phone)) : '';
    const category = String(body.category || 'طالب جامعي').trim();
    const major = body.major ? String(body.major).trim() : null;
    const volunteerInterest = Boolean(body.volunteerInterest);
    const eventRef = body.eventId || body.eventSlug || null;
    const rawRef = String(body.ref || body.utmSource || '').trim();
    const resolvedSource = rawRef
      ? `ref:${rawRef.replace(/[^a-zA-Z0-9_\u0621-\u064A-]/g, '').slice(0, 40)}`
      : 'public_reg';

    if (fullName.length < 3) {
      return NextResponse.json({ error: 'يرجى كتابة الاسم الثلاثي على الأقل' }, { status: 400 });
    }
    if (!cleanPhone && !cleanEmail) {
      return NextResponse.json({ error: 'يرجى إدخال رقم الموبايل أو البريد الإلكتروني' }, { status: 400 });
    }

    const sb = getAdminSupabase();
    const ev = await resolvePublicEvent(sb, eventRef ? String(eventRef) : null);
    if (!ev) {
      return NextResponse.json({ error: 'الفعالية غير موجودة' }, { status: 404 });
    }
    if (ev.allow_public_registration === false) {
      return NextResponse.json({ error: 'التسجيل الذاتي مغلق حالياً لهذه الفعالية' }, { status: 403 });
    }

    let existingAtt = null;
    if (cleanPhone && cleanPhone.length >= 8) {
      const { data } = await sb
        .from('attendees')
        .select('id, ticket_code, full_name, category, major, tags')
        .eq('event_id', ev.id)
        .or(`primary_phone.eq.${cleanPhone},phones.cs.${JSON.stringify([cleanPhone])}`)
        .limit(1);
      existingAtt = data?.[0] || null;
    }
    if (!existingAtt && cleanEmail && cleanEmail.includes('@')) {
      const { data } = await sb
        .from('attendees')
        .select('id, ticket_code, full_name, category, major, tags')
        .eq('event_id', ev.id)
        .or(`primary_email.eq.${cleanEmail},emails.cs.${JSON.stringify([cleanEmail])}`)
        .limit(1);
      existingAtt = data?.[0] || null;
    }

    let attendee = existingAtt;
    let alreadyRegistered = true;
    let waitlist = Boolean(
      existingAtt && Array.isArray(existingAtt.tags) && existingAtt.tags.includes('waitlist')
    );

    if (!attendee) {
      alreadyRegistered = false;
      const { count: currentCount } = await sb
        .from('attendees')
        .select('id', { count: 'exact', head: true })
        .eq('event_id', ev.id);

      waitlist = (currentCount || 0) >= Math.max(1, ev.capacity || 1000);
      const baseTags = [resolvedSource];
      if (volunteerInterest) baseTags.push('volunteer_opt_in');
      if (waitlist) baseTags.push('waitlist');

      const ticketCode = `RTC-R${crypto.randomInt(100, 999)}${Date.now().toString().slice(-3)}`;
      const { data: inserted, error: insErr } = await sb
        .from('attendees')
        .insert({
          organization_id: ev.organization_id,
          event_id: ev.id,
          ticket_code: ticketCode,
          full_name: fullName,
          primary_email: cleanEmail || null,
          primary_phone: cleanPhone || null,
          emails: cleanEmail ? [cleanEmail] : [],
          phones: cleanPhone ? [cleanPhone] : [],
          category,
          major,
          source: resolvedSource,
          tags: baseTags,
        })
        .select('id, ticket_code, full_name, category, major, tags')
        .single();

      if (insErr || !inserted) {
        return NextResponse.json({ error: insErr?.message || 'تعذر إتمام التسجيل' }, { status: 500 });
      }
      attendee = inserted;

      await logAudit({
        organizationId: ev.organization_id,
        eventId: ev.id,
        actorRole: 'public_user',
        action: waitlist ? 'public.waitlisted' : 'public.registered',
        detail: `${waitlist ? 'Waitlisted' : 'Self-registered'} ${attendee.full_name} (${attendee.ticket_code}) [${resolvedSource}]`,
      });

      await dispatchBranchWebhook(
        'attendee.registered',
        {
          eventId: ev.id,
          ticketCode: attendee.ticket_code,
          fullName: attendee.full_name,
          category: attendee.category,
          source: resolvedSource,
          waitlist,
          volunteerInterest,
        },
        ev.organization_id
      );

      await emitDomainEvent({
        organizationId: ev.organization_id,
        eventId: ev.id,
        eventType: 'attendee.registered',
        payload: {
          attendeeId: attendee.id,
          ticketCode: attendee.ticket_code,
          fullName: attendee.full_name,
          email: cleanEmail || null,
          phone: cleanPhone || null,
          category: attendee.category,
          source: resolvedSource,
          waitlist,
          volunteerInterest,
        },
      });

      if (cleanEmail && cleanEmail.includes('@') && !waitlist) {
        await dispatchEmailForTarget({
          event: ev,
          attendee,
          recipientEmail: cleanEmail,
          type: 'ticket',
          origin: req.nextUrl.origin,
        }).catch(() => {});
      }
    }

    const qrToken = signTicket(ev.hmac_secret, ev.id, attendee.ticket_code);

    return NextResponse.json(
      {
        alreadyRegistered,
        waitlist,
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
          name: attendee.full_name,
          code: attendee.ticket_code,
          category: attendee.category,
          major: attendee.major,
        },
        qrToken,
      },
      { status: alreadyRegistered ? 200 : 201 }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Registration error' },
      { status: 500 }
    );
  }
}
