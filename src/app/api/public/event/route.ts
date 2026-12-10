import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { resolveOrganizationBySlugOrDomain, resolvePublicEvent } from '@/lib/admin-helpers';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const eventRef = req.nextUrl.searchParams.get('event') || req.nextUrl.searchParams.get('eventId');
    const orgSlugParam = req.nextUrl.searchParams.get('org') || req.nextUrl.searchParams.get('orgSlug');
    const sb = getAdminSupabase();

    let resolvedOrgSlug = orgSlugParam;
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
      : (
          await sb
            .from('organizations')
            .select('id, slug, name, logo_url, accent_color')
            .order('created_at', { ascending: true })
            .limit(1)
            .maybeSingle()
        ).data;

    let eventsQuery = sb
      .from('events')
      .select('id, slug, name, event_date, event_time, venue, allow_public_registration, status')
      .eq('status', 'active')
      .order('event_date', { ascending: true });
    if (org?.id) eventsQuery = eventsQuery.eq('organization_id', org.id);

    const [{ data: publicEvents }, tiersRes] = await Promise.all([
      eventsQuery,
      ev
        ? sb
            .from('ticket_tiers')
            .select('id, name, description, price_cents, currency, quota, sold_count, allowed_sessions, active')
            .eq('event_id', ev.id)
            .eq('active', true)
            .order('sort_order', { ascending: true })
        : Promise.resolve({ data: [] }),
    ]);

    return NextResponse.json({
      event: ev
        ? {
            id: ev.id,
            slug: ev.slug,
            name: ev.name,
            event_date: ev.event_date,
            event_time: ev.event_time,
            venue: ev.venue,
            capacity: ev.capacity,
            accent_color: ev.accent_color || org?.accent_color || '#BE123C',
            logo_url: ev.logo_url || org?.logo_url || null,
            categories: Array.isArray(ev.categories) ? ev.categories : [],
            signatory_name: ev.signatory_name,
            signatory_title: ev.signatory_title,
            allow_public_registration: ev.allow_public_registration !== false,
            networking_enabled: Boolean(ev.networking_enabled),
            instapay_handle: ev.instapay_handle || null,
            vodafone_cash_number: ev.vodafone_cash_number || null,
            payment_instructions: ev.payment_instructions || null,
          }
        : null,
      tiers: tiersRes.data || [],
      events: publicEvents || [],
      organization: org || null,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load public event' },
      { status: 500 }
    );
  }
}
