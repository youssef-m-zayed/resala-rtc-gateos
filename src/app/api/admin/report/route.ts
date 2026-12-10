import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { getAdminSessionFromRequest } from '@/lib/session';
import { resolveOrgEvent } from '@/lib/admin-helpers';

export const dynamic = 'force-dynamic';

function parseShiftHours(start?: string | null, end?: string | null): number {
  if (!start || !end) return 0;
  const m1 = String(start).match(/^(\d{1,2}):(\d{2})/);
  const m2 = String(end).match(/^(\d{1,2}):(\d{2})/);
  if (!m1 || !m2) return 0;
  const mins1 = Number(m1[1]) * 60 + Number(m1[2]);
  const mins2 = Number(m2[1]) * 60 + Number(m2[2]);
  if (mins2 <= mins1) return 0;
  return Number(((mins2 - mins1) / 60).toFixed(1));
}

export async function GET(req: NextRequest) {
  try {
    const admin = await getAdminSessionFromRequest(req);
    if (!admin) {
      return NextResponse.json({ error: 'ADMIN_SESSION_REQUIRED' }, { status: 401 });
    }

    const sb = getAdminSupabase();
    const ev = await resolveOrgEvent(sb, admin.organizationId, req.nextUrl.searchParams.get('eventId'));
    if (!ev) {
      return NextResponse.json({ error: 'EVENT_NOT_FOUND' }, { status: 404 });
    }

    const [
      { data: org },
      { data: attendees },
      { data: checkins },
      { data: certs },
      { data: members },
      { data: tasks },
      { data: budget },
      { data: incidents },
      { data: debrief },
      { data: speakers },
      { data: sponsors },
      { data: questions },
    ] = await Promise.all([
      sb.from('organizations').select('name, slug, logo_url, accent_color').eq('id', admin.organizationId).maybeSingle(),
      sb
        .from('attendees')
        .select('id, full_name, ticket_code, primary_phone, primary_email, category, major, source, volunteer_interest, ticket_sent_at, nps_score, notes')
        .eq('event_id', ev.id)
        .order('full_name', { ascending: true }),
      sb.from('checkins').select('attendee_id, gate_name, scanned_at').eq('event_id', ev.id),
      sb.from('certificates').select('attendee_id, serial_number, status').eq('event_id', ev.id),
      sb
        .from('organization_members')
        .select('id, full_name, email, role, committee, assigned_zone, shift_start, shift_end, shift_checked_in_at')
        .eq('organization_id', admin.organizationId),
      sb.from('event_tasks').select('id, committee, title, status, priority').eq('event_id', ev.id),
      sb.from('budget_items').select('*').eq('event_id', ev.id).order('category', { ascending: true }),
      sb.from('event_incidents').select('*').eq('event_id', ev.id).order('created_at', { ascending: false }),
      sb.from('debrief_notes').select('*').eq('event_id', ev.id).maybeSingle(),
      sb.from('speakers').select('id, full_name, title, organization_name, status').eq('event_id', ev.id),
      sb.from('sponsors').select('id, name, tier').eq('event_id', ev.id),
      sb.from('live_questions').select('id, status').eq('event_id', ev.id),
    ]);

    const attList = attendees || [];
    const chkList = checkins || [];
    const certList = certs || [];
    const checkedInIds = new Set(chkList.map((c) => c.attendee_id));

    const gateMap = new Map<string, number>();
    const hourMap = new Map<string, number>();
    for (const c of chkList) {
      gateMap.set(c.gate_name, (gateMap.get(c.gate_name) || 0) + 1);
      const hr = new Date(c.scanned_at).toLocaleTimeString('en-GB', { hour: '2-digit', hour12: false });
      hourMap.set(`${hr}:00`, (hourMap.get(`${hr}:00`) || 0) + 1);
    }

    const sourceMap = new Map<string, { total: number; checkedIn: number }>();
    const categoryMap = new Map<string, number>();
    const ratedAttendees: Array<{ name: string; score: number; notes: string }> = [];
    const starCounts = [0, 0, 0, 0, 0];

    for (const a of attList) {
      categoryMap.set(a.category || 'مشارك', (categoryMap.get(a.category || 'مشارك') || 0) + 1);
      const src = (a.source || 'direct').trim() || 'direct';
      const cur = sourceMap.get(src) || { total: 0, checkedIn: 0 };
      cur.total += 1;
      if (checkedInIds.has(a.id)) cur.checkedIn += 1;
      sourceMap.set(src, cur);

      if (typeof a.nps_score === 'number' && a.nps_score >= 1 && a.nps_score <= 5) {
        starCounts[a.nps_score - 1] += 1;
        ratedAttendees.push({
          name: a.full_name,
          score: a.nps_score,
          notes: a.notes || '',
        });
      }
    }

    const npsAvg =
      ratedAttendees.length > 0
        ? Number((ratedAttendees.reduce((s, r) => s + r.score, 0) / ratedAttendees.length).toFixed(2))
        : null;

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

    const incRows = incidents || [];
    const taskRows = tasks || [];
    const memberRows = (members || []).map((m) => {
      const hours = parseShiftHours(m.shift_start, m.shift_end);
      return {
        ...m,
        plannedHours: hours,
        loggedHours: m.shift_checked_in_at ? hours || 4 : 0,
      };
    });

    const volunteers = attList
      .filter((a) => a.volunteer_interest)
      .map((a) => ({
        id: a.id,
        full_name: a.full_name,
        category: a.category,
        major: a.major || '',
        phone: a.primary_phone || '',
        email: a.primary_email || '',
        checkedIn: checkedInIds.has(a.id),
      }));

    return NextResponse.json({
      generatedAt: new Date().toISOString(),
      organization: org,
      event: {
        id: ev.id,
        slug: ev.slug,
        name: ev.name,
        event_date: ev.event_date,
        event_time: ev.event_time,
        venue: ev.venue,
        capacity: ev.capacity,
        accent_color: ev.accent_color,
        logo_url: ev.logo_url,
      },
      summary: {
        totalRegistered: attList.length,
        ticketsSent: attList.filter((a) => Boolean(a.ticket_sent_at)).length,
        totalCheckedIn: chkList.length,
        attendanceRate: attList.length ? Math.round((chkList.length / attList.length) * 100) : 0,
        capacityOccupancy: Math.round((chkList.length / Math.max(1, ev.capacity || 1000)) * 100),
        certsValid: certList.filter((c) => c.status === 'valid').length,
        certsRevoked: certList.filter((c) => c.status === 'revoked').length,
        volunteersCount: volunteers.length,
        speakersCount: (speakers || []).length,
        sponsorsCount: (sponsors || []).length,
        liveQuestionsCount: (questions || []).length,
      },
      peakHours: Array.from(hourMap.entries())
        .map(([hour, count]) => ({ hour, count }))
        .sort((a, b) => a.hour.localeCompare(b.hour)),
      gateBreakdown: Array.from(gateMap.entries()).map(([gate, count]) => ({ gate, count })),
      categoryBreakdown: Array.from(categoryMap.entries()).map(([category, count]) => ({ category, count })),
      prPerformance: Array.from(sourceMap.entries())
        .map(([source, v]) => ({ source, registered: v.total, checkedIn: v.checkedIn }))
        .sort((a, b) => b.registered - a.registered),
      feedback: {
        responsesCount: ratedAttendees.length,
        averageRating: npsAvg,
        starDistribution: starCounts.map((count, i) => ({ stars: i + 1, count })),
        recentComments: ratedAttendees.filter((r) => r.notes).slice(0, 12),
      },
      budget: {
        plannedTotal,
        actualTotal,
        paidTotal,
        remaining: plannedTotal - actualTotal,
        items: budgetRows,
      },
      incidents: {
        total: incRows.length,
        resolved: incRows.filter((i) => i.status === 'resolved').length,
        open: incRows.filter((i) => i.status !== 'resolved').length,
        critical: incRows.filter((i) => i.severity === 'critical').length,
        items: incRows.slice(0, 20),
      },
      tasks: {
        total: taskRows.length,
        done: taskRows.filter((t) => t.status === 'done').length,
      },
      teamShifts: {
        totalMembers: memberRows.length,
        checkedInShifts: memberRows.filter((m) => Boolean(m.shift_checked_in_at)).length,
        totalVolunteerHours: Number(
          memberRows.reduce((s, m) => s + Number(m.loggedHours || 0), 0).toFixed(1)
        ),
        members: memberRows,
      },
      debrief: debrief || null,
      volunteers,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to compile report' },
      { status: 500 }
    );
  }
}
