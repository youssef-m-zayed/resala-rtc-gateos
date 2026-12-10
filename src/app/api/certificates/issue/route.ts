import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { computeCertificateDigest } from '@/lib/crypto';

export async function POST(req: NextRequest) {
  try {
    const { eventId, attendeeId, overrideReason } = await req.json();
    const sb = getAdminSupabase();
    const { data: ev } = await sb.from('events').select('*').eq('id', eventId).single();
    if (!ev) return NextResponse.json({ error: 'Event not found' }, { status: 404 });

    const { data: att } = await sb.from('attendees').select('*').eq('id', attendeeId).single();
    if (!att) return NextResponse.json({ error: 'Attendee not found' }, { status: 404 });

    if (!overrideReason) {
      const { data: chk } = await sb.from('checkins').select('id').eq('event_id', eventId).eq('attendee_id', attendeeId).single();
      if (!chk) return NextResponse.json({ error: 'Attendee did not check in at gate' }, { status: 403 });
    }

    const serial = `RTC-${new Date().getFullYear()}-CERT-${att.ticket_code.replace(/\D/g, '') || Date.now().toString().slice(-4)}`;
    const hash = computeCertificateDigest(ev.hmac_secret, serial, att.full_name);

    const { data: cert, error } = await sb
      .from('certificates')
      .upsert({
        organization_id: ev.organization_id,
        event_id: ev.id,
        attendee_id: att.id,
        serial_number: serial,
        sha256_hash: hash,
        status: 'valid',
        override_reason: overrideReason || null,
      }, { onConflict: 'event_id,attendee_id' })
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ certificate: cert });
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Issue error' }, { status: 500 });
  }
}
