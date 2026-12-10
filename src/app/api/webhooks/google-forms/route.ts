import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { signTicket } from '@/lib/crypto';
import { normalizeEmail, normalizePhone } from '@/lib/phone';
import { authenticateApiKeyFromRequest, resolvePublicEvent } from '@/lib/admin-helpers';
import { dispatchEmailForTarget } from '@/lib/dispatch-service';
import { dispatchBranchWebhook } from '@/lib/webhooks';
import { logAudit } from '@/lib/realtime';
import { emitDomainEvent } from '@/lib/event-bus';

export async function POST(req: NextRequest) {
  try {
    const apiAuth = await authenticateApiKeyFromRequest(req);
    const body = await req.json();
    const {
      eventId,
      eventSlug,
      fullName,
      email,
      phone,
      category,
      track,
      major,
      volunteerInterest = false,
      source = 'google_forms',
      autoDispatchEmail = false,
    } = body;

    if (!fullName) {
      return NextResponse.json({ error: 'MISSING_FIELDS' }, { status: 400 });
    }

    const sb = getAdminSupabase();
    let ev = null;
    if (apiAuth) {
      let q = sb.from('events').select('*').eq('organization_id', apiAuth.organizationId).limit(1);
      if (eventId) q = q.eq('id', String(eventId));
      const { data } = await q;
      ev = data?.[0] || null;
    } else {
      ev = await resolvePublicEvent(sb, eventId || eventSlug || null);
    }

    if (!ev) {
      return NextResponse.json({ error: 'EVENT_NOT_FOUND' }, { status: 404 });
    }

    const cleanEmail = email ? normalizeEmail(String(email)) : null;
    const cleanPhone = phone ? normalizePhone(String(phone)) || null : null;
    const resolvedCategory = String(category || track || 'طالب جامعي');

    // Merge if existing phone or email already registered
    let existing = null;
    if (cleanPhone && cleanPhone.length >= 8) {
      const { data } = await sb
        .from('attendees')
        .select('id, ticket_code, full_name, category, emails, phones, tags')
        .eq('event_id', ev.id)
        .or(`primary_phone.eq.${cleanPhone},phones.cs.${JSON.stringify([cleanPhone])}`)
        .limit(1);
      existing = data?.[0] || null;
    }
    if (!existing && cleanEmail && cleanEmail.includes('@')) {
      const { data } = await sb
        .from('attendees')
        .select('id, ticket_code, full_name, category, emails, phones, tags')
        .eq('event_id', ev.id)
        .or(`primary_email.eq.${cleanEmail},emails.cs.${JSON.stringify([cleanEmail])}`)
        .limit(1);
      existing = data?.[0] || null;
    }

    if (existing) {
      const mergedEmails = Array.from(
        new Set([...(Array.isArray(existing.emails) ? existing.emails : []), ...(cleanEmail ? [cleanEmail] : [])])
      );
      const mergedPhones = Array.from(
        new Set([...(Array.isArray(existing.phones) ? existing.phones : []), ...(cleanPhone ? [cleanPhone] : [])])
      );
      const mergedTags = Array.from(
        new Set([
          ...(Array.isArray(existing.tags) ? existing.tags : []),
          String(source),
          ...(volunteerInterest ? ['volunteer_opt_in'] : []),
        ])
      );
      const { data: updated } = await sb
        .from('attendees')
        .update({
          primary_email: mergedEmails[0] || null,
          primary_phone: mergedPhones[0] || null,
          emails: mergedEmails,
          phones: mergedPhones,
          tags: mergedTags,
          updated_at: new Date().toISOString(),
        })
        .eq('id', existing.id)
        .select()
        .single();

      return NextResponse.json(
        {
          ok: true,
          merged: true,
          ticketCode: existing.ticket_code,
          qrToken: signTicket(ev.hmac_secret, ev.id, existing.ticket_code),
          attendee: updated || existing,
        },
        { status: 200 }
      );
    }

    const ticketCode = `RTC-${crypto.randomInt(1000, 9999)}-${Date.now().toString().slice(-3)}`;
    const qrToken = signTicket(ev.hmac_secret, ev.id, ticketCode);

    const { data, error } = await sb
      .from('attendees')
      .insert({
        organization_id: ev.organization_id,
        event_id: ev.id,
        ticket_code: ticketCode,
        full_name: String(fullName).trim(),
        primary_email: cleanEmail,
        primary_phone: cleanPhone,
        emails: cleanEmail ? [cleanEmail] : [],
        phones: cleanPhone ? [cleanPhone] : [],
        category: resolvedCategory,
        major: major ? String(major).trim() : null,
        source: String(source),
        tags: volunteerInterest ? [String(source), 'volunteer_opt_in'] : [String(source)],
      })
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    await logAudit({
      organizationId: ev.organization_id,
      eventId: ev.id,
      actorRole: apiAuth ? 'api_key' : 'webhook',
      action: 'webhook.ingested',
      detail: `Ingested registration ${data.full_name} (${ticketCode}) from ${source}`,
    });

    await dispatchBranchWebhook(
      'attendee.registered',
      {
        eventId: ev.id,
        ticketCode,
        fullName,
        category: resolvedCategory,
        volunteerInterest,
        source,
      },
      ev.organization_id
    );

    await emitDomainEvent({
      organizationId: ev.organization_id,
      eventId: ev.id,
      eventType: 'attendee.registered',
      payload: {
        attendeeId: data.id,
        ticketCode,
        fullName,
        email: cleanEmail,
        phone: cleanPhone,
        category: resolvedCategory,
        volunteerInterest,
        source,
      },
    });

    if (autoDispatchEmail && cleanEmail && cleanEmail.includes('@')) {
      await dispatchEmailForTarget({
        event: ev,
        attendee: data,
        recipientEmail: cleanEmail,
        type: 'ticket',
        origin: req.nextUrl.origin,
      }).catch(() => {});
    }

    return NextResponse.json({ ok: true, ticketCode, qrToken, attendee: data }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'INVALID_PAYLOAD' }, { status: 400 });
  }
}
