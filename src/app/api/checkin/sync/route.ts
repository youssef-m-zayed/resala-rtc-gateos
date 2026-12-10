import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { verifyTicketToken } from '@/lib/crypto';

export async function POST(req: NextRequest) {
  try {
    const { scans } = await req.json();
    if (!Array.isArray(scans)) return NextResponse.json({ error: 'scans array required' }, { status: 400 });
    const sb = getAdminSupabase();
    const results = [];

    for (const s of scans) {
      const { data: ev } = await sb.from('events').select('id,organization_id,hmac_secret').eq('id', s.eventId).single();
      if (!ev) { results.push({ id: s.id, status: 404 }); continue; }
      const v = verifyTicketToken(ev.hmac_secret, ev.id, s.token);
      if (!v.ok) { results.push({ id: s.id, status: 403, reason: v.reason }); continue; }

      const { data: att } = await sb.from('attendees').select('id').eq('event_id', ev.id).eq('ticket_code', v.ticketCode).single();
      if (!att) { results.push({ id: s.id, status: 404 }); continue; }

      const { error } = await sb.from('checkins').insert({
        organization_id: ev.organization_id,
        event_id: ev.id,
        attendee_id: att.id,
        gate_name: s.gateName || 'Offline Gate',
        offline_synced: true,
        scanned_at: s.scannedAt || new Date().toISOString(),
      });
      results.push({ id: s.id, status: error?.code === '23505' ? 409 : error ? 500 : 200 });
    }
    return NextResponse.json({ synced: results.length, results });
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Sync error' }, { status: 500 });
  }
}
