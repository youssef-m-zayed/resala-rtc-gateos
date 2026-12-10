import { NextRequest, NextResponse } from 'next/server';
import QRCode from 'qrcode';
import { getAdminSupabase } from '@/lib/supabase';
import { resolveOrganizationBySlugOrDomain, resolvePublicEvent } from '@/lib/admin-helpers';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const eventRef = req.nextUrl.searchParams.get('event') || req.nextUrl.searchParams.get('eventId');
    const orgParam = req.nextUrl.searchParams.get('org');
    const sb = getAdminSupabase();
    let resolvedOrgSlug = orgParam;
    if (!resolvedOrgSlug) {
      const hostOrg = await resolveOrganizationBySlugOrDomain(sb, { host: req.headers.get('host') });
      if (hostOrg) resolvedOrgSlug = hostOrg.slug;
    }
    const ev = await resolvePublicEvent(sb, eventRef, resolvedOrgSlug);

    if (!ev) {
      return NextResponse.json({
        event: null,
        showCounts: false,
        totalRegistered: null,
        totalCheckedIn: null,
        capacity: null,
        recentArrivals: [],
        currentAgenda: null,
        nextAgenda: null,
        agenda: [],
        sponsors: [],
        featuredQuestion: null,
        claimUrl: '',
        claimQrDataUrl: '',
      });
    }

    const showCounts = Boolean(ev.projector_show_counts);

    const queries = await Promise.all([
      showCounts
        ? sb.from('attendees').select('id', { count: 'exact', head: true }).eq('event_id', ev.id)
        : Promise.resolve({ count: null }),
      showCounts
        ? sb.from('checkins').select('id', { count: 'exact', head: true }).eq('event_id', ev.id)
        : Promise.resolve({ count: null }),
      sb
        .from('checkins')
        .select('gate_name, scanned_at, attendees(full_name, category)')
        .eq('event_id', ev.id)
        .order('scanned_at', { ascending: false })
        .limit(8),
      sb
        .from('agenda_items')
        .select('id, title, description, start_time, end_time, hall, mc_name, live_status, sort_order, speakers(id, full_name, title, organization_name, photo_url)')
        .eq('event_id', ev.id)
        .order('sort_order', { ascending: true }),
      sb
        .from('sponsors')
        .select('id, name, tier, logo_url, website_url, sort_order')
        .eq('event_id', ev.id)
        .order('sort_order', { ascending: true }),
    ]);

    const regRes = queries[0] as { count: number | null };
    const chkRes = queries[1] as { count: number | null };
    const recentRows = queries[2].data || [];
    const agendaRows = queries[3].data || [];
    const sponsorRows = queries[4].data || [];

    // Optional featured Q&A (present after Wave B migration)
    let featuredQuestion: { id: string; attendee_name: string; question: string; upvotes: number } | null = null;
    try {
      const { data: qData } = await sb
        .from('live_questions')
        .select('id, attendee_name, question, upvotes')
        .eq('event_id', ev.id)
        .eq('status', 'featured')
        .order('upvotes', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (qData) featuredQuestion = qData;
    } catch {
      featuredQuestion = null;
    }

    const recentArrivals = recentRows.map((row) => {
      const att = Array.isArray(row.attendees) ? row.attendees[0] : row.attendees;
      return {
        fullName: att?.full_name || 'ضيف كريم',
        category: att?.category || 'مشارك',
        gateName: row.gate_name,
        scannedAt: row.scanned_at,
      };
    });

    const agenda = agendaRows.map((a) => {
      const sp = Array.isArray(a.speakers) ? a.speakers[0] : a.speakers;
      return {
        id: a.id,
        title: a.title,
        description: a.description || '',
        start_time: a.start_time,
        end_time: a.end_time,
        hall: a.hall || '',
        mc_name: a.mc_name || '',
        live_status: a.live_status,
        speaker: sp || null,
      };
    });

    const currentAgenda = agenda.find((a) => a.live_status === 'live') || null;
    const nextAgenda =
      agenda.find((a) => a.live_status === 'upcoming' && a.id !== currentAgenda?.id) || null;

    const proto = req.headers.get('x-forwarded-proto') || 'https';
    const host = req.headers.get('x-forwarded-host') || req.headers.get('host') || 'resala-rtc-gateos.vercel.app';
    const baseOrigin = host.startsWith('localhost') || host.startsWith('127.') ? `http://${host}` : `${proto}://${host}`;
    const claimUrl = `${baseOrigin}/claim${ev.slug ? `?event=${encodeURIComponent(ev.slug)}` : ''}`;
    const claimQrDataUrl = await QRCode.toDataURL(claimUrl, {
      width: 280,
      margin: 1,
      color: { dark: '#0B1120', light: '#FFFFFF' },
    });

    const orgRes = await sb
      .from('organizations')
      .select('name, logo_url, accent_color')
      .eq('id', ev.organization_id)
      .maybeSingle();

    return NextResponse.json({
      event: {
        id: ev.id,
        slug: ev.slug,
        name: ev.name,
        organization_name: orgRes.data?.name || 'GateOS',
        event_date: ev.event_date,
        event_time: ev.event_time,
        venue: ev.venue,
        accent_color: ev.accent_color || orgRes.data?.accent_color || '#BE123C',
        logo_url: ev.logo_url || orgRes.data?.logo_url || null,
        live_announcement: ev.live_announcement || '',
        projector_show_counts: showCounts,
      },
      showCounts,
      totalRegistered: showCounts ? regRes.count || 0 : null,
      totalCheckedIn: showCounts ? chkRes.count || 0 : null,
      capacity: showCounts ? ev.capacity : null,
      recentArrivals,
      currentAgenda,
      nextAgenda,
      agenda,
      sponsors: sponsorRows,
      featuredQuestion,
      claimUrl,
      claimQrDataUrl,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Projector state error' },
      { status: 500 }
    );
  }
}
