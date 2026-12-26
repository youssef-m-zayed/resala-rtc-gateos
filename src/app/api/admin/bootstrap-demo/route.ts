import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { getAdminSessionFromRequest } from '@/lib/session';
import { resolveOrgEvent } from '@/lib/admin-helpers';
import { bootstrapConnectedEventWorkspace } from '@/lib/demo-bootstrap';

export async function POST(req: NextRequest) {
  try {
    const admin = await getAdminSessionFromRequest(req);
    if (!admin) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const sb = getAdminSupabase();

    const [{ data: org }, ev] = await Promise.all([
      sb.from('organizations').select('id, slug, name').eq('id', admin.organizationId).single(),
      resolveOrgEvent(sb, admin.organizationId, body.eventId ? String(body.eventId) : null),
    ]);

    if (!org || !ev) {
      return NextResponse.json({ error: 'EVENT_NOT_FOUND' }, { status: 404 });
    }

    const result = await bootstrapConnectedEventWorkspace({
      sb,
      organizationId: org.id,
      orgSlug: org.slug,
      eventId: ev.id,
      founderName: admin.name || admin.email,
    });

    return NextResponse.json({ ok: true, ...result }, { status: 201 });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Bootstrap failed' },
      { status: 500 }
    );
  }
}
