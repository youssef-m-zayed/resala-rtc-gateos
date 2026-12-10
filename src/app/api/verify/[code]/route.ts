import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';

export async function GET(_req: NextRequest, context: { params: Promise<{ code: string }> }) {
  try {
    const { code } = await context.params;
    const normalized = decodeURIComponent(code).trim();
    const sb = getAdminSupabase();

    // 1. Primary lookup by Certificate Serial Number
    const { data: cert } = await sb
      .from('certificates')
      .select('serial_number, sha256_hash, status, override_reason, issued_at, revoked_at, revoke_reason, attendees(ticket_code, full_name, category, major), events(name, event_date, event_time, venue, signatory_name, signatory_title)')
      .ilike('serial_number', normalized)
      .maybeSingle();

    if (cert) {
      return NextResponse.json({
        verified: cert.status === 'valid',
        status: cert.status,
        organization: 'جمعية رسالة — نشاط RTC فرع المهندسين',
        certificate: cert,
      });
    }

    // 2. Fallback lookup by Attendee Ticket Code
    const { data: attendee } = await sb
      .from('attendees')
      .select('ticket_code, full_name, category, major, events(name, event_date, venue), checkins(scanned_at, gate_name), certificates(serial_number, sha256_hash, status, issued_at, revoked_at, revoke_reason)')
      .ilike('ticket_code', normalized)
      .maybeSingle();

    if (attendee) {
      return NextResponse.json({
        verified: true,
        organization: 'جمعية رسالة — نشاط RTC فرع المهندسين',
        record: attendee,
      });
    }

    return NextResponse.json({ verified: false, error: 'CERTIFICATE_NOT_FOUND' }, { status: 404 });
  } catch (err: unknown) {
    return NextResponse.json(
      { verified: false, error: err instanceof Error ? err.message : 'VERIFICATION_ERROR' },
      { status: 500 }
    );
  }
}
