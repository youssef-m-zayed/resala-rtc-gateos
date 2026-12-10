import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { verifyTicketToken } from '@/lib/crypto';
import { dispatchBranchWebhook } from '@/lib/webhooks';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const rawToken = String(body.qrToken || body.qrPayload || '').trim();
    const gateName = String(body.gateName || 'Gate A — Main').trim();

    let targetEventId = String(body.eventId || '').trim();
    if (!targetEventId && rawToken.startsWith('RTC1|')) {
      const parts = rawToken.split('|');
      if (parts.length === 4) targetEventId = parts[1];
    }

    if (!targetEventId || !rawToken) {
      return NextResponse.json({ status: 400, error: 'MISSING_EVENT_OR_TOKEN' }, { status: 400 });
    }

    const sb = getAdminSupabase();
    const { data: ev, error: evErr } = await sb
      .from('events')
      .select('id, organization_id, hmac_secret')
      .eq('id', targetEventId)
      .single();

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
    const { error: insertErr } = await sb.from('checkins').insert({
      organization_id: ev.organization_id,
      event_id: ev.id,
      attendee_id: attendee.id,
      gate_name: gateName,
    });

    if (insertErr && insertErr.code === '23505') {
      return NextResponse.json(
        { status: 409, error: 'ALREADY_CHECKED_IN', attendee },
        { status: 409 }
      );
    }

    if (insertErr) {
      return NextResponse.json({ status: 500, error: insertErr.message }, { status: 500 });
    }

    await dispatchBranchWebhook('attendee.checked_in', {
      eventId: ev.id,
      ticketCode: attendee.ticket_code,
      fullName: attendee.full_name,
      category: attendee.category,
      gateName,
    });

    return NextResponse.json({ status: 200, attendee, gateName });
  } catch (err: unknown) {
    return NextResponse.json(
      { status: 500, error: err instanceof Error ? err.message : 'INTERNAL_ERROR' },
      { status: 500 }
    );
  }
}
