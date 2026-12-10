import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { getGateOrAdminFromRequest } from '@/lib/session';
import { resolveOrgEvent, resolvePublicEvent } from '@/lib/admin-helpers';
import { verifyTicketToken } from '@/lib/crypto';
import { computeSessionStatsAndHours } from '@/lib/sessions-cme';
import { dispatchBranchWebhook } from '@/lib/webhooks';
import { logAudit } from '@/lib/realtime';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const session = await getGateOrAdminFromRequest(req);
  if (!session) return NextResponse.json({ error: 'GATE_AUTH_REQUIRED' }, { status: 401 });

  const eventIdParam =
    req.nextUrl.searchParams.get('eventId') ||
    (session.type === 'gate' ? session.eventId : null);

  const sb = getAdminSupabase();
  const ev =
    session.type === 'admin'
      ? await resolveOrgEvent(sb, session.organizationId, eventIdParam)
      : await resolvePublicEvent(sb, eventIdParam);
  if (!ev) return NextResponse.json({ event: null, sessions: [], recent: [] });

  const [{ data: agenda }, { data: logs }, { data: recent }] = await Promise.all([
    sb
      .from('agenda_items')
      .select('id, title, start_time, end_time, hall, live_status')
      .eq('event_id', ev.id)
      .order('sort_order', { ascending: true })
      .order('start_time', { ascending: true }),
    sb
      .from('session_checkins')
      .select('attendee_id, agenda_item_id, direction, scanned_at')
      .eq('event_id', ev.id),
    sb
      .from('session_checkins')
      .select('id, agenda_item_id, direction, gate_name, scanned_at, attendees(full_name, ticket_code), agenda_items(title)')
      .eq('event_id', ev.id)
      .order('scanned_at', { ascending: false })
      .limit(15),
  ]);

  const { bySession } = computeSessionStatsAndHours(logs || [], agenda || []);
  const sessions = (agenda || []).map((a) => ({
    ...a,
    insideCount: bySession.get(a.id)?.insideCount || 0,
    totalEntered: bySession.get(a.id)?.totalEntered || 0,
  }));

  return NextResponse.json({
    event: { id: ev.id, name: ev.name },
    sessions,
    recent: recent || [],
  });
}

export async function POST(req: NextRequest) {
  const session = await getGateOrAdminFromRequest(req);
  if (!session) return NextResponse.json({ error: 'GATE_AUTH_REQUIRED' }, { status: 401 });

  try {
    const body = await req.json();
    const rawToken = String(body.qrToken || body.ticketCode || '').trim();
    const agendaItemId = String(body.agendaItemId || '').trim();
    const direction = body.direction === 'out' ? 'out' : 'in';
    const gateName = String(body.gateName || (session.type === 'gate' ? session.gateName : 'Workshop Door')).trim();

    if (!rawToken || !agendaItemId) {
      return NextResponse.json({ error: 'MISSING_SESSION_OR_QR' }, { status: 400 });
    }

    const sb = getAdminSupabase();
    const eventIdParam =
      String(body.eventId || '').trim() ||
      (session.type === 'gate' ? session.eventId : '');
    const ev = await resolvePublicEvent(sb, eventIdParam || null);
    if (!ev) return NextResponse.json({ error: 'EVENT_NOT_FOUND' }, { status: 404 });

    let ticketCode = rawToken.toUpperCase();
    if (rawToken.startsWith('RTC1|')) {
      const check = verifyTicketToken(ev.hmac_secret, ev.id, rawToken);
      if (!check.ok) {
        return NextResponse.json({ error: check.reason }, { status: 403 });
      }
      ticketCode = check.ticketCode;
    }

    const [{ data: agendaItem }, { data: attendee }] = await Promise.all([
      sb
        .from('agenda_items')
        .select('id, title, start_time, end_time, hall')
        .eq('id', agendaItemId)
        .eq('event_id', ev.id)
        .maybeSingle(),
      sb
        .from('attendees')
        .select('id, full_name, ticket_code, category, tier_id')
        .eq('event_id', ev.id)
        .ilike('ticket_code', ticketCode)
        .maybeSingle(),
    ]);

    if (!agendaItem) return NextResponse.json({ error: 'SESSION_NOT_FOUND' }, { status: 404 });
    if (!attendee) return NextResponse.json({ error: 'TICKET_NOT_FOUND' }, { status: 404 });

    // Tier workshop access check on IN scans
    if (direction === 'in' && attendee.tier_id) {
      const { data: tier } = await sb
        .from('ticket_tiers')
        .select('id, name, allowed_sessions')
        .eq('id', attendee.tier_id)
        .maybeSingle();

      const allowed = Array.isArray(tier?.allowed_sessions) ? tier.allowed_sessions.map(String) : [];
      if (allowed.length > 0 && !allowed.includes(agendaItemId)) {
        return NextResponse.json(
          {
            error: `باقة التذكرة (${tier?.name}) غير مصرح لها بدخول ورشة: ${agendaItem.title}`,
            code: 'TIER_NOT_ALLOWED',
            attendee,
          },
          { status: 403 }
        );
      }
    }

    const { data: inserted, error: insErr } = await sb
      .from('session_checkins')
      .insert({
        organization_id: ev.organization_id,
        event_id: ev.id,
        agenda_item_id: agendaItem.id,
        attendee_id: attendee.id,
        direction,
        gate_name: gateName,
        scanned_by: session.role,
      })
      .select()
      .single();

    if (insErr) return NextResponse.json({ error: insErr.message }, { status: 500 });

    const { data: sessLogs } = await sb
      .from('session_checkins')
      .select('attendee_id, agenda_item_id, direction, scanned_at')
      .eq('event_id', ev.id)
      .eq('agenda_item_id', agendaItem.id);

    const { bySession } = computeSessionStatsAndHours(sessLogs || [], [agendaItem]);
    const stats = bySession.get(agendaItem.id) || { insideCount: 0, totalEntered: 0 };

    await logAudit({
      organizationId: ev.organization_id,
      eventId: ev.id,
      actorRole: session.role,
      action: `session.${direction}`,
      detail: `${attendee.full_name} (${attendee.ticket_code}) scanned ${direction.toUpperCase()} for "${agendaItem.title}"`,
    });

    await dispatchBranchWebhook(
      'session.checked_in',
      {
        eventId: ev.id,
        agendaItemId: agendaItem.id,
        sessionTitle: agendaItem.title,
        direction,
        ticketCode: attendee.ticket_code,
        fullName: attendee.full_name,
        insideCount: stats.insideCount,
      },
      ev.organization_id
    );

    return NextResponse.json({
      ok: true,
      direction,
      checkin: inserted,
      attendee,
      sessionTitle: agendaItem.title,
      insideCount: stats.insideCount,
      totalEntered: stats.totalEntered,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Session scan failed' },
      { status: 500 }
    );
  }
}
