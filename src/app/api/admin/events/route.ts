import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { getAdminSessionFromRequest } from '@/lib/session';
import { logAudit } from '@/lib/realtime';

export async function GET(req: NextRequest) {
  const admin = await getAdminSessionFromRequest(req);
  if (!admin) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });

  const sb = getAdminSupabase();
  const { data, error } = await sb
    .from('events')
    .select(
      'id, organization_id, slug, name, event_date, event_time, venue, capacity, accent_color, logo_url, kiosk_pin, categories, signatory_name, signatory_title, status, allow_public_registration, email_routing_strategy, created_at'
    )
    .eq('organization_id', admin.organizationId)
    .order('created_at', { ascending: true });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ events: data || [] });
}

export async function POST(req: NextRequest) {
  try {
    const admin = await getAdminSessionFromRequest(req);
    if (!admin) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });

    const body = await req.json();
    const name = String(body.name || '').trim();
    const eventDate = String(body.event_date || '2026-12-18').trim();
    const eventTime = String(body.event_time || '10:00 AM').trim();
    const venue = String(body.venue || 'جمعية رسالة للأعمال الخيرية — فرع المهندسين').trim();
    const capacity = Math.max(1, Number(body.capacity || 1000));
    const accentColor =
      typeof body.accent_color === 'string' && /^#[0-9A-Fa-f]{6}$/.test(body.accent_color)
        ? body.accent_color
        : '#BE123C';
    const kioskPin = String(body.kiosk_pin || '1234').trim() || '1234';
    const categories =
      Array.isArray(body.categories) && body.categories.length > 0
        ? body.categories.map((c: unknown) => String(c).trim()).filter(Boolean)
        : ['طالب جامعي', 'خريج / موظف', 'متطوع رسالة', 'ضيف VIP / متحدث'];

    if (!name) {
      return NextResponse.json({ error: 'EVENT_NAME_REQUIRED' }, { status: 400 });
    }

    const baseSlug =
      String(body.slug || name)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'rtc-event';
    const slug = `${baseSlug}-${Date.now().toString(36)}`;

    const sb = getAdminSupabase();
    const { data: org } = await sb
      .from('organizations')
      .select('logo_url, accent_color')
      .eq('id', admin.organizationId)
      .maybeSingle();

    const { data: created, error } = await sb
      .from('events')
      .insert({
        organization_id: admin.organizationId,
        slug,
        name,
        event_date: eventDate,
        event_time: eventTime,
        venue,
        capacity,
        accent_color: accentColor || org?.accent_color || '#BE123C',
        logo_url: body.logo_url ?? org?.logo_url ?? null,
        kiosk_pin: kioskPin,
        categories,
        signatory_name: String(body.signatory_name || 'إدارة نشاط RTC').trim(),
        signatory_title: String(body.signatory_title || 'جمعية رسالة — فرع المهندسين').trim(),
        status: 'active',
        allow_public_registration: body.allow_public_registration !== false,
      })
      .select(
        'id, organization_id, slug, name, event_date, event_time, venue, capacity, accent_color, logo_url, kiosk_pin, categories, signatory_name, signatory_title, status, allow_public_registration, email_routing_strategy, email_subject_template, email_body_template, whatsapp_template, created_at'
      )
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    await logAudit({
      organizationId: admin.organizationId,
      eventId: created.id,
      actorRole: admin.role,
      action: 'event.created',
      detail: `Created new event "${created.name}" (${created.event_date})`,
    });

    return NextResponse.json({ event: created }, { status: 201 });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create event' },
      { status: 500 }
    );
  }
}
