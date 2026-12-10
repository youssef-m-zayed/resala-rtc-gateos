import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { signTicket } from '@/lib/crypto';
import { normalizeEmail, normalizePhone } from '@/lib/phone';
import { getGateOrAdminFromRequest } from '@/lib/session';
import { broadcastGateCheckin, logAudit } from '@/lib/realtime';
import { dispatchBranchWebhook } from '@/lib/webhooks';
import { emitDomainEvent } from '@/lib/event-bus';

export async function POST(req: NextRequest) {
  try {
    const session = await getGateOrAdminFromRequest(req);
    if (!session) {
      return NextResponse.json({ error: 'GATE_AUTH_REQUIRED' }, { status: 401 });
    }

    const body = await req.json();
    const fullName = String(body.fullName || '').trim();
    const phone = normalizePhone(String(body.phone || ''));
    const email = normalizeEmail(String(body.email || ''));
    const category = String(body.category || 'طالب جامعي').trim();
    const major = body.major ? String(body.major).trim() : null;
    const volunteerInterest = Boolean(body.volunteerInterest);
    const gateName = String(
      body.gateName || (session.type === 'gate' ? session.gateName : 'مكتب الاستقبال')
    ).trim();
    const eventId = String(body.eventId || (session.type === 'gate' ? session.eventId : '')).trim();

    if (!fullName) {
      return NextResponse.json({ error: 'FULL_NAME_REQUIRED' }, { status: 400 });
    }

    const sb = getAdminSupabase();
    let evQuery = sb.from('events').select('id, organization_id, hmac_secret').limit(1);
    if (eventId) evQuery = evQuery.eq('id', eventId);
    const { data: events } = await evQuery;
    const ev = events?.[0];
    if (!ev) return NextResponse.json({ error: 'EVENT_NOT_FOUND' }, { status: 404 });

    const ticketCode = `RTC-W${crypto.randomInt(100, 999)}${Date.now().toString().slice(-3)}`;
    const qrToken = signTicket(ev.hmac_secret, ev.id, ticketCode);

    const { data: attendee, error: attErr } = await sb
      .from('attendees')
      .insert({
        organization_id: ev.organization_id,
        event_id: ev.id,
        ticket_code: ticketCode,
        full_name: fullName,
        primary_email: email || null,
        primary_phone: phone || null,
        emails: email ? [email] : [],
        phones: phone ? [phone] : [],
        category,
        major,
        tags: volunteerInterest ? ['walk_in', 'volunteer_opt_in'] : ['walk_in'],
        walk_in: true,
      })
      .select('id, ticket_code, full_name, category, major')
      .single();

    if (attErr || !attendee) {
      return NextResponse.json({ error: attErr?.message || 'WALKIN_INSERT_FAILED' }, { status: 500 });
    }

    const scannedAt = new Date().toISOString();
    const { error: chkErr } = await sb.from('checkins').insert({
      organization_id: ev.organization_id,
      event_id: ev.id,
      attendee_id: attendee.id,
      gate_name: gateName,
      scanned_by: session.role,
      scanned_at: scannedAt,
    });

    if (chkErr) {
      return NextResponse.json({ error: chkErr.message }, { status: 500 });
    }

    await broadcastGateCheckin({
      eventId: ev.id,
      fullName: attendee.full_name,
      category: attendee.category,
      gateName,
      scannedAt,
    });

    await logAudit({
      organizationId: ev.organization_id,
      eventId: ev.id,
      actorRole: session.role,
      action: 'gate.walkin',
      detail: `Walk-in registered & checked in: ${attendee.full_name} (${ticketCode}) at ${gateName}`,
    });

    await dispatchBranchWebhook(
      'gate.checked_in',
      {
        eventId: ev.id,
        ticketCode,
        fullName: attendee.full_name,
        category,
        gateName,
        walkIn: true,
        scannedAt,
      },
      ev.organization_id
    );

    await emitDomainEvent({
      organizationId: ev.organization_id,
      eventId: ev.id,
      eventType: 'gate.checked_in',
      payload: {
        attendeeId: attendee.id,
        ticketCode,
        fullName: attendee.full_name,
        category,
        gateName,
        walkIn: true,
        scannedAt,
      },
    });

    return NextResponse.json({ status: 200, attendee, qrToken, gateName, scannedAt }, { status: 201 });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'WALKIN_ERROR' },
      { status: 500 }
    );
  }
}
