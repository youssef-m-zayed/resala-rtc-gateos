import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { resolvePublicEvent } from '@/lib/admin-helpers';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const eventRef = req.nextUrl.searchParams.get('event') || req.nextUrl.searchParams.get('eventId');
    const sb = getAdminSupabase();
    const ev = await resolvePublicEvent(sb, eventRef);

    const [{ data: org }, { data: publicEvents }] = await Promise.all([
      sb.from('organizations').select('name, logo_url, accent_color').limit(1).maybeSingle(),
      sb
        .from('events')
        .select('id, slug, name, event_date, event_time, venue, allow_public_registration, status')
        .eq('status', 'active')
        .order('event_date', { ascending: true }),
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
          }
        : null,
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
