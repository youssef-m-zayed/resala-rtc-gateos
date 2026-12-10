import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { getAdminSessionFromRequest } from '@/lib/session';
import { resolveOrgEvent } from '@/lib/admin-helpers';
import { normalizeEmail, normalizePhone, splitContacts } from '@/lib/phone';
import { signTicket } from '@/lib/crypto';
import { logAudit } from '@/lib/realtime';
import { dispatchBranchWebhook } from '@/lib/webhooks';
import { emitDomainEvent } from '@/lib/event-bus';

export async function POST(req: NextRequest) {
  try {
    const admin = await getAdminSessionFromRequest(req);
    if (!admin) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });

    const body = await req.json();
    const fullName = String(body.fullName || body.name || '').trim();
    if (!fullName) {
      return NextResponse.json({ error: 'FULL_NAME_REQUIRED' }, { status: 400 });
    }

    const sb = getAdminSupabase();
    const ev = await resolveOrgEvent(
      sb,
      admin.organizationId,
      body.eventId ? String(body.eventId) : null
    );
    if (!ev) return NextResponse.json({ error: 'EVENT_NOT_FOUND' }, { status: 404 });

    const emails = Array.from(
      new Set(
        [
          ...(Array.isArray(body.emails) ? body.emails.map(String) : []),
          ...(body.email ? splitContacts(String(body.email)) : []),
        ]
          .map(normalizeEmail)
          .filter((e) => e.includes('@'))
      )
    );
    const phones = Array.from(
      new Set(
        [
          ...(Array.isArray(body.phones) ? body.phones.map(String) : []),
          ...(body.phone ? splitContacts(String(body.phone)) : []),
        ]
          .map(normalizePhone)
          .filter((p) => p.length >= 7)
      )
    );

    const category = String(body.category || 'طالب جامعي').trim() || 'طالب جامعي';
    const major = body.major ? String(body.major).trim() : null;
    const notes = body.notes ? String(body.notes).trim() : null;
    const volunteerInterest = Boolean(body.volunteerInterest);
    const tags = volunteerInterest ? ['volunteer_opt_in'] : [];
    const ticketCode = `RTC-${crypto.randomInt(1000, 9999)}-${Date.now().toString().slice(-3)}`;

    const { data: created, error } = await sb
      .from('attendees')
      .insert({
        organization_id: ev.organization_id,
        event_id: ev.id,
        ticket_code: ticketCode,
        full_name: fullName,
        primary_email: emails[0] || null,
        primary_phone: phones[0] || null,
        emails,
        phones,
        category,
        major,
        notes,
        source: 'manual',
        tags,
      })
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    await logAudit({
      organizationId: ev.organization_id,
      eventId: ev.id,
      actorRole: admin.role,
      action: 'attendee.created',
      detail: `Manually added ${created.full_name} (${created.ticket_code})`,
    });

    await dispatchBranchWebhook(
      'attendee.registered',
      {
        eventId: ev.id,
        ticketCode: created.ticket_code,
        fullName: created.full_name,
        category,
        source: 'manual',
      },
      ev.organization_id
    );

    await emitDomainEvent({
      organizationId: ev.organization_id,
      eventId: ev.id,
      eventType: 'attendee.registered',
      payload: {
        attendeeId: created.id,
        ticketCode: created.ticket_code,
        fullName: created.full_name,
        email: emails[0] || null,
        phone: phones[0] || null,
        category,
        source: 'manual',
      },
    });

    return NextResponse.json(
      {
        attendee: created,
        qrToken: signTicket(ev.hmac_secret, ev.id, created.ticket_code),
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create attendee' },
      { status: 500 }
    );
  }
}
