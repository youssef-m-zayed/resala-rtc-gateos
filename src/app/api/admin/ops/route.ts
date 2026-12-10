import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { canAccessScopedApi, getStaffSessionFromRequest } from '@/lib/session';
import { resolveOrgEvent } from '@/lib/admin-helpers';
import { logAudit } from '@/lib/realtime';
import { emitDomainEvent } from '@/lib/event-bus';

export const dynamic = 'force-dynamic';

async function authorizeOps(req: NextRequest) {
  const staff = await getStaffSessionFromRequest(req);
  if (!staff) return { error: NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 }) };
  if (!canAccessScopedApi(staff.role, '/api/admin/ops')) {
    return { error: NextResponse.json({ error: 'FORBIDDEN_ROLE' }, { status: 403 }) };
  }
  return { staff };
}

export async function GET(req: NextRequest) {
  const auth = await authorizeOps(req);
  if ('error' in auth && auth.error) return auth.error;
  const { staff } = auth;

  const sb = getAdminSupabase();
  const ev = await resolveOrgEvent(sb, staff.organizationId, req.nextUrl.searchParams.get('eventId'));
  if (!ev) {
    return NextResponse.json({
      event: null,
      tasks: [],
      budget: [],
      budgetSummary: { plannedTotal: 0, actualTotal: 0, paidTotal: 0, remaining: 0 },
      incidents: [],
      debrief: null,
      shifts: [],
    });
  }

  const [{ data: tasks }, { data: budget }, { data: incidents }, { data: debrief }, { data: shifts }] =
    await Promise.all([
      sb
        .from('event_tasks')
        .select('*')
        .eq('event_id', ev.id)
        .order('created_at', { ascending: false }),
      sb
        .from('budget_items')
        .select('*')
        .eq('event_id', ev.id)
        .order('created_at', { ascending: false }),
      sb
        .from('event_incidents')
        .select('*')
        .eq('event_id', ev.id)
        .order('created_at', { ascending: false }),
      sb.from('debrief_notes').select('*').eq('event_id', ev.id).maybeSingle(),
      sb
        .from('organization_members')
        .select('id, full_name, email, role, committee, assigned_zone, shift_start, shift_end, shift_checked_in_at')
        .eq('organization_id', staff.organizationId)
        .order('created_at', { ascending: false }),
    ]);

  const budgetRows = budget || [];
  const plannedTotal = budgetRows
    .filter((b) => b.status !== 'cancelled')
    .reduce((acc, b) => acc + Number(b.planned_amount || 0), 0);
  const actualTotal = budgetRows
    .filter((b) => b.status !== 'cancelled')
    .reduce((acc, b) => acc + Number(b.actual_amount || 0), 0);
  const paidTotal = budgetRows
    .filter((b) => b.status === 'paid')
    .reduce((acc, b) => acc + Number(b.actual_amount || 0), 0);

  return NextResponse.json({
    event: {
      id: ev.id,
      slug: ev.slug,
      name: ev.name,
      event_date: ev.event_date,
      venue: ev.venue,
    },
    tasks: tasks || [],
    budget: budgetRows,
    budgetSummary: {
      plannedTotal,
      actualTotal,
      paidTotal,
      remaining: plannedTotal - actualTotal,
    },
    incidents: incidents || [],
    debrief: debrief || null,
    shifts: shifts || [],
  });
}

export async function POST(req: NextRequest) {
  const auth = await authorizeOps(req);
  if ('error' in auth && auth.error) return auth.error;
  const { staff } = auth;

  try {
    const body = await req.json();
    const kind = String(body.kind || '').trim();
    const sb = getAdminSupabase();
    const ev = await resolveOrgEvent(sb, staff.organizationId, body.eventId);
    if (!ev) return NextResponse.json({ error: 'EVENT_NOT_FOUND' }, { status: 404 });

    if (kind === 'task') {
      const title = String(body.title || '').trim();
      if (!title) return NextResponse.json({ error: 'TASK_TITLE_REQUIRED' }, { status: 400 });

      let ownerName = body.ownerName ? String(body.ownerName).trim() : null;
      const ownerMemberId = body.ownerMemberId ? String(body.ownerMemberId).trim() : null;
      if (ownerMemberId && !ownerName) {
        const { data: mem } = await sb
          .from('organization_members')
          .select('full_name, email')
          .eq('id', ownerMemberId)
          .maybeSingle();
        if (mem) ownerName = mem.full_name || mem.email;
      }

      const { data, error } = await sb
        .from('event_tasks')
        .insert({
          organization_id: ev.organization_id,
          event_id: ev.id,
          committee: String(body.committee || 'عام').trim(),
          title,
          owner_member_id: ownerMemberId,
          owner_name: ownerName,
          due_at: body.dueAt ? String(body.dueAt).trim() : null,
          priority: ['low', 'normal', 'high', 'urgent'].includes(String(body.priority))
            ? String(body.priority)
            : 'normal',
          status: 'todo',
        })
        .select()
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      await logAudit({
        organizationId: ev.organization_id,
        eventId: ev.id,
        actorRole: staff.role,
        action: 'ops.task_created',
        detail: `Task [${data.committee}]: ${data.title}`,
      });
      return NextResponse.json({ task: data }, { status: 201 });
    }

    if (kind === 'budget') {
      const itemName = String(body.itemName || '').trim();
      if (!itemName) return NextResponse.json({ error: 'ITEM_NAME_REQUIRED' }, { status: 400 });

      const { data, error } = await sb
        .from('budget_items')
        .insert({
          organization_id: ev.organization_id,
          event_id: ev.id,
          category: String(body.category || 'لوجستيات').trim(),
          item_name: itemName,
          vendor_name: body.vendorName ? String(body.vendorName).trim() : null,
          vendor_phone: body.vendorPhone ? String(body.vendorPhone).trim() : null,
          planned_amount: Number(body.plannedAmount || 0),
          actual_amount: Number(body.actualAmount || 0),
          status: ['planned', 'approved', 'paid', 'cancelled'].includes(String(body.status))
            ? String(body.status)
            : 'planned',
        })
        .select()
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      await logAudit({
        organizationId: ev.organization_id,
        eventId: ev.id,
        actorRole: staff.role,
        action: 'ops.budget_added',
        detail: `Budget item ${data.item_name} (planned: ${data.planned_amount})`,
      });
      return NextResponse.json({ item: data }, { status: 201 });
    }

    if (kind === 'incident') {
      const description = String(body.description || '').trim();
      if (!description) return NextResponse.json({ error: 'INCIDENT_DESCRIPTION_REQUIRED' }, { status: 400 });

      const { data, error } = await sb
        .from('event_incidents')
        .insert({
          organization_id: ev.organization_id,
          event_id: ev.id,
          reporter_name: String(body.reporterName || staff.name || staff.email).trim(),
          zone: String(body.zone || 'القاعة الرئيسية').trim(),
          severity: ['normal', 'urgent', 'critical'].includes(String(body.severity))
            ? String(body.severity)
            : 'normal',
          description,
          assigned_to: body.assignedTo ? String(body.assignedTo).trim() : null,
          status: 'open',
        })
        .select()
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      await logAudit({
        organizationId: ev.organization_id,
        eventId: ev.id,
        actorRole: staff.role,
        action: 'ops.incident_logged',
        detail: `[${data.severity.toUpperCase()}] ${data.zone}: ${data.description}`,
      });
      await emitDomainEvent({
        organizationId: ev.organization_id,
        eventId: ev.id,
        eventType: 'incident.created',
        payload: {
          incidentId: data.id,
          reporterName: data.reporter_name,
          zone: data.zone,
          severity: data.severity,
          description: data.description,
        },
      });
      return NextResponse.json({ incident: data }, { status: 201 });
    }

    if (kind === 'debrief') {
      const { data, error } = await sb
        .from('debrief_notes')
        .upsert(
          {
            organization_id: ev.organization_id,
            event_id: ev.id,
            went_well: body.wentWell ? String(body.wentWell).trim() : null,
            to_improve: body.toImprove ? String(body.toImprove).trim() : null,
            action_items: body.actionItems ? String(body.actionItems).trim() : null,
            author_name: staff.name || staff.email,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'event_id' }
        )
        .select()
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ debrief: data });
    }

    return NextResponse.json({ error: 'UNSUPPORTED_KIND' }, { status: 400 });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Operations update error' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await authorizeOps(req);
  if ('error' in auth && auth.error) return auth.error;
  const { staff } = auth;

  try {
    const body = await req.json();
    const kind = String(body.kind || '').trim();
    const id = String(body.id || '').trim();
    if (!id || !kind) return NextResponse.json({ error: 'kind and id required' }, { status: 400 });

    const sb = getAdminSupabase();

    if (kind === 'task') {
      const updates: Record<string, unknown> = {};
      if (body.status) updates.status = String(body.status);
      if (body.priority) updates.priority = String(body.priority);
      if (body.ownerName !== undefined) updates.owner_name = body.ownerName ? String(body.ownerName) : null;
      const { data, error } = await sb
        .from('event_tasks')
        .update(updates)
        .eq('id', id)
        .eq('organization_id', staff.organizationId)
        .select()
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ task: data });
    }

    if (kind === 'budget') {
      const updates: Record<string, unknown> = {};
      if (body.status) updates.status = String(body.status);
      if (body.actualAmount !== undefined) updates.actual_amount = Number(body.actualAmount || 0);
      if (body.plannedAmount !== undefined) updates.planned_amount = Number(body.plannedAmount || 0);
      const { data, error } = await sb
        .from('budget_items')
        .update(updates)
        .eq('id', id)
        .eq('organization_id', staff.organizationId)
        .select()
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ item: data });
    }

    if (kind === 'incident') {
      const nextStatus = String(body.status || 'in_progress');
      const updates: Record<string, unknown> = {
        status: nextStatus,
        resolved_at: nextStatus === 'resolved' ? new Date().toISOString() : null,
      };
      if (body.assignedTo !== undefined) {
        updates.assigned_to = body.assignedTo ? String(body.assignedTo).trim() : null;
      }
      const { data, error } = await sb
        .from('event_incidents')
        .update(updates)
        .eq('id', id)
        .eq('organization_id', staff.organizationId)
        .select()
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ incident: data });
    }

    return NextResponse.json({ error: 'UNSUPPORTED_KIND' }, { status: 400 });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Operations patch error' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await authorizeOps(req);
  if ('error' in auth && auth.error) return auth.error;
  const { staff } = auth;

  const kind = req.nextUrl.searchParams.get('kind');
  const id = req.nextUrl.searchParams.get('id');
  if (!id || !kind) return NextResponse.json({ error: 'kind and id required' }, { status: 400 });

  const table =
    kind === 'task'
      ? 'event_tasks'
      : kind === 'budget'
        ? 'budget_items'
        : kind === 'incident'
          ? 'event_incidents'
          : null;
  if (!table) return NextResponse.json({ error: 'Invalid kind' }, { status: 400 });

  const sb = getAdminSupabase();
  const { error } = await sb.from(table).delete().eq('id', id).eq('organization_id', staff.organizationId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
