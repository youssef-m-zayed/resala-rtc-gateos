import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { computeSessionStatsAndHours } from '@/lib/sessions-cme';

export const dynamic = 'force-dynamic';

export async function GET(_req: NextRequest, context: { params: Promise<{ code: string }> }) {
  try {
    const { code } = await context.params;
    const normalized = decodeURIComponent(code).trim();
    const sb = getAdminSupabase();

    // 1. Primary lookup by Certificate Serial Number
    const { data: cert } = await sb
      .from('certificates')
      .select(
        'serial_number, sha256_hash, status, accredited_hours, override_reason, issued_at, revoked_at, revoke_reason, organization_id, event_id, attendee_id, attendees(ticket_code, full_name, category, major), events(name, event_date, event_time, venue, accent_color, logo_url, signatory_name, signatory_title)'
      )
      .ilike('serial_number', normalized)
      .maybeSingle();

    if (cert) {
      const [{ data: chk }, { data: org }, { data: sessLogs }, { data: agendaRows }] = await Promise.all([
        sb
          .from('checkins')
          .select('scanned_at, gate_name')
          .eq('event_id', cert.event_id)
          .eq('attendee_id', cert.attendee_id)
          .maybeSingle(),
        sb.from('organizations').select('name').eq('id', cert.organization_id).maybeSingle(),
        sb
          .from('session_checkins')
          .select('attendee_id, agenda_item_id, direction, scanned_at')
          .eq('event_id', cert.event_id)
          .eq('attendee_id', cert.attendee_id),
        sb.from('agenda_items').select('id, start_time, end_time').eq('event_id', cert.event_id),
      ]);

      const { byAttendee } = computeSessionStatsAndHours(sessLogs || [], agendaRows || []);
      const computed = byAttendee.get(cert.attendee_id);
      const accreditedHours = Math.max(Number(cert.accredited_hours || 0), computed?.accreditedHours || 0);

      return NextResponse.json({
        verified: cert.status === 'valid',
        status: cert.status,
        organization: org?.name || 'GateOS',
        certificate: cert,
        checkin: chk || null,
        sessionCheckinsCount: computed?.sessionsCount || 0,
        accreditedHours,
      });
    }

    // 2. Fallback lookup by Attendee Ticket Code
    const { data: attendee } = await sb
      .from('attendees')
      .select(
        'id, organization_id, event_id, ticket_code, full_name, category, major, events(name, event_date, event_time, venue, accent_color, logo_url, signatory_name, signatory_title), checkins(scanned_at, gate_name), certificates(serial_number, sha256_hash, status, issued_at, revoked_at, revoke_reason, override_reason)'
      )
      .ilike('ticket_code', normalized)
      .maybeSingle();

    if (attendee) {
      const { data: org } = await sb
        .from('organizations')
        .select('name')
        .eq('id', attendee.organization_id)
        .maybeSingle();

      const certList = Array.isArray(attendee.certificates) ? attendee.certificates : attendee.certificates ? [attendee.certificates] : [];
      const linkedCert = certList[0] || null;
      const chkList = Array.isArray(attendee.checkins) ? attendee.checkins : attendee.checkins ? [attendee.checkins] : [];
      const linkedChk = chkList[0] || null;

      if (linkedCert) {
        return NextResponse.json({
          verified: linkedCert.status === 'valid',
          status: linkedCert.status,
          organization: org?.name || 'GateOS',
          certificate: {
            ...linkedCert,
            attendees: {
              ticket_code: attendee.ticket_code,
              full_name: attendee.full_name,
              category: attendee.category,
              major: attendee.major,
            },
            events: attendee.events,
          },
          checkin: linkedChk,
        });
      }

      return NextResponse.json({
        verified: false,
        status: 'unissued',
        organization: org?.name || 'GateOS',
        record: attendee,
      });
    }

    return NextResponse.json(
      { verified: false, status: 'not_found', error: 'CERTIFICATE_NOT_FOUND' },
      { status: 404 }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { verified: false, status: 'error', error: err instanceof Error ? err.message : 'VERIFICATION_ERROR' },
      { status: 500 }
    );
  }
}
