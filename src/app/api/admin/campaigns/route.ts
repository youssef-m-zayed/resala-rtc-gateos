import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { getAdminSessionFromRequest } from '@/lib/session';
import { resolveOrgEvent } from '@/lib/admin-helpers';
import { logAudit } from '@/lib/realtime';
import type { DispatchTemplateType } from '@/lib/dispatch-service';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const admin = await getAdminSessionFromRequest(req);
    if (!admin) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });

    const eventId = req.nextUrl.searchParams.get('eventId');
    const sb = getAdminSupabase();
    const ev = await resolveOrgEvent(sb, admin.organizationId, eventId);
    if (!ev) return NextResponse.json({ campaigns: [], logs: [] });

    const [{ data: campaigns }, { data: logs }] = await Promise.all([
      sb
        .from('email_campaigns')
        .select('*')
        .eq('event_id', ev.id)
        .order('created_at', { ascending: false })
        .limit(30),
      sb
        .from('email_logs')
        .select('id, campaign_id, attendee_id, sender_id, recipient_email, subject, template_type, provider, status, error_detail, attempts, sent_at, created_at')
        .eq('event_id', ev.id)
        .order('created_at', { ascending: false })
        .limit(120),
    ]);

    return NextResponse.json({ campaigns: campaigns || [], logs: logs || [] });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load campaigns' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await getAdminSessionFromRequest(req);
    if (!admin) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });

    const body = await req.json();
    const eventId = body.eventId ? String(body.eventId) : null;
    const title = String(body.title || '').trim() || `حملة إرسال ${new Date().toLocaleDateString('ar-EG')}`;
    const templateType = String(body.templateType || 'ticket') as DispatchTemplateType;
    const audienceFilter = String(body.audienceFilter || 'pending_tickets');
    const categoryFilter = body.categoryFilter ? String(body.categoryFilter).trim() : '';
    const attendeeIds: string[] = Array.isArray(body.attendeeIds) ? body.attendeeIds.map(String) : [];
    const retryCampaignId = body.retryCampaignId ? String(body.retryCampaignId).trim() : '';
    const subjectTemplate = String(body.subjectTemplate || '').trim();
    const bodyTemplate = String(body.bodyTemplate || '').trim();

    const sb = getAdminSupabase();
    const ev = await resolveOrgEvent(sb, admin.organizationId, eventId);
    if (!ev) return NextResponse.json({ error: 'EVENT_NOT_FOUND' }, { status: 404 });

    let targetedAttendees: Array<{
      id: string;
      full_name: string;
      ticket_code: string;
      primary_email: string | null;
      emails: unknown;
      category: string;
      tags: unknown;
      ticket_sent_at: string | null;
    }> = [];

    if (audienceFilter === 'retry_failed') {
      let failedQuery = sb
        .from('email_logs')
        .select('attendee_id, recipient_email')
        .eq('event_id', ev.id)
        .eq('status', 'failed');
      if (retryCampaignId) failedQuery = failedQuery.eq('campaign_id', retryCampaignId);
      const { data: failedLogs } = await failedQuery;
      const failedIds = Array.from(new Set((failedLogs || []).map((l) => l.attendee_id).filter(Boolean))) as string[];
      if (failedIds.length > 0) {
        const { data } = await sb
          .from('attendees')
          .select('id, full_name, ticket_code, primary_email, emails, category, tags, ticket_sent_at')
          .eq('event_id', ev.id)
          .in('id', failedIds);
        targetedAttendees = data || [];
      }
    } else {
      const { data: allRows } = await sb
        .from('attendees')
        .select('id, full_name, ticket_code, primary_email, emails, category, tags, ticket_sent_at')
        .eq('event_id', ev.id)
        .order('created_at', { ascending: false })
        .limit(10000);

      let rows = allRows || [];

      if (audienceFilter === 'selected_ids' && attendeeIds.length > 0) {
        const idSet = new Set(attendeeIds);
        rows = rows.filter((a) => idSet.has(a.id));
      } else if (audienceFilter === 'pending_tickets') {
        rows = rows.filter((a) => !a.ticket_sent_at);
      } else if (audienceFilter === 'category' && categoryFilter) {
        rows = rows.filter((a) => a.category === categoryFilter);
      } else if (audienceFilter === 'volunteers') {
        rows = rows.filter((a) => Array.isArray(a.tags) && a.tags.includes('volunteer_opt_in'));
      } else if (audienceFilter === 'checked_in' || audienceFilter === 'checked_in_certs') {
        const { data: chk } = await sb.from('checkins').select('attendee_id').eq('event_id', ev.id);
        const chkSet = new Set((chk || []).map((c) => c.attendee_id));
        rows = rows.filter((a) => chkSet.has(a.id));
        if (audienceFilter === 'checked_in_certs') {
          const { data: certs } = await sb
            .from('certificates')
            .select('attendee_id, status')
            .eq('event_id', ev.id)
            .eq('status', 'valid');
          const certSet = new Set((certs || []).map((c) => c.attendee_id));
          rows = rows.filter((a) => certSet.has(a.id));
        }
      }

      targetedAttendees = rows;
    }

    if (!targetedAttendees.length) {
      return NextResponse.json(
        { error: 'NO_MATCHING_ATTENDEES_FOR_CAMPAIGN' },
        { status: 400 }
      );
    }

    const resolvedSubject =
      subjectTemplate ||
      ev.email_subject_template ||
      'تذكرتك الرسمية: {{event}} — {{code}}';
    const resolvedBody =
      bodyTemplate ||
      ev.email_body_template ||
      'أهلاً {{name}}، تم تأكيد تسجيلك في {{event}} بتاريخ {{date}} في {{venue}}.';

    const { data: campaign, error: campErr } = await sb
      .from('email_campaigns')
      .insert({
        organization_id: ev.organization_id,
        event_id: ev.id,
        title,
        template_type: templateType,
        audience_filter: audienceFilter,
        routing_strategy: ev.email_routing_strategy || 'round_robin',
        subject_template: resolvedSubject,
        body_template: resolvedBody,
        total_targeted: targetedAttendees.length,
        sent_count: 0,
        failed_count: 0,
        skipped_count: 0,
        status: 'queued',
        created_by: admin.email,
      })
      .select()
      .single();

    if (campErr || !campaign) {
      return NextResponse.json({ error: campErr?.message || 'Failed to create campaign' }, { status: 500 });
    }

    const logRows: Array<Record<string, unknown>> = [];
    let queuedCount = 0;
    let skippedCount = 0;

    for (const att of targetedAttendees) {
      const emailList = Array.isArray(att.emails) ? att.emails.map(String) : [];
      const email = (att.primary_email || emailList[0] || '').trim().toLowerCase();
      if (!email || !email.includes('@')) {
        skippedCount++;
        logRows.push({
          organization_id: ev.organization_id,
          event_id: ev.id,
          campaign_id: campaign.id,
          attendee_id: att.id,
          recipient_email: '—',
          subject: resolvedSubject,
          template_type: templateType,
          provider: 'none',
          status: 'skipped',
          error_detail: 'NO_EMAIL_ON_FILE',
          attempts: 0,
        });
      } else {
        queuedCount++;
        logRows.push({
          organization_id: ev.organization_id,
          event_id: ev.id,
          campaign_id: campaign.id,
          attendee_id: att.id,
          recipient_email: email,
          subject: resolvedSubject,
          template_type: templateType,
          provider: 'none',
          status: 'queued',
          attempts: 0,
        });
      }
    }

    for (let i = 0; i < logRows.length; i += 250) {
      await sb.from('email_logs').insert(logRows.slice(i, i + 250));
    }

    const finalInitialStatus = queuedCount === 0 ? 'completed' : 'queued';
    const { data: updatedCampaign } = await sb
      .from('email_campaigns')
      .update({
        skipped_count: skippedCount,
        status: finalInitialStatus,
        completed_at: queuedCount === 0 ? new Date().toISOString() : null,
      })
      .eq('id', campaign.id)
      .select()
      .single();

    await logAudit({
      organizationId: ev.organization_id,
      eventId: ev.id,
      actorRole: admin.role,
      action: 'email_campaign.created',
      detail: `Created bulk campaign "${title}" (${queuedCount} queued, ${skippedCount} skipped without email)`,
      metadata: { campaignId: campaign.id, queuedCount, skippedCount, templateType, audienceFilter },
    });

    return NextResponse.json(
      {
        campaign: updatedCampaign || campaign,
        queuedCount,
        skippedCount,
        totalTargeted: targetedAttendees.length,
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Campaign creation failed' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await getAdminSessionFromRequest(req);
    if (!admin) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });

    const { campaignId, status } = await req.json();
    if (!campaignId || !['paused', 'running', 'cancelled'].includes(String(status))) {
      return NextResponse.json({ error: 'INVALID_CAMPAIGN_PATCH' }, { status: 400 });
    }

    const sb = getAdminSupabase();
    if (status === 'cancelled') {
      await sb
        .from('email_logs')
        .update({ status: 'skipped', error_detail: 'CANCELLED_BY_ADMIN' })
        .eq('campaign_id', String(campaignId))
        .eq('status', 'queued');
    }

    const { data, error } = await sb
      .from('email_campaigns')
      .update({
        status: String(status),
        completed_at: status === 'cancelled' ? new Date().toISOString() : null,
      })
      .eq('id', String(campaignId))
      .eq('organization_id', admin.organizationId)
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ campaign: data });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Update failed' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const admin = await getAdminSessionFromRequest(req);
    if (!admin) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });

    const id = req.nextUrl.searchParams.get('id');
    if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });

    const sb = getAdminSupabase();
    const { error } = await sb
      .from('email_campaigns')
      .delete()
      .eq('id', id)
      .eq('organization_id', admin.organizationId);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Delete failed' },
      { status: 500 }
    );
  }
}
