import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { computeCertificateDigest } from '@/lib/crypto';
import { getAdminSessionFromRequest } from '@/lib/session';
import { resolveOrgEvent } from '@/lib/admin-helpers';
import { logAudit } from '@/lib/realtime';
import { dispatchBranchWebhook } from '@/lib/webhooks';
import { computeSessionStatsAndHours } from '@/lib/sessions-cme';
import { emitDomainEvent } from '@/lib/event-bus';

export async function POST(req: NextRequest) {
  try {
    const admin = await getAdminSessionFromRequest(req);
    if (!admin) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    }

    const body = await req.json();
    const { eventId, attendeeId, attendeeIds, overrideReason, signatoryName, signatoryTitle } = body;

    const targetIds: string[] = Array.isArray(attendeeIds)
      ? attendeeIds.map(String)
      : attendeeId
        ? [String(attendeeId)]
        : [];

    if (!targetIds.length) {
      return NextResponse.json({ error: 'attendeeId or attendeeIds[] required' }, { status: 400 });
    }

    const sb = getAdminSupabase();
    const ev = await resolveOrgEvent(sb, admin.organizationId, eventId ? String(eventId) : null);
    if (!ev) return NextResponse.json({ error: 'Event not found' }, { status: 404 });

    if (signatoryName || signatoryTitle) {
      await sb
        .from('events')
        .update({
          signatory_name: signatoryName || ev.signatory_name,
          signatory_title: signatoryTitle || ev.signatory_title,
        })
        .eq('id', ev.id);
    }

    const { data: attendees } = await sb
      .from('attendees')
      .select('id, ticket_code, full_name')
      .eq('event_id', ev.id)
      .in('id', targetIds);

    if (!attendees?.length) {
      return NextResponse.json({ error: 'Attendee not found' }, { status: 404 });
    }

    const [{ data: checkins }, { data: sessLogs }, { data: agendaItems }] = await Promise.all([
      sb
        .from('checkins')
        .select('attendee_id')
        .eq('event_id', ev.id)
        .in('attendee_id', targetIds),
      sb
        .from('session_checkins')
        .select('attendee_id, agenda_item_id, direction, scanned_at')
        .eq('event_id', ev.id)
        .in('attendee_id', targetIds),
      sb
        .from('agenda_items')
        .select('id, start_time, end_time')
        .eq('event_id', ev.id),
    ]);

    const { byAttendee } = computeSessionStatsAndHours(sessLogs || [], agendaItems || []);
    const checkedSet = new Set((checkins || []).map((c) => c.attendee_id));

    if (targetIds.length === 1 && !overrideReason && !checkedSet.has(attendees[0].id)) {
      return NextResponse.json({ error: 'Attendee did not check in at gate' }, { status: 403 });
    }

    const year = new Date().getFullYear();
    const upserts = [];
    const skipped: string[] = [];

    for (const att of attendees) {
      if (!overrideReason && !checkedSet.has(att.id)) {
        skipped.push(att.id);
        continue;
      }
      const numPart = att.ticket_code.replace(/\D/g, '') || Date.now().toString().slice(-4);
      const serial = `RTC-${year}-CERT-${numPart}`;
      const hash = computeCertificateDigest(ev.hmac_secret, serial, att.full_name);
      upserts.push({
        organization_id: ev.organization_id,
        event_id: ev.id,
        attendee_id: att.id,
        serial_number: serial,
        sha256_hash: hash,
        status: 'valid',
        accredited_hours: byAttendee.get(att.id)?.accreditedHours || 0,
        override_reason: overrideReason ? String(overrideReason).trim() : null,
      });
    }

    if (!upserts.length) {
      return NextResponse.json(
        { error: 'No eligible checked-in attendees selected', skipped },
        { status: 403 }
      );
    }

    const { data: certs, error } = await sb
      .from('certificates')
      .upsert(upserts, { onConflict: 'event_id,attendee_id' })
      .select();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    await logAudit({
      organizationId: ev.organization_id,
      eventId: ev.id,
      actorRole: admin.role,
      action: overrideReason ? 'certificate.issued_override' : 'certificate.issued',
      detail: `Issued ${certs?.length || 0} certificate(s)${overrideReason ? ` [Override: ${overrideReason}]` : ''}`,
      metadata: { count: certs?.length || 0, overrideReason: overrideReason || null, skipped },
    });

    await dispatchBranchWebhook(
      'certificate.issued',
      { eventId: ev.id, count: certs?.length || 0, serials: (certs || []).map((c) => c.serial_number) },
      ev.organization_id
    );

    await emitDomainEvent({
      organizationId: ev.organization_id,
      eventId: ev.id,
      eventType: 'certificate.issued',
      payload: {
        count: certs?.length || 0,
        serialNumber: certs?.[0]?.serial_number || null,
        serials: (certs || []).map((c) => c.serial_number),
        fullName: attendees.length === 1 ? attendees[0].full_name : `${attendees.length} attendees`,
      },
    });

    return NextResponse.json({
      certificate: certs?.[0] || null,
      certificates: certs || [],
      issued: certs?.length || 0,
      skipped: skipped.length,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Issue error' },
      { status: 500 }
    );
  }
}
