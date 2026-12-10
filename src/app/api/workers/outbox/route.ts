import { NextRequest, NextResponse } from 'next/server';
import { getAdminSessionFromRequest } from '@/lib/session';
import { processOutboxBatch } from '@/lib/event-bus';

export const dynamic = 'force-dynamic';

async function handleWorker(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization') || '';
    const cronSecret = process.env.CRON_SECRET || '';
    const isCron = Boolean(cronSecret && authHeader === `Bearer ${cronSecret}`);
    const admin = await getAdminSessionFromRequest(req);

    if (!isCron && !admin) {
      return NextResponse.json({ error: 'WORKER_AUTH_REQUIRED' }, { status: 401 });
    }

    const body =
      req.method === 'POST' ? ((await req.json().catch(() => ({}))) as Record<string, unknown>) : {};

    const summary = await processOutboxBatch({
      organizationId: admin ? admin.organizationId : undefined,
      domainEventId: body.domainEventId ? String(body.domainEventId) : undefined,
      includeDeadLetter: Boolean(body.includeDeadLetter || body.domainEventId),
      forceNow: Boolean(body.forceNow || admin),
      limit: Math.min(50, Math.max(1, Number(body.limit || 25))),
    });

    return NextResponse.json({ ok: true, ...summary });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Outbox worker failed' },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  return handleWorker(req);
}

export async function POST(req: NextRequest) {
  return handleWorker(req);
}
