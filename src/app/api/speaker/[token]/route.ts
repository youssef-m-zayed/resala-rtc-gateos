import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function GET(_req: NextRequest, context: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await context.params;
    const sb = getAdminSupabase();

    const { data: speaker } = await sb
      .from('speakers')
      .select('id, event_id, full_name, title, organization_name, bio, photo_url, linkedin_url, slides_url, tech_requirements, status')
      .eq('self_service_token', String(token).trim())
      .maybeSingle();

    if (!speaker) {
      return NextResponse.json({ error: 'SPEAKER_PORTAL_NOT_FOUND' }, { status: 404 });
    }

    const { data: ev } = await sb
      .from('events')
      .select('id, name, event_date, event_time, venue, accent_color, logo_url')
      .eq('id', speaker.event_id)
      .maybeSingle();

    return NextResponse.json({ speaker, event: ev });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load speaker portal' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest, context: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await context.params;
    const sb = getAdminSupabase();

    const { data: existing } = await sb
      .from('speakers')
      .select('id, status')
      .eq('self_service_token', String(token).trim())
      .maybeSingle();

    if (!existing) {
      return NextResponse.json({ error: 'SPEAKER_PORTAL_NOT_FOUND' }, { status: 404 });
    }

    const body = await req.json();
    const updates: Record<string, unknown> = {};
    if (typeof body.full_name === 'string' && body.full_name.trim()) updates.full_name = body.full_name.trim();
    if (body.title !== undefined) updates.title = body.title ? String(body.title).trim() : null;
    if (body.organization_name !== undefined) {
      updates.organization_name = body.organization_name ? String(body.organization_name).trim() : null;
    }
    if (body.bio !== undefined) updates.bio = body.bio ? String(body.bio).trim() : null;
    if (body.photo_url !== undefined) updates.photo_url = body.photo_url ? String(body.photo_url).trim() : null;
    if (body.linkedin_url !== undefined) updates.linkedin_url = body.linkedin_url ? String(body.linkedin_url).trim() : null;
    if (body.tech_requirements !== undefined) {
      updates.tech_requirements = body.tech_requirements ? String(body.tech_requirements).trim() : null;
    }
    if (body.slides_url !== undefined) {
      updates.slides_url = body.slides_url ? String(body.slides_url).trim() : null;
      if (updates.slides_url && ['invited', 'confirmed'].includes(existing.status)) {
        updates.status = 'slides_received';
      }
    }

    const { data, error } = await sb
      .from('speakers')
      .update(updates)
      .eq('id', existing.id)
      .select('id, full_name, title, organization_name, bio, photo_url, linkedin_url, slides_url, tech_requirements, status')
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, speaker: data });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update speaker profile' },
      { status: 500 }
    );
  }
}
