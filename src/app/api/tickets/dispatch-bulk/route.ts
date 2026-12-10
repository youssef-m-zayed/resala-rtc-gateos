import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { getAdminSessionFromRequest } from '@/lib/session';
import {
  dispatchEmailForTarget,
  type DispatchAttendeeRow,
  type DispatchCertificateRow,
  type DispatchTemplateType,
} from '@/lib/dispatch-service';
import { logAudit } from '@/lib/realtime';
import { dispatchBranchWebhook } from '@/lib/webhooks';

export async function POST(req: NextRequest) {
  try {
    const admin = await getAdminSessionFromRequest(req);
    if (!admin) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });

    const body = await req.json();
    const campaignId = String(body.campaignId || '').trim();
    const batchSize = Math.min(20, Math.max(1, Number(body.batchSize || 10)));

    if (!campaignId) {
      return NextResponse.json({ error: 'CAMPAIGN_ID_REQUIRED' }, { status: 400 });
    }

    const sb = getAdminSupabase();
    const { data: campaign, error: campErr } = await sb
      .from('email_campaigns')
      .select('*')
      .eq('id', campaignId)
      .eq('organization_id', admin.organizationId)
      .single();

    if (campErr || !campaign) {
      return NextResponse.json({ error: 'CAMPAIGN_NOT_FOUND' }, { status: 404 });
    }

    if (campaign.status === 'paused' || campaign.status === 'cancelled') {
      return NextResponse.json({ campaign, remainingCount: 0, chunkProcessed: 0, paused: true });
    }

    const [{ data: ev }, { data: org }] = await Promise.all([
      sb.from('events').select('*').eq('id', campaign.event_id).single(),
      sb.from('organizations').select('name').eq('id', campaign.organization_id).maybeSingle(),
    ]);
    if (!ev) {
      return NextResponse.json({ error: 'EVENT_NOT_FOUND' }, { status: 404 });
    }

    if (campaign.status === 'queued') {
      await sb
        .from('email_campaigns')
        .update({ status: 'running', started_at: new Date().toISOString() })
        .eq('id', campaign.id);
    }

    const { data: queuedLogs } = await sb
      .from('email_logs')
      .select('id, attendee_id, recipient_email, attempts')
      .eq('campaign_id', campaign.id)
      .eq('status', 'queued')
      .order('created_at', { ascending: true })
      .limit(batchSize);

    const queue = queuedLogs || [];
    if (queue.length === 0) {
      const [{ count: sentCount }, { count: failedCount }, { count: skippedCount }] = await Promise.all([
        sb.from('email_logs').select('id', { count: 'exact', head: true }).eq('campaign_id', campaign.id).eq('status', 'sent'),
        sb.from('email_logs').select('id', { count: 'exact', head: true }).eq('campaign_id', campaign.id).eq('status', 'failed'),
        sb.from('email_logs').select('id', { count: 'exact', head: true }).eq('campaign_id', campaign.id).eq('status', 'skipped'),
      ]);

      const { data: doneCamp } = await sb
        .from('email_campaigns')
        .update({
          status: 'completed',
          sent_count: sentCount || 0,
          failed_count: failedCount || 0,
          skipped_count: skippedCount || 0,
          completed_at: new Date().toISOString(),
        })
        .eq('id', campaign.id)
        .select()
        .single();

      return NextResponse.json({
        campaign: doneCamp || campaign,
        remainingCount: 0,
        chunkProcessed: 0,
        chunkSent: 0,
        chunkFailed: 0,
        recentResults: [],
      });
    }

    const attendeeIds = Array.from(new Set(queue.map((q) => q.attendee_id).filter(Boolean))) as string[];
    const [{ data: attRows }, { data: certRows }] = await Promise.all([
      sb
        .from('attendees')
        .select('id, ticket_code, full_name, category, primary_email, emails')
        .in('id', attendeeIds),
      campaign.template_type === 'certificate'
        ? sb
            .from('certificates')
            .select('attendee_id, serial_number, sha256_hash, status')
            .eq('event_id', ev.id)
            .in('attendee_id', attendeeIds)
        : Promise.resolve({ data: [] as Array<{ attendee_id: string; serial_number: string; sha256_hash: string; status: string }> }),
    ]);

    const attMap = new Map<string, DispatchAttendeeRow>((attRows || []).map((a) => [a.id, a]));
    const certMap = new Map<string, DispatchCertificateRow>(
      (certRows || [])
        .filter((c) => c.status === 'valid')
        .map((c) => [c.attendee_id, { serial_number: c.serial_number, sha256_hash: c.sha256_hash }])
    );

    let chunkSent = 0;
    let chunkFailed = 0;
    const recentResults: Array<{ email: string; ok: boolean; provider: string; error?: string }> = [];

    // Process chunk with small bounded concurrency (2) to keep SMTP/Gmail healthy
    for (let i = 0; i < queue.length; i += 2) {
      const pair = queue.slice(i, i + 2);
      await Promise.all(
        pair.map(async (item) => {
          const att = item.attendee_id ? attMap.get(item.attendee_id) : undefined;
          if (!att) {
            await sb
              .from('email_logs')
              .update({ status: 'skipped', error_detail: 'ATTENDEE_NOT_FOUND' })
              .eq('id', item.id);
            return;
          }
          const cert = certMap.get(att.id) || null;
          if (campaign.template_type === 'certificate' && !cert) {
            await sb
              .from('email_logs')
              .update({ status: 'skipped', error_detail: 'CERTIFICATE_NOT_ISSUED' })
              .eq('id', item.id);
            return;
          }

          const r = await dispatchEmailForTarget({
            orgName: org?.name,
            event: ev,
            attendee: att,
            recipientEmail: item.recipient_email,
            type: campaign.template_type as DispatchTemplateType,
            subjectTemplate: campaign.subject_template,
            bodyTemplate: campaign.body_template,
            certificate: cert,
            origin: req.nextUrl.origin,
            existingLogId: item.id,
            campaignId: campaign.id,
            currentAttempts: item.attempts || 0,
          });

          if (r.ok) chunkSent++;
          else chunkFailed++;

          recentResults.push({
            email: item.recipient_email,
            ok: r.ok,
            provider: r.senderLabel || r.provider,
            error: r.error,
          });
        })
      );
    }

    const [
      { count: remainingCount },
      { count: sentCount },
      { count: failedCount },
      { count: skippedCount },
    ] = await Promise.all([
      sb.from('email_logs').select('id', { count: 'exact', head: true }).eq('campaign_id', campaign.id).eq('status', 'queued'),
      sb.from('email_logs').select('id', { count: 'exact', head: true }).eq('campaign_id', campaign.id).eq('status', 'sent'),
      sb.from('email_logs').select('id', { count: 'exact', head: true }).eq('campaign_id', campaign.id).eq('status', 'failed'),
      sb.from('email_logs').select('id', { count: 'exact', head: true }).eq('campaign_id', campaign.id).eq('status', 'skipped'),
    ]);

    const finished = (remainingCount || 0) === 0;
    const finalStatus = finished
      ? (sentCount || 0) === 0 && (failedCount || 0) > 0
        ? 'failed'
        : 'completed'
      : 'running';

    const { data: updatedCampaign } = await sb
      .from('email_campaigns')
      .update({
        status: finalStatus,
        sent_count: sentCount || 0,
        failed_count: failedCount || 0,
        skipped_count: skippedCount || 0,
        completed_at: finished ? new Date().toISOString() : null,
      })
      .eq('id', campaign.id)
      .select()
      .single();

    if (finished) {
      await logAudit({
        organizationId: ev.organization_id,
        eventId: ev.id,
        actorRole: admin.role,
        action: 'email_campaign.completed',
        detail: `Campaign "${campaign.title}" finished: ${sentCount || 0} sent, ${failedCount || 0} failed, ${skippedCount || 0} skipped`,
      });
      await dispatchBranchWebhook(
        'ticket.dispatched',
        {
          campaignId: campaign.id,
          eventId: ev.id,
          bulk: true,
          sent: sentCount || 0,
          failed: failedCount || 0,
        },
        ev.organization_id
      );
    }

    return NextResponse.json({
      campaign: updatedCampaign || campaign,
      remainingCount: remainingCount || 0,
      chunkProcessed: queue.length,
      chunkSent,
      chunkFailed,
      recentResults,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Bulk dispatch chunk error' },
      { status: 500 }
    );
  }
}
