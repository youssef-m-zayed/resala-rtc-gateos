import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { resolvePublicEvent } from '@/lib/admin-helpers';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const eventRef = req.nextUrl.searchParams.get('event') || req.nextUrl.searchParams.get('eventId');
    const sb = getAdminSupabase();
    const ev = await resolvePublicEvent(sb, eventRef);

    if (!ev) {
      return NextResponse.json({ event: null, totalRegistered: 0, totalCheckedIn: 0, recentArrivals: [] });
    }

    const [{ count: totalRegistered }, { count: totalCheckedIn }, { data: recent }] = await Promise.all([
      sb.from('attendees').select('id', { count: 'exact', head: true }).eq('event_id', ev.id),
      sb.from('checkins').select('id', { count: 'exact', head: true }).eq('event_id', ev.id),
      sb
        .from('checkins')
        .select('gate_name, scanned_at, attendees(full_name, category)')
        .eq('event_id', ev.id)
        .order('scanned_at', { ascending: false })
        .limit(8),
    ]);

    const recentArrivals = (recent || []).map((row) => {
      const att = Array.isArray(row.attendees) ? row.attendees[0] : row.attendees;
      return {
        fullName: att?.full_name || 'ضيف كريم',
        category: att?.category || 'مشارك',
        gateName: row.gate_name,
        scannedAt: row.scanned_at,
      };
    });

    return NextResponse.json({
      event: {
        id: ev.id,
        slug: ev.slug,
        name: ev.name,
        event_date: ev.event_date,
        event_time: ev.event_time,
        venue: ev.venue,
        capacity: ev.capacity,
        accent_color: ev.accent_color,
        logo_url: ev.logo_url,
      },
      totalRegistered: totalRegistered || 0,
      totalCheckedIn: totalCheckedIn || 0,
      recentArrivals,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Projector state error' },
      { status: 500 }
    );
  }
}
