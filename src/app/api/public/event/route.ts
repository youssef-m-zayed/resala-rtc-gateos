import { NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const sb = getAdminSupabase();
    const { data: ev } = await sb
      .from('events')
      .select('id, name, event_date, event_time, venue, capacity, accent_color, logo_url, categories, signatory_name, signatory_title')
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();

    const { data: org } = await sb
      .from('organizations')
      .select('name, logo_url, accent_color')
      .limit(1)
      .maybeSingle();

    return NextResponse.json({
      event: ev
        ? {
            id: ev.id,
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
          }
        : null,
      organization: org || null,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load public event' },
      { status: 500 }
    );
  }
}
