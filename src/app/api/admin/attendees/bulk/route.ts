import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { getAdminSessionFromRequest } from '@/lib/session';
import { logAudit } from '@/lib/realtime';

export async function POST(req: NextRequest) {
  try {
    const admin = await getAdminSessionFromRequest(req);
    if (!admin) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });

    const body = await req.json();
    const action = String(body.action || '');
    const attendeeIds: string[] = Array.isArray(body.attendeeIds)
      ? body.attendeeIds.map(String).filter(Boolean)
      : [];

    if (!attendeeIds.length) {
      return NextResponse.json({ error: 'ATTENDEE_IDS_REQUIRED' }, { status: 400 });
    }

    const sb = getAdminSupabase();

    if (action === 'delete') {
      const { error } = await sb
        .from('attendees')
        .delete()
        .eq('organization_id', admin.organizationId)
        .in('id', attendeeIds);

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });

      await logAudit({
        organizationId: admin.organizationId,
        actorRole: admin.role,
        action: 'attendees.bulk_deleted',
        detail: `Bulk deleted ${attendeeIds.length} attendee(s)`,
      });

      return NextResponse.json({ ok: true, affected: attendeeIds.length });
    }

    if (action === 'set_category') {
      const category = String(body.category || '').trim();
      if (!category) return NextResponse.json({ error: 'CATEGORY_REQUIRED' }, { status: 400 });

      const { error } = await sb
        .from('attendees')
        .update({ category, updated_at: new Date().toISOString() })
        .eq('organization_id', admin.organizationId)
        .in('id', attendeeIds);

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });

      await logAudit({
        organizationId: admin.organizationId,
        actorRole: admin.role,
        action: 'attendees.bulk_category',
        detail: `Changed category to "${category}" for ${attendeeIds.length} attendee(s)`,
      });

      return NextResponse.json({ ok: true, affected: attendeeIds.length });
    }

    if (action === 'add_tag') {
      const tag = String(body.tag || '').trim();
      if (!tag) return NextResponse.json({ error: 'TAG_REQUIRED' }, { status: 400 });

      const { data: rows } = await sb
        .from('attendees')
        .select('id, tags')
        .eq('organization_id', admin.organizationId)
        .in('id', attendeeIds);

      let updatedCount = 0;
      for (const r of rows || []) {
        const nextTags = Array.from(
          new Set([...(Array.isArray(r.tags) ? r.tags.map(String) : []), tag])
        );
        await sb
          .from('attendees')
          .update({ tags: nextTags, updated_at: new Date().toISOString() })
          .eq('id', r.id);
        updatedCount++;
      }

      await logAudit({
        organizationId: admin.organizationId,
        actorRole: admin.role,
        action: 'attendees.bulk_tag',
        detail: `Added tag "${tag}" to ${updatedCount} attendee(s)`,
      });

      return NextResponse.json({ ok: true, affected: updatedCount });
    }

    return NextResponse.json({ error: 'UNSUPPORTED_BULK_ACTION' }, { status: 400 });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Bulk action failed' },
      { status: 500 }
    );
  }
}
