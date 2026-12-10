import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { getAdminSessionFromRequest } from '@/lib/session';

export async function POST(req: NextRequest) {
  try {
    const admin = await getAdminSessionFromRequest(req);
    if (!admin) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });

    const { id } = await req.json();
    const sb = getAdminSupabase();
    const { data: ep } = await sb
      .from('webhook_endpoints')
      .select('id, url, secret')
      .eq('id', String(id || ''))
      .eq('organization_id', admin.organizationId)
      .single();

    if (!ep) return NextResponse.json({ error: 'Webhook not found' }, { status: 404 });

    const payload = JSON.stringify({
      event: 'webhook.test',
      timestamp: new Date().toISOString(),
      source: 'resala-rtc-gateos',
      data: { ping: true, organizationId: admin.organizationId },
    });
    const sig = crypto.createHmac('sha256', ep.secret).update(payload).digest('hex');

    const start = Date.now();
    const res = await fetch(ep.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-GateOS-Event': 'webhook.test',
        'X-GateOS-Signature': `sha256=${sig}`,
      },
      body: payload,
    });
    return NextResponse.json({
      ok: res.ok,
      status: res.status,
      latencyMs: Date.now() - start,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Ping failed' },
      { status: 500 }
    );
  }
}
