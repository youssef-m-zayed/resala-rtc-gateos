import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { resolveOrganizationBySlugOrDomain, resolvePublicEvent } from '@/lib/admin-helpers';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const eventRef = req.nextUrl.searchParams.get('event') || req.nextUrl.searchParams.get('eventId');
    const orgParam = req.nextUrl.searchParams.get('org') || req.nextUrl.searchParams.get('orgSlug');
    const sb = getAdminSupabase();

    let resolvedOrgSlug = orgParam;
    if (!resolvedOrgSlug) {
      const hostOrg = await resolveOrganizationBySlugOrDomain(sb, { host: req.headers.get('host') });
      if (hostOrg) resolvedOrgSlug = hostOrg.slug;
    }

    const ev = await resolvePublicEvent(sb, eventRef, resolvedOrgSlug);

    const org = ev
      ? (
          await sb
            .from('organizations')
            .select('id, slug, name, logo_url, accent_color')
            .eq('id', ev.organization_id)
            .maybeSingle()
        ).data
      : resolvedOrgSlug
        ? await resolveOrganizationBySlugOrDomain(sb, { orgSlug: resolvedOrgSlug })
        : (
            await sb
              .from('organizations')
              .select('id, slug, name, logo_url, accent_color')
              .order('created_at', { ascending: true })
              .limit(1)
              .maybeSingle()
          ).data;

    if (!ev) {
      return NextResponse.json({
        organization: org || null,
        event: null,
        speakers: [],
        agenda: [],
        sponsors: [],
        tiers: [],
        waitlistActive: false,
      });
    }

    const [{ data: speakers }, { data: agenda }, { data: sponsors }, { data: tiers }, { count: registeredCount }] =
      await Promise.all([
        sb
          .from('speakers')
          .select('id, full_name, title, organization_name, bio, photo_url, linkedin_url, status')
          .eq('event_id', ev.id)
          .order('created_at', { ascending: true }),
        sb
          .from('agenda_items')
          .select('id, speaker_id, title, description, start_time, end_time, hall, live_status, sort_order, speakers(full_name, title, organization_name, photo_url)')
          .eq('event_id', ev.id)
          .order('sort_order', { ascending: true })
          .order('start_time', { ascending: true }),
        sb
          .from('sponsors')
          .select('id, name, tier, logo_url, website_url')
          .eq('event_id', ev.id)
          .order('sort_order', { ascending: true }),
        sb
          .from('ticket_tiers')
          .select('id, name, description, price_cents, currency, quota, sold_count, active')
          .eq('event_id', ev.id)
          .eq('active', true)
          .order('sort_order', { ascending: true }),
        sb.from('attendees').select('id', { count: 'exact', head: true }).eq('event_id', ev.id),
      ]);

    const waitlistActive = (registeredCount || 0) >= Math.max(1, ev.capacity || 1000);

    return NextResponse.json({
      organization: org || null,
      event: {
        id: ev.id,
        slug: ev.slug,
        name: ev.name,
        event_date: ev.event_date,
        event_time: ev.event_time,
        venue: ev.venue,
        capacity: ev.capacity,
        accent_color: ev.accent_color || org?.accent_color || '#BE123C',
        logo_url: ev.logo_url || org?.logo_url || null,
        allow_public_registration: ev.allow_public_registration !== false,
        live_announcement: ev.live_announcement || null,
        networking_enabled: Boolean(ev.networking_enabled),
      },
      speakers: speakers || [],
      agenda: agenda || [],
      sponsors: sponsors || [],
      tiers: tiers || [],
      waitlistActive,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Showcase load failed' },
      { status: 500 }
    );
  }
}
