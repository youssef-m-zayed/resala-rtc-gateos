import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { verifyTicketToken } from '@/lib/crypto';
import { dispatchBranchWebhook } from '@/lib/webhooks';
import { getGateOrAdminFromRequest } from '@/lib/session';
import { broadcastGateCheckin } from '@/lib/realtime';
import { emitDomainEvent } from '@/lib/event-bus';

export async function POST(req: NextRequest) {
  try {
    const session = await getGateOrAdminFromRequest(req);
    if (!session) {
      return NextResponse.json({ status: 401, error: 'GATE_AUTH_REQUIRED' }, { status: 401 });
    }

    const body = await req.json();
    const rawToken = String(body.qrToken || body.qrPayload || '').trim();
    const gateName = String(
      body.gateName || (session.type === 'gate' ? session.gateName : 'البوابة الرئيسية')
    ).trim();

    let targetEventId = String(body.eventId || '').trim();
    if (!targetEventId && rawToken.startsWith('RTC1|')) {
      const parts = rawToken.split('|');
      if (parts.length === 4) targetEventId = parts[1];
    }
    if (!targetEventId && session.type === 'gate' && session.eventId) {
      targetEventId = session.eventId;
    }

    if (!rawToken) {
      return NextResponse.json({ status: 400, error: 'MISSING_QR_TOKEN' }, { status: 400 });
    }

    const sb = getAdminSupabase();
    let evQuery = sb.from('events').select('id, organization_id, hmac_secret').limit(1);
    if (targetEventId) evQuery = evQuery.eq('id', targetEventId);
    const { data: events, error: evErr } = await evQuery;
    const ev = events?.[0];

    if (evErr || !ev) {
      return NextResponse.json({ status: 404, error: 'EVENT_NOT_FOUND' }, { status: 404 });
    }

    const check = verifyTicketToken(ev.hmac_secret, ev.id, rawToken);
    if (!check.ok) {
      return NextResponse.json({ status: 403, error: check.reason }, { status: 403 });
    }

    const { data: attendee, error: attErr } = await sb
      .from('attendees')
      .select('id, organization_id, event_id, ticket_code, full_name, category, major')
      .eq('event_id', ev.id)
      .eq('ticket_code', check.ticketCode)
      .single();

    if (attErr || !attendee) {
      return NextResponse.json({ status: 404, error: 'TICKET_NOT_FOUND' }, { status: 404 });
    }

    // Database UNIQUE(event_id, attendee_id) enforces atomic multi-gate anti-passback
    const scannedAt = new Date().toISOString();
    const { error: insertErr } = await sb.from('checkins').insert({
      organization_id: ev.organization_id,
      event_id: ev.id,
      attendee_id: attendee.id,
      gate_name: gateName,
      scanned_by: session.role,
      scanned_at: scannedAt,
    });

    if (insertErr && insertErr.code === '23505') {
      const { data: existingChk } = await sb
        .from('checkins')
        .select('gate_name, scanned_at')
        .eq('event_id', ev.id)
        .eq('attendee_id', attendee.id)
        .maybeSingle();

      return NextResponse.json(
        {
          status: 409,
          error: 'ALREADY_CHECKED_IN',
          attendee,
          previousCheckin: existingChk || null,
        },
        { status: 409 }
      );
    }

    if (insertErr) {
      return NextResponse.json({ status: 500, error: insertErr.message }, { status: 500 });
    }

    await broadcastGateCheckin({
      eventId: ev.id,
      fullName: attendee.full_name,
      category: attendee.category,
      gateName,
      scannedAt,
    });

    await dispatchBranchWebhook(
      'gate.checked_in',
      {
        eventId: ev.id,
        ticketCode: attendee.ticket_code,
        fullName: attendee.full_name,
        category: attendee.category,
        gateName,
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
        ticketCode: attendee.ticket_code,
        fullName: attendee.full_name,
        category: attendee.category,
        gateName,
        scannedAt,
      },
    });

    return NextResponse.json({ status: 200, attendee, gateName, scannedAt });
  } catch (err: unknown) {
    return NextResponse.json(
      { status: 500, error: err instanceof Error ? err.message : 'INTERNAL_ERROR' },
      { status: 500 }
    );
  }
}
