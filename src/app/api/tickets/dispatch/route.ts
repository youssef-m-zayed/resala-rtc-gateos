import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { getAdminSessionFromRequest } from '@/lib/session';
import { resolveOrgEvent } from '@/lib/admin-helpers';
import { dispatchEmailForTarget, type DispatchTemplateType } from '@/lib/dispatch-service';
import { logAudit } from '@/lib/realtime';
import { dispatchBranchWebhook } from '@/lib/webhooks';

export async function POST(req: NextRequest) {
  try {
    const admin = await getAdminSessionFromRequest(req);
    if (!admin) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    }

    const body = await req.json();
    const {
      eventId,
      attendeeId,
      ticketCode,
      email,
      fullName,
      category,
      type = 'ticket',
      customSubject,
      customBody,
      preferredSenderId,
    } = body;

    if (!email || (!ticketCode && !attendeeId)) {
      return NextResponse.json({ error: 'MISSING_EMAIL_OR_TICKET' }, { status: 400 });
    }

    const sb = getAdminSupabase();
    const ev = await resolveOrgEvent(sb, admin.organizationId, eventId ? String(eventId) : null);
    if (!ev) {
      return NextResponse.json({ error: 'EVENT_NOT_FOUND' }, { status: 404 });
    }

    const { data: org } = await sb
      .from('organizations')
      .select('name')
      .eq('id', admin.organizationId)
      .maybeSingle();

    let attQuery = sb
      .from('attendees')
      .select('id, ticket_code, full_name, category, primary_email, emails')
      .eq('event_id', ev.id)
      .limit(1);
    attQuery = attendeeId
      ? attQuery.eq('id', String(attendeeId))
      : attQuery.eq('ticket_code', String(ticketCode));
    const { data: attRows } = await attQuery;
    const attendee = attRows?.[0] || {
      id: '',
      ticket_code: String(ticketCode),
      full_name: String(fullName || 'ضيفنا الكريم'),
      category: String(category || 'عام'),
    };

    if (!attendee.id) {
      return NextResponse.json({ error: 'ATTENDEE_NOT_FOUND' }, { status: 404 });
    }

    let cert = null;
    if (type === 'certificate') {
      const { data: certRow } = await sb
        .from('certificates')
        .select('serial_number, sha256_hash, status')
        .eq('event_id', ev.id)
        .eq('attendee_id', attendee.id)
        .maybeSingle();
      if (!certRow || certRow.status !== 'valid') {
        return NextResponse.json({ error: 'VALID_CERTIFICATE_NOT_FOUND' }, { status: 404 });
      }
      cert = certRow;
    }

    const result = await dispatchEmailForTarget({
      orgName: org?.name,
      event: ev,
      attendee,
      recipientEmail: String(email).trim().toLowerCase(),
      type: type as DispatchTemplateType,
      subjectTemplate: customSubject ? String(customSubject) : undefined,
      bodyTemplate: customBody ? String(customBody) : undefined,
      certificate: cert,
      origin: req.nextUrl.origin,
      preferredSenderId: preferredSenderId ? String(preferredSenderId) : undefined,
    });

    if (!result.ok) {
      return NextResponse.json(
        {
          error: result.error || 'DISPATCH_FAILED',
          provider: result.provider,
          attempts: result.attempts,
        },
        { status: 502 }
      );
    }

    await logAudit({
      organizationId: ev.organization_id,
      eventId: ev.id,
      actorRole: admin.role,
      action: 'ticket.dispatched',
      detail: `${type} email dispatched for ${attendee.ticket_code} to ${email} via ${result.senderLabel || result.provider}`,
    });

    await dispatchBranchWebhook(
      'ticket.dispatched',
      {
        eventId: ev.id,
        ticketCode: attendee.ticket_code,
        email,
        type,
        provider: result.provider,
        senderLabel: result.senderLabel,
      },
      ev.organization_id
    );

    return NextResponse.json({
      ok: true,
      provider: result.provider,
      senderLabel: result.senderLabel,
      messageId: result.messageId,
      ticketCode: attendee.ticket_code,
      attempts: result.attempts,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'DISPATCH_FAILED' },
      { status: 500 }
    );
  }
}
