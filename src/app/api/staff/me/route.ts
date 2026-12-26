import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { getStaffSessionFromRequest } from '@/lib/session';
import { resolveOrgEvent } from '@/lib/admin-helpers';
import { logAudit } from '@/lib/realtime';
import { emitDomainEvent } from '@/lib/event-bus';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const staff = await getStaffSessionFromRequest(req);
    if (!staff) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });

    const sb = getAdminSupabase();
    const [{ data: org }, ev, { data: memberRow }] = await Promise.all([
      sb
        .from('organizations')
        .select('id, name, logo_url, accent_color')
        .eq('id', staff.organizationId)
        .maybeSingle(),
      resolveOrgEvent(sb, staff.organizationId, req.nextUrl.searchParams.get('eventId')),
      staff.memberId
        ? sb
            .from('organization_members')
            .select('id, email, full_name, role, committee, assigned_zone, shift_start, shift_end, shift_checked_in_at')
            .eq('id', staff.memberId)
            .maybeSingle()
        : sb
            .from('organization_members')
            .select('id, email, full_name, role, committee, assigned_zone, shift_start, shift_end, shift_checked_in_at')
            .eq('organization_id', staff.organizationId)
            .ilike('email', staff.email)
            .maybeSingle(),
    ]);

    // Wave B tables (`event_tasks`, `event_incidents`) may not exist yet during Wave A; degrade cleanly
    let myTasks: Array<Record<string, unknown>> = [];
    let recentIncidents: Array<Record<string, unknown>> = [];
    if (ev) {
      try {
        const { data: tasks, error: tErr } = await sb
          .from('event_tasks')
          .select('*')
          .eq('event_id', ev.id)
          .order('created_at', { ascending: false });
        if (!tErr && tasks) {
          myTasks = tasks.filter(
            (t) =>
              !t.owner_member_id ||
              (memberRow && t.owner_member_id === memberRow.id) ||
              (memberRow?.committee && t.committee === memberRow.committee)
          );
        }
      } catch {
        myTasks = [];
      }

      try {
        const { data: incs, error: iErr } = await sb
          .from('event_incidents')
          .select('*')
          .eq('event_id', ev.id)
          .order('created_at', { ascending: false })
          .limit(10);
        if (!iErr && incs) recentIncidents = incs;
      } catch {
        recentIncidents = [];
      }
    }

    const member = memberRow || {
      id: staff.memberId || 'session-member',
      email: staff.email,
      full_name: staff.name,
      role: staff.role,
      committee: null,
      assigned_zone: null,
      shift_start: null,
      shift_end: null,
      shift_checked_in_at: null,
    };

    const safeEvent = ev
      ? {
          id: ev.id,
          slug: ev.slug,
          name: ev.name,
          event_date: ev.event_date,
          event_time: ev.event_time,
          venue: ev.venue,
          accent_color: ev.accent_color,
          logo_url: ev.logo_url,
        }
      : null;

    return NextResponse.json({
      organization: org,
      event: safeEvent,
      liveAnnouncement: ev?.live_announcement || null,
      member,
      tasks: myTasks,
      incidents: recentIncidents,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load staff profile' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const staff = await getStaffSessionFromRequest(req);
    if (!staff) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });

    const body = await req.json();
    const action = String(body.action || '');
    const sb = getAdminSupabase();
    const ev = await resolveOrgEvent(sb, staff.organizationId, body.eventId ? String(body.eventId) : null);

    if (action === 'shift_checkin') {
      const now = new Date().toISOString();
      if (staff.memberId) {
        await sb
          .from('organization_members')
          .update({ shift_checked_in_at: now })
          .eq('id', staff.memberId)
          .eq('organization_id', staff.organizationId);
      } else {
        await sb
          .from('organization_members')
          .update({ shift_checked_in_at: now })
          .eq('organization_id', staff.organizationId)
          .ilike('email', staff.email);
      }

      await logAudit({
        organizationId: staff.organizationId,
        eventId: ev?.id || null,
        actorRole: staff.role,
        action: 'staff.shift_checked_in',
        detail: `${staff.name} (${staff.email}) confirmed shift arrival`,
      });

      await emitDomainEvent({
        organizationId: staff.organizationId,
        eventId: ev?.id || null,
        eventType: 'staff.shift_checked_in',
        payload: {
          memberId: staff.memberId || null,
          name: staff.name || staff.email,
          role: staff.role,
          checkedInAt: now,
        },
      }).catch(() => {});

      return NextResponse.json({ ok: true, shift_checked_in_at: now });
    }

    if (action === 'report_incident') {
      const description = String(body.description || '').trim();
      const zone = String(body.zone || 'عام').trim();
      const severity = ['normal', 'urgent', 'critical'].includes(String(body.severity))
        ? String(body.severity)
        : 'normal';
      if (!description) return NextResponse.json({ error: 'DESCRIPTION_REQUIRED' }, { status: 400 });

      // Insert into event_incidents if Wave B migration has run, and always record in audit_logs
      let insertedIncident = null;
      if (ev) {
        try {
          const { data } = await sb
            .from('event_incidents')
            .insert({
              organization_id: staff.organizationId,
              event_id: ev.id,
              reporter_name: staff.name || staff.email,
              zone,
              severity,
              description,
              status: 'open',
            })
            .select()
            .maybeSingle();
          insertedIncident = data;
        } catch {
          insertedIncident = null;
        }
      }

      await logAudit({
        organizationId: staff.organizationId,
        eventId: ev?.id || null,
        actorRole: staff.role,
        action: 'incident.reported',
        detail: `[${severity.toUpperCase()}] ${zone}: ${description} (by ${staff.name})`,
      });

      await emitDomainEvent({
        organizationId: staff.organizationId,
        eventId: ev?.id || null,
        eventType: 'incident.created',
        payload: {
          incidentId: insertedIncident?.id || null,
          reporterName: staff.name || staff.email,
          zone,
          severity,
          description,
        },
      });

      return NextResponse.json({ ok: true, incident: insertedIncident }, { status: 201 });
    }

    if (action === 'complete_task') {
      const taskId = String(body.taskId || '').trim();
      const nextStatus = body.status === 'done' ? 'done' : 'in_progress';
      if (!taskId) return NextResponse.json({ error: 'TASK_ID_REQUIRED' }, { status: 400 });

      const { data, error } = await sb
        .from('event_tasks')
        .update({ status: nextStatus })
        .eq('id', taskId)
        .eq('organization_id', staff.organizationId)
        .select()
        .single();

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });

      await logAudit({
        organizationId: staff.organizationId,
        eventId: data.event_id || ev?.id || null,
        actorRole: staff.role,
        action: 'task.updated',
        detail: `${staff.name} marked "${data.title}" as ${nextStatus}`,
      });

      await emitDomainEvent({
        organizationId: staff.organizationId,
        eventId: data.event_id || ev?.id || null,
        eventType: 'task.updated',
        payload: {
          taskId: data.id,
          title: data.title,
          status: nextStatus,
          updatedBy: staff.name || staff.email,
        },
      }).catch(() => {});

      return NextResponse.json({ ok: true, task: data });
    }

    return NextResponse.json({ error: 'UNSUPPORTED_ACTION' }, { status: 400 });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Staff action failed' },
      { status: 500 }
    );
  }
}
