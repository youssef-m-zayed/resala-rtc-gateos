import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { getAdminSessionFromRequest } from '@/lib/session';
import { resolveOrgEvent } from '@/lib/admin-helpers';
import { logAudit } from '@/lib/realtime';

export async function PATCH(req: NextRequest) {
  try {
    const admin = await getAdminSessionFromRequest(req);
    if (!admin) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    }

    const body = await req.json();
    const {
      eventId,
      name,
      event_date,
      event_time,
      venue,
      capacity,
      accent_color,
      logo_url,
      kiosk_pin,
      categories,
      signatory_name,
      signatory_title,
      status,
      allow_public_registration,
      email_routing_strategy,
      email_subject_template,
      email_body_template,
      whatsapp_template,
      networking_enabled,
      instapay_handle,
      vodafone_cash_number,
      payment_instructions,
      org_name,
      custom_domain,
    } = body;

    const sb = getAdminSupabase();
    const ev = await resolveOrgEvent(sb, admin.organizationId, eventId ? String(eventId) : null);
    if (!ev) return NextResponse.json({ error: 'EVENT_NOT_FOUND' }, { status: 404 });

    const updates: Record<string, unknown> = {};
    if (typeof name === 'string' && name.trim()) updates.name = name.trim();
    if (typeof event_date === 'string' && event_date.trim()) updates.event_date = event_date.trim();
    if (typeof event_time === 'string') updates.event_time = event_time.trim();
    if (typeof venue === 'string' && venue.trim()) updates.venue = venue.trim();
    if (capacity !== undefined) updates.capacity = Math.max(1, Number(capacity) || 1000);
    if (typeof accent_color === 'string' && /^#[0-9A-Fa-f]{6}$/.test(accent_color)) {
      updates.accent_color = accent_color;
    }
    if (logo_url !== undefined) updates.logo_url = logo_url || null;
    if (typeof kiosk_pin === 'string' && kiosk_pin.trim().length >= 4) updates.kiosk_pin = kiosk_pin.trim();
    if (Array.isArray(categories) && categories.length > 0) {
      updates.categories = categories.map((c) => String(c).trim()).filter(Boolean);
    }
    if (typeof signatory_name === 'string') updates.signatory_name = signatory_name.trim();
    if (typeof signatory_title === 'string') updates.signatory_title = signatory_title.trim();
    if (typeof status === 'string' && ['draft', 'active', 'archived'].includes(status)) {
      updates.status = status;
    }
    if (typeof allow_public_registration === 'boolean') {
      updates.allow_public_registration = allow_public_registration;
    }
    if (
      typeof email_routing_strategy === 'string' &&
      ['round_robin', 'least_used', 'priority_failover'].includes(email_routing_strategy)
    ) {
      updates.email_routing_strategy = email_routing_strategy;
    }
    if (typeof email_subject_template === 'string') updates.email_subject_template = email_subject_template;
    if (typeof email_body_template === 'string') updates.email_body_template = email_body_template;
    if (typeof whatsapp_template === 'string') updates.whatsapp_template = whatsapp_template;
    if (typeof networking_enabled === 'boolean') updates.networking_enabled = networking_enabled;
    if (instapay_handle !== undefined) {
      updates.instapay_handle = instapay_handle ? String(instapay_handle).trim() : null;
    }
    if (vodafone_cash_number !== undefined) {
      updates.vodafone_cash_number = vodafone_cash_number ? String(vodafone_cash_number).trim() : null;
    }
    if (payment_instructions !== undefined) {
      updates.payment_instructions = payment_instructions ? String(payment_instructions).trim() : null;
    }

    const { data: updated, error } = await sb
      .from('events')
      .update(updates)
      .eq('id', ev.id)
      .select(
        'id, organization_id, slug, name, event_date, event_time, venue, capacity, accent_color, logo_url, kiosk_pin, categories, signatory_name, signatory_title, status, allow_public_registration, email_routing_strategy, email_subject_template, email_body_template, whatsapp_template, networking_enabled, instapay_handle, vodafone_cash_number, payment_instructions'
      )
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    const orgPatch: Record<string, unknown> = {};
    if (updates.logo_url !== undefined) orgPatch.logo_url = updates.logo_url;
    if (updates.accent_color !== undefined) orgPatch.accent_color = updates.accent_color;
    if (typeof org_name === 'string' && org_name.trim()) orgPatch.name = org_name.trim();
    if (custom_domain !== undefined) {
      orgPatch.custom_domain = custom_domain ? String(custom_domain).trim().toLowerCase() : null;
    }
    if (Object.keys(orgPatch).length > 0) {
      await sb.from('organizations').update(orgPatch).eq('id', ev.organization_id);
    }

    await logAudit({
      organizationId: ev.organization_id,
      eventId: ev.id,
      actorRole: admin.role,
      action: 'event.updated',
      detail: `Updated event configuration (${Object.keys(updates).join(', ')})`,
    });

    return NextResponse.json({ event: updated });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Update failed' },
      { status: 500 }
    );
  }
}
