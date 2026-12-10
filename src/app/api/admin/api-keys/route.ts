import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { getAdminSessionFromRequest } from '@/lib/session';
import { generateApiKey } from '@/lib/crypto';
import { logAudit } from '@/lib/realtime';

export async function GET(req: NextRequest) {
  const admin = await getAdminSessionFromRequest(req);
  if (!admin) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });

  const sb = getAdminSupabase();
  const { data, error } = await sb
    .from('api_keys')
    .select('id, name, key_prefix, scopes, last_used_at, revoked_at, created_at')
    .eq('organization_id', admin.organizationId)
    .order('created_at', { ascending: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ apiKeys: data || [] });
}

export async function POST(req: NextRequest) {
  try {
    const admin = await getAdminSessionFromRequest(req);
    if (!admin) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });

    const body = await req.json();
    const name = String(body.name || 'Branch Integration Key').trim();
    const { rawKey, prefix, hash } = generateApiKey();

    const sb = getAdminSupabase();
    const { data, error } = await sb
      .from('api_keys')
      .insert({
        organization_id: admin.organizationId,
        name,
        key_prefix: prefix,
        key_hash: hash,
      })
      .select('id, name, key_prefix, scopes, created_at')
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    await logAudit({
      organizationId: admin.organizationId,
      actorRole: admin.role,
      action: 'api_key.created',
      detail: `Created REST API key "${name}" (${prefix}...)`,
    });

    return NextResponse.json({ apiKey: data, rawKey }, { status: 201 });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create API key' },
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
      .from('api_keys')
      .update({ revoked_at: new Date().toISOString() })
      .eq('id', id)
      .eq('organization_id', admin.organizationId);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    await logAudit({
      organizationId: admin.organizationId,
      actorRole: admin.role,
      action: 'api_key.revoked',
      detail: `Revoked REST API key ${id}`,
    });

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Revoke failed' },
      { status: 500 }
    );
  }
}
