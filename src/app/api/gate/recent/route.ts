import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { getGateOrAdminFromRequest } from '@/lib/session';
import { resolveOrgEvent, resolvePublicEvent } from '@/lib/admin-helpers';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const session = await getGateOrAdminFromRequest(req);
    if (!session) return NextResponse.json({ error: 'GATE_AUTH_REQUIRED' }, { status: 401 });

    const eventIdParam =
      req.nextUrl.searchParams.get('eventId') ||
      (session.type === 'gate' ? session.eventId : null);

    const sb = getAdminSupabase();
    const ev =
      session.type === 'admin'
        ? await resolveOrgEvent(sb, session.organizationId, eventIdParam)
        : await resolvePublicEvent(sb, eventIdParam);
    if (!ev) return NextResponse.json({ totalRegistered: 0, totalCheckedIn: 0, recent: [] });

    const [{ count: totalRegistered }, { count: totalCheckedIn }, { data: recent }] =
      await Promise.all([
        sb.from('attendees').select('id', { count: 'exact', head: true }).eq('event_id', ev.id),
        sb.from('checkins').select('id', { count: 'exact', head: true }).eq('event_id', ev.id),
        sb
          .from('checkins')
          .select('id, gate_name, scanned_at, offline_synced, attendees(ticket_code, full_name, category)')
          .eq('event_id', ev.id)
          .order('scanned_at', { ascending: false })
          .limit(12),
      ]);

    const normalized = (recent || []).map((r) => {
      const att = Array.isArray(r.attendees) ? r.attendees[0] : r.attendees;
      return {
        id: r.id,
        gateName: r.gate_name,
        scannedAt: r.scanned_at,
        offlineSynced: r.offline_synced,
        ticketCode: att?.ticket_code || '',
        fullName: att?.full_name || 'ضيف',
        category: att?.category || '',
      };
    });

    return NextResponse.json({
      eventId: ev.id,
      totalRegistered: totalRegistered || 0,
      totalCheckedIn: totalCheckedIn || 0,
      recent: normalized,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load recent gate scans' },
      { status: 500 }
    );
  }
}
