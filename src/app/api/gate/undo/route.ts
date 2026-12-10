import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { getGateOrAdminFromRequest } from '@/lib/session';
import { resolveOrgEvent, resolvePublicEvent } from '@/lib/admin-helpers';
import { logAudit } from '@/lib/realtime';

export async function POST(req: NextRequest) {
  try {
    const session = await getGateOrAdminFromRequest(req);
    if (!session) {
      return NextResponse.json({ error: 'GATE_AUTH_REQUIRED' }, { status: 401 });
    }

    const body = await req.json();
    const checkinId = String(body.checkinId || '').trim();
    const ticketCode = String(body.ticketCode || '').trim().toUpperCase();
    const eventIdParam =
      String(body.eventId || '').trim() ||
      (session.type === 'gate' ? session.eventId : '');

    if (!checkinId && !ticketCode) {
      return NextResponse.json({ error: 'MISSING_CHECKIN_IDENTIFIER' }, { status: 400 });
    }

    const sb = getAdminSupabase();
    const ev =
      session.type === 'admin'
        ? await resolveOrgEvent(sb, session.organizationId, eventIdParam || null)
        : await resolvePublicEvent(sb, eventIdParam || null);
    if (!ev) {
      return NextResponse.json({ error: 'EVENT_NOT_FOUND' }, { status: 404 });
    }

    let targetCheckinId = checkinId;
    let attendeeName = ticketCode;

    if (!targetCheckinId && ticketCode) {
      const { data: att } = await sb
        .from('attendees')
        .select('id, full_name')
        .eq('event_id', ev.id)
        .eq('ticket_code', ticketCode)
        .maybeSingle();

      if (!att) {
        return NextResponse.json({ error: 'ATTENDEE_NOT_FOUND' }, { status: 404 });
      }
      attendeeName = att.full_name;

      const { data: chk } = await sb
        .from('checkins')
        .select('id')
        .eq('event_id', ev.id)
        .eq('attendee_id', att.id)
        .maybeSingle();

      if (!chk) {
        return NextResponse.json({ error: 'CHECKIN_NOT_FOUND' }, { status: 404 });
      }
      targetCheckinId = chk.id;
    }

    const { data: deleted, error: delErr } = await sb
      .from('checkins')
      .delete()
      .eq('id', targetCheckinId)
      .eq('event_id', ev.id)
      .select('id, gate_name, attendee_id')
      .maybeSingle();

    if (delErr) {
      return NextResponse.json({ error: delErr.message }, { status: 500 });
    }
    if (!deleted) {
      return NextResponse.json({ error: 'CHECKIN_NOT_FOUND' }, { status: 404 });
    }

    try {
      const channel = sb.channel('gateos-live');
      await channel.httpSend('checkin_undone', { eventId: ev.id, checkinId: deleted.id });
      await sb.removeChannel(channel);
    } catch {
      // Non-fatal
    }

    await logAudit({
      organizationId: ev.organization_id,
      eventId: ev.id,
      actorRole: session.role,
      action: 'gate.checkin_undone',
      detail: `Reverted check-in at ${deleted.gate_name} (${attendeeName})`,
      metadata: { checkinId: deleted.id, ticketCode: ticketCode || null },
    });

    return NextResponse.json({ ok: true, undoneCheckinId: deleted.id });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Undo failed' },
      { status: 500 }
    );
  }
}
