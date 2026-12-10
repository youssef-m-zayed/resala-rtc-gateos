import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { verifyTicketToken } from '@/lib/crypto';
import { getGateOrAdminFromRequest } from '@/lib/session';
import { broadcastGateCheckin } from '@/lib/realtime';
import { emitDomainEvent } from '@/lib/event-bus';

export async function POST(req: NextRequest) {
  try {
    const session = await getGateOrAdminFromRequest(req);
    if (!session) {
      return NextResponse.json({ error: 'GATE_AUTH_REQUIRED' }, { status: 401 });
    }

    const { scans } = await req.json();
    if (!Array.isArray(scans)) return NextResponse.json({ error: 'scans array required' }, { status: 400 });
    const sb = getAdminSupabase();
    const results = [];

    for (const s of scans) {
      let targetEventId = String(s.eventId || '').trim();
      if (!targetEventId && typeof s.token === 'string' && s.token.startsWith('RTC1|')) {
        const parts = s.token.split('|');
        if (parts.length === 4) targetEventId = parts[1];
      }
      if (!targetEventId && session.type === 'gate' && session.eventId) {
        targetEventId = session.eventId;
      }

      let evQuery = sb.from('events').select('id, organization_id, hmac_secret').limit(1);
      if (targetEventId) evQuery = evQuery.eq('id', targetEventId);
      const { data: events } = await evQuery;
      const ev = events?.[0];
      if (!ev) {
        results.push({ id: s.id, status: 404 });
        continue;
      }

      const v = verifyTicketToken(ev.hmac_secret, ev.id, String(s.token || ''));
      if (!v.ok) {
        results.push({ id: s.id, status: 403, reason: v.reason });
        continue;
      }

      const { data: att } = await sb
        .from('attendees')
        .select('id, full_name, category')
        .eq('event_id', ev.id)
        .eq('ticket_code', v.ticketCode)
        .single();
      if (!att) {
        results.push({ id: s.id, status: 404 });
        continue;
      }

      const gateName = s.gateName || 'Offline Gate';
      const scannedAt = s.scannedAt || new Date().toISOString();
      const { error } = await sb.from('checkins').insert({
        organization_id: ev.organization_id,
        event_id: ev.id,
        attendee_id: att.id,
        gate_name: gateName,
        scanned_by: session.role,
        offline_synced: true,
        scanned_at: scannedAt,
      });

      const status = error?.code === '23505' ? 409 : error ? 500 : 200;
      results.push({ id: s.id, status });

      if (status === 200) {
        await broadcastGateCheckin({
          eventId: ev.id,
          fullName: att.full_name,
          category: att.category,
          gateName,
          scannedAt,
        });
        await emitDomainEvent({
          organizationId: ev.organization_id,
          eventId: ev.id,
          eventType: 'gate.checked_in',
          payload: {
            attendeeId: att.id,
            fullName: att.full_name,
            category: att.category,
            gateName,
            offlineSynced: true,
            scannedAt,
          },
        });
      }
    }
    return NextResponse.json({ synced: results.length, results });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Sync error' },
      { status: 500 }
    );
  }
}
