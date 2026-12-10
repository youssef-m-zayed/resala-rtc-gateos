import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { getAdminSessionFromRequest } from '@/lib/session';
import { dispatchEmailForTarget } from '@/lib/dispatch-service';
import { logAudit } from '@/lib/realtime';
import { processOutboxBatch } from '@/lib/event-bus';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  return handleRemindersCron(req);
}

export async function POST(req: NextRequest) {
  return handleRemindersCron(req);
}

async function handleRemindersCron(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization') || '';
    const cronSecret = process.env.CRON_SECRET || '';
    const isCronAuthorized = Boolean(cronSecret && authHeader === `Bearer ${cronSecret}`);
    const adminSession = await getAdminSessionFromRequest(req);

    if (!isCronAuthorized && !adminSession) {
      return NextResponse.json({ error: 'CRON_OR_ADMIN_AUTH_REQUIRED' }, { status: 401 });
    }

    const sb = getAdminSupabase();
    const today = new Date();
    const minDate = today.toISOString().slice(0, 10);
    const tomorrow = new Date(today.getTime() + 36 * 60 * 60 * 1000).toISOString().slice(0, 10);

    let eventsQ = sb
      .from('events')
      .select('*, organizations(name)')
      .eq('status', 'active')
      .gte('event_date', minDate)
      .lte('event_date', tomorrow);

    if (adminSession) {
      eventsQ = eventsQ.eq('organization_id', adminSession.organizationId);
    }

    const { data: upcomingEvents } = await eventsQ;
    const events = upcomingEvents || [];

    let sentCount = 0;
    let failedCount = 0;
    const origin = req.nextUrl.origin;

    for (const ev of events) {
      const org = Array.isArray(ev.organizations) ? ev.organizations[0] : ev.organizations;
      const { data: candidates } = await sb
        .from('attendees')
        .select('id, ticket_code, full_name, category, primary_email, emails, tags')
        .eq('event_id', ev.id)
        .is('reminder_24h_sent_at', null)
        .not('primary_email', 'is', null)
        .limit(40);

      for (const att of candidates || []) {
        const tags = Array.isArray(att.tags) ? att.tags.map(String) : [];
        if (tags.includes('waitlist')) continue;
        if (!att.primary_email || !att.primary_email.includes('@')) continue;

        const res = await dispatchEmailForTarget({
          orgName: org?.name,
          event: ev,
          attendee: att,
          recipientEmail: att.primary_email,
          type: 'announcement',
          subjectTemplate: 'تذكير بموعد فعالية {{event}} — {{code}}',
          bodyTemplate:
            'أهلاً {{name}}، نذكرك بموعد انعقاد {{event}} بتاريخ {{date}} الساعة {{time}} في {{venue}}. احتفظ بكود الـ QR المرفق عند الدخول.',
          origin,
        });

        if (res.ok) {
          sentCount++;
          await sb
            .from('attendees')
            .update({ reminder_24h_sent_at: new Date().toISOString() })
            .eq('id', att.id);
        } else {
          failedCount++;
        }
      }

      if (sentCount > 0 || failedCount > 0) {
        await logAudit({
          organizationId: ev.organization_id,
          eventId: ev.id,
          actorRole: isCronAuthorized ? 'vercel_cron' : adminSession?.role || 'admin',
          action: 'cron.reminders_24h',
          detail: `Dispatched ${sentCount} 24h reminders (${failedCount} failed)`,
        });
      }
    }

    const outbox = await processOutboxBatch({
      organizationId: adminSession ? adminSession.organizationId : undefined,
      limit: 25,
    }).catch(() => null);

    return NextResponse.json({
      ok: true,
      eventsChecked: events.length,
      sentCount,
      failedCount,
      outbox,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Reminders cron error' },
      { status: 500 }
    );
  }
}
