import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { ADMIN_COOKIE, getAdminSessionFromRequest } from '@/lib/session';

export async function DELETE(req: NextRequest) {
  try {
    const admin = await getAdminSessionFromRequest(req);
    if (!admin || admin.role !== 'super_admin') {
      return NextResponse.json({ error: 'SUPER_ADMIN_REQUIRED' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const confirmSlug = String(body.confirmSlug || '').trim().toLowerCase();

    const sb = getAdminSupabase();
    const { data: org } = await sb
      .from('organizations')
      .select('id, slug')
      .eq('id', admin.organizationId)
      .maybeSingle();

    if (!org) return NextResponse.json({ error: 'ORGANIZATION_NOT_FOUND' }, { status: 404 });
    if (org.slug === 'nexus-summit' || org.slug === 'resala-rtc-mohandessin') {
      return NextResponse.json({ error: 'PRIMARY_TENANT_PROTECTED' }, { status: 403 });
    }
    if (!confirmSlug || confirmSlug !== org.slug) {
      return NextResponse.json({ error: 'CONFIRM_SLUG_MISMATCH' }, { status: 400 });
    }

    const { error } = await sb.from('organizations').delete().eq('id', org.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    const res = NextResponse.json({ ok: true, deletedSlug: org.slug });
    res.cookies.set(ADMIN_COOKIE, '', { path: '/', maxAge: 0 });
    return res;
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Delete organization failed' },
      { status: 500 }
    );
  }
}
