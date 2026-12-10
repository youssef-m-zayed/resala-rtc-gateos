import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { getAdminSessionFromRequest } from '@/lib/session';
import { normalizeEmail, normalizePhone } from '@/lib/phone';
import { logAudit } from '@/lib/realtime';

export async function PATCH(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const admin = await getAdminSessionFromRequest(req);
    if (!admin) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });

    const { id } = await context.params;
    const body = await req.json();
    const sb = getAdminSupabase();

    const { data: existing } = await sb
      .from('attendees')
      .select('id, organization_id, event_id, ticket_code')
      .eq('id', id)
      .eq('organization_id', admin.organizationId)
      .single();

    if (!existing) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });

    const emails = Array.isArray(body.emails)
      ? Array.from(new Set(body.emails.map((e: unknown) => normalizeEmail(String(e))).filter((e: string) => e.includes('@'))))
      : undefined;
    const phones = Array.isArray(body.phones)
      ? Array.from(new Set(body.phones.map((p: unknown) => normalizePhone(String(p))).filter((p: string) => p.length >= 7)))
      : undefined;

    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (typeof body.full_name === 'string' && body.full_name.trim()) updates.full_name = body.full_name.trim();
    if (typeof body.category === 'string' && body.category.trim()) updates.category = body.category.trim();
    if (body.major !== undefined) updates.major = body.major ? String(body.major).trim() : null;
    if (body.notes !== undefined) updates.notes = body.notes ? String(body.notes).trim() : null;
    if (typeof body.source === 'string' && body.source.trim()) updates.source = body.source.trim();
    if (body.nps_score !== undefined) {
      const n = Number(body.nps_score);
      updates.nps_score = Number.isFinite(n) && n >= 1 && n <= 10 ? Math.round(n) : null;
    }
    if (Array.isArray(body.tags)) updates.tags = body.tags.map(String);
    if (emails) {
      updates.emails = emails;
      updates.primary_email = emails[0] || null;
    }
    if (phones) {
      updates.phones = phones;
      updates.primary_phone = phones[0] || null;
    }

    const { data, error } = await sb
      .from('attendees')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    await logAudit({
      organizationId: existing.organization_id,
      eventId: existing.event_id,
      actorRole: admin.role,
      action: 'attendee.updated',
      detail: `Updated attendee ${existing.ticket_code}`,
    });

    return NextResponse.json({ attendee: data });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Update failed' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const admin = await getAdminSessionFromRequest(req);
    if (!admin) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });

    const { id } = await context.params;
    const sb = getAdminSupabase();

    const { data: existing } = await sb
      .from('attendees')
      .select('id, organization_id, event_id, ticket_code, full_name')
      .eq('id', id)
      .eq('organization_id', admin.organizationId)
      .single();

    if (!existing) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });

    const { error } = await sb.from('attendees').delete().eq('id', id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    await logAudit({
      organizationId: existing.organization_id,
      eventId: existing.event_id,
      actorRole: admin.role,
      action: 'attendee.deleted',
      detail: `Removed attendee ${existing.full_name} (${existing.ticket_code})`,
    });

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Delete failed' },
      { status: 500 }
    );
  }
}
