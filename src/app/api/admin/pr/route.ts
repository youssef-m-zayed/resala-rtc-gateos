import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { canAccessScopedApi, getStaffSessionFromRequest } from '@/lib/session';
import { resolveOrgEvent } from '@/lib/admin-helpers';
import { logAudit } from '@/lib/realtime';

export const dynamic = 'force-dynamic';

async function authorizePr(req: NextRequest) {
  const staff = await getStaffSessionFromRequest(req);
  if (!staff) return { error: NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 }) };
  if (!canAccessScopedApi(staff.role, '/api/admin/pr')) {
    return { error: NextResponse.json({ error: 'FORBIDDEN_ROLE' }, { status: 403 }) };
  }
  return { staff };
}

async function broadcastPrChange(eventId: string, kind: string) {
  try {
    const sb = getAdminSupabase();
    const channel = sb.channel('gateos-live');
    await channel.httpSend('pr_updated', { eventId, kind, at: new Date().toISOString() });
    await sb.removeChannel(channel);
  } catch {
    // Non-fatal
  }
}

export async function GET(req: NextRequest) {
  const auth = await authorizePr(req);
  if ('error' in auth && auth.error) return auth.error;
  const { staff } = auth;

  const sb = getAdminSupabase();
  const ev = await resolveOrgEvent(sb, staff.organizationId, req.nextUrl.searchParams.get('eventId'));
  if (!ev) return NextResponse.json({ event: null, speakers: [], agenda: [], sponsors: [], prAttribution: [] });

  const [{ data: speakers }, { data: agenda }, { data: sponsors }, { data: attendeeSources }] =
    await Promise.all([
      sb
        .from('speakers')
        .select('*')
        .eq('event_id', ev.id)
        .order('created_at', { ascending: false }),
      sb
        .from('agenda_items')
        .select('*, speakers(full_name, title, organization_name, photo_url)')
        .eq('event_id', ev.id)
        .order('sort_order', { ascending: true })
        .order('start_time', { ascending: true }),
      sb
        .from('sponsors')
        .select('*')
        .eq('event_id', ev.id)
        .order('sort_order', { ascending: true }),
      sb.from('attendees').select('source').eq('event_id', ev.id),
    ]);

  const refCounts = new Map<string, number>();
  for (const row of attendeeSources || []) {
    const src = String(row.source || 'csv');
    refCounts.set(src, (refCounts.get(src) || 0) + 1);
  }

  return NextResponse.json({
    event: {
      id: ev.id,
      slug: ev.slug,
      name: ev.name,
      event_date: ev.event_date,
      event_time: ev.event_time,
      venue: ev.venue,
      accent_color: ev.accent_color,
      logo_url: ev.logo_url,
      live_announcement: ev.live_announcement || '',
      projector_show_counts: Boolean(ev.projector_show_counts),
      social_share_template: ev.social_share_template || '',
    },
    speakers: speakers || [],
    agenda: agenda || [],
    sponsors: sponsors || [],
    prAttribution: Array.from(refCounts.entries())
      .map(([source, count]) => ({ source, count }))
      .sort((a, b) => b.count - a.count),
  });
}

export async function POST(req: NextRequest) {
  try {
    const auth = await authorizePr(req);
    if ('error' in auth && auth.error) return auth.error;
    const { staff } = auth;

    const body = await req.json();
    const kind = String(body.kind || '');
    const sb = getAdminSupabase();
    const ev = await resolveOrgEvent(sb, staff.organizationId, body.eventId ? String(body.eventId) : null);
    if (!ev) return NextResponse.json({ error: 'EVENT_NOT_FOUND' }, { status: 404 });

    if (kind === 'speaker') {
      const fullName = String(body.fullName || body.full_name || '').trim();
      if (!fullName) return NextResponse.json({ error: 'SPEAKER_NAME_REQUIRED' }, { status: 400 });
      const { data, error } = await sb
        .from('speakers')
        .insert({
          organization_id: ev.organization_id,
          event_id: ev.id,
          full_name: fullName,
          title: body.title ? String(body.title).trim() : null,
          organization_name: body.organizationName ? String(body.organizationName).trim() : null,
          bio: body.bio ? String(body.bio).trim() : null,
          photo_url: body.photoUrl ? String(body.photoUrl).trim() : null,
          linkedin_url: body.linkedinUrl ? String(body.linkedinUrl).trim() : null,
          private_phone: body.privatePhone ? String(body.privatePhone).trim() : null,
          private_email: body.privateEmail ? String(body.privateEmail).trim().toLowerCase() : null,
          assigned_pr_name: body.assignedPrName ? String(body.assignedPrName).trim() : null,
          status: body.status || 'invited',
          tech_requirements: body.techRequirements ? String(body.techRequirements).trim() : null,
        })
        .select()
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      await logAudit({
        organizationId: ev.organization_id,
        eventId: ev.id,
        actorRole: staff.role,
        action: 'speaker.added',
        detail: `Added speaker ${data.full_name}`,
      });
      await broadcastPrChange(ev.id, 'speaker');
      return NextResponse.json({ speaker: data }, { status: 201 });
    }

    if (kind === 'agenda') {
      const title = String(body.title || '').trim();
      const startTime = String(body.startTime || '').trim();
      const endTime = String(body.endTime || '').trim();
      if (!title || !startTime || !endTime) {
        return NextResponse.json({ error: 'AGENDA_FIELDS_REQUIRED' }, { status: 400 });
      }
      const { data, error } = await sb
        .from('agenda_items')
        .insert({
          organization_id: ev.organization_id,
          event_id: ev.id,
          speaker_id: body.speakerId ? String(body.speakerId) : null,
          title,
          description: body.description ? String(body.description).trim() : null,
          start_time: startTime,
          end_time: endTime,
          hall: body.hall ? String(body.hall).trim() : 'القاعة الرئيسية',
          mc_name: body.mcName ? String(body.mcName).trim() : null,
          live_status: 'upcoming',
          sort_order: Number(body.sortOrder || 0),
        })
        .select()
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      await broadcastPrChange(ev.id, 'agenda');
      return NextResponse.json({ agendaItem: data }, { status: 201 });
    }

    if (kind === 'sponsor') {
      const name = String(body.name || '').trim();
      if (!name) return NextResponse.json({ error: 'SPONSOR_NAME_REQUIRED' }, { status: 400 });
      const { data, error } = await sb
        .from('sponsors')
        .insert({
          organization_id: ev.organization_id,
          event_id: ev.id,
          name,
          tier: ['platinum', 'gold', 'partner', 'media'].includes(String(body.tier))
            ? String(body.tier)
            : 'partner',
          logo_url: body.logoUrl ? String(body.logoUrl).trim() : null,
          website_url: body.websiteUrl ? String(body.websiteUrl).trim() : null,
          sort_order: Number(body.sortOrder || 0),
        })
        .select()
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      await broadcastPrChange(ev.id, 'sponsor');
      return NextResponse.json({ sponsor: data }, { status: 201 });
    }

    return NextResponse.json({ error: 'UNSUPPORTED_KIND' }, { status: 400 });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'PR create error' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await authorizePr(req);
    if ('error' in auth && auth.error) return auth.error;
    const { staff } = auth;

    const body = await req.json();
    const kind = String(body.kind || '');
    const sb = getAdminSupabase();
    const ev = await resolveOrgEvent(sb, staff.organizationId, body.eventId ? String(body.eventId) : null);
    if (!ev) return NextResponse.json({ error: 'EVENT_NOT_FOUND' }, { status: 404 });

    if (kind === 'event_broadcast') {
      const updates: Record<string, unknown> = {};
      if (body.liveAnnouncement !== undefined) {
        updates.live_announcement = body.liveAnnouncement ? String(body.liveAnnouncement).trim() : null;
      }
      if (typeof body.projectorShowCounts === 'boolean') {
        updates.projector_show_counts = body.projectorShowCounts;
      }
      if (typeof body.socialShareTemplate === 'string') {
        updates.social_share_template = body.socialShareTemplate;
      }
      const { data, error } = await sb
        .from('events')
        .update(updates)
        .eq('id', ev.id)
        .select('id, live_announcement, projector_show_counts, social_share_template')
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      await broadcastPrChange(ev.id, 'broadcast');
      return NextResponse.json({ event: data });
    }

    if (kind === 'agenda_status') {
      const id = String(body.id || '').trim();
      const liveStatus = String(body.liveStatus || 'upcoming');
      if (liveStatus === 'live') {
        // Demote any currently live session on the same event first
        await sb
          .from('agenda_items')
          .update({ live_status: 'completed' })
          .eq('event_id', ev.id)
          .eq('live_status', 'live');
      }
      const { data, error } = await sb
        .from('agenda_items')
        .update({ live_status: liveStatus })
        .eq('id', id)
        .eq('event_id', ev.id)
        .select()
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      await broadcastPrChange(ev.id, 'agenda');
      return NextResponse.json({ agendaItem: data });
    }

    if (kind === 'speaker_status') {
      const id = String(body.id || '').trim();
      const { data, error } = await sb
        .from('speakers')
        .update({ status: String(body.status || 'confirmed') })
        .eq('id', id)
        .eq('event_id', ev.id)
        .select()
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      await broadcastPrChange(ev.id, 'speaker');
      return NextResponse.json({ speaker: data });
    }

    return NextResponse.json({ error: 'UNSUPPORTED_KIND' }, { status: 400 });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'PR update error' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await authorizePr(req);
  if ('error' in auth && auth.error) return auth.error;
  const { staff } = auth;

  const kind = req.nextUrl.searchParams.get('kind');
  const id = req.nextUrl.searchParams.get('id');
  if (!id || !kind) return NextResponse.json({ error: 'kind and id required' }, { status: 400 });

  const sb = getAdminSupabase();
  const table = kind === 'speaker' ? 'speakers' : kind === 'agenda' ? 'agenda_items' : kind === 'sponsor' ? 'sponsors' : null;
  if (!table) return NextResponse.json({ error: 'Invalid kind' }, { status: 400 });

  const { error } = await sb.from(table).delete().eq('id', id).eq('organization_id', staff.organizationId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
