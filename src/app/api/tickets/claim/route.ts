import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { signTicket } from '@/lib/crypto';

/**
 * Zero-Cost 800+ Self-Serve Ticket Claim Endpoint
 * Attendee enters registered phone or email -> returns signed HMAC-SHA256 QR token.
 */
export async function POST(req: NextRequest) {
  try {
    const { eventId, query } = await req.json();
    const q = String(query || '').trim().toLowerCase();
    if (!q) return NextResponse.json({ error: 'Enter your registered phone or email' }, { status: 400 });

    const sb = getAdminSupabase();
    let evQuery = sb.from('events').select('*').limit(1);
    if (eventId) evQuery = evQuery.eq('id', eventId);
    const { data: events } = await evQuery;
    const ev = events?.[0];
    if (!ev) return NextResponse.json({ error: 'Event not found' }, { status: 404 });

    const { data: attendees } = await sb
      .from('attendees')
      .select('*')
      .eq('event_id', ev.id)
      .or(`primary_email.ilike.${q},primary_phone.eq.${q},ticket_code.ilike.${q}`)
      .limit(1);

    const att = attendees?.[0];
    if (!att) {
      return NextResponse.json({ error: 'No registration matched this phone or email' }, { status: 404 });
    }

    const qrToken = signTicket(ev.hmac_secret, ev.id, att.ticket_code);
    return NextResponse.json({
      event: { id: ev.id, name: ev.name, date: ev.event_date, time: ev.event_time, venue: ev.venue, accent: ev.accent_color },
      attendee: { id: att.id, name: att.full_name, code: att.ticket_code, category: att.category, major: att.major },
      qrToken,
    });
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Server error' }, { status: 500 });
  }
}
