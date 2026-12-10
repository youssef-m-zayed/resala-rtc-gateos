import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { getAdminSessionFromRequest } from '@/lib/session';
import { logAudit } from '@/lib/realtime';

export async function GET(req: NextRequest) {
  const admin = await getAdminSessionFromRequest(req);
  if (!admin) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });

  const sb = getAdminSupabase();
  const { data, error } = await sb
    .from('webhook_endpoints')
    .select('id, url, events, active, created_at')
    .eq('organization_id', admin.organizationId)
    .order('created_at', { ascending: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ webhooks: data || [] });
}

export async function POST(req: NextRequest) {
  try {
    const admin = await getAdminSessionFromRequest(req);
    if (!admin) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });

    const body = await req.json();
    const url = String(body.url || '').trim();
    if (!/^https?:\/\//i.test(url)) {
      return NextResponse.json({ error: 'Valid http/https webhook URL required' }, { status: 400 });
    }

    const events = Array.isArray(body.events) && body.events.length
      ? body.events.map(String)
      : ['attendee.registered', 'gate.checked_in', 'certificate.issued', 'certificate.revoked'];

    const sb = getAdminSupabase();
    const { data, error } = await sb
      .from('webhook_endpoints')
      .insert({
        organization_id: admin.organizationId,
        url,
        events,
        active: true,
      })
      .select('id, url, events, active, created_at')
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    await logAudit({
      organizationId: admin.organizationId,
      actorRole: admin.role,
      action: 'webhook.created',
      detail: `Added webhook endpoint ${url}`,
    });

    return NextResponse.json({ webhook: data }, { status: 201 });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Webhook creation failed' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const admin = await getAdminSessionFromRequest(req);
    if (!admin) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });

    const id = req.nextUrl.searchParams.get('id');
    if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });

    const sb = getAdminSupabase();
    const { error } = await sb
      .from('webhook_endpoints')
      .delete()
      .eq('id', id)
      .eq('organization_id', admin.organizationId);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    await logAudit({
      organizationId: admin.organizationId,
      actorRole: admin.role,
      action: 'webhook.deleted',
      detail: `Removed webhook ${id}`,
    });

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Delete failed' },
      { status: 500 }
    );
  }
}
