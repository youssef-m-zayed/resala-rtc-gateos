import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { getAdminSessionFromRequest } from '@/lib/session';
import { logAudit } from '@/lib/realtime';
import { dispatchBranchWebhook } from '@/lib/webhooks';

export async function PATCH(req: NextRequest) {
  try {
    const admin = await getAdminSessionFromRequest(req);
    if (!admin) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    }

    const { serialNumber, status, reason } = await req.json();
    if (!serialNumber) {
      return NextResponse.json({ error: 'serialNumber required' }, { status: 400 });
    }

    const sb = getAdminSupabase();
    const nextStatus = status === 'valid' ? 'valid' : 'revoked';
    const { data, error } = await sb
      .from('certificates')
      .update({
        status: nextStatus,
        revoked_at: nextStatus === 'revoked' ? new Date().toISOString() : null,
        revoke_reason: reason || null,
      })
      .eq('serial_number', String(serialNumber).trim())
      .eq('organization_id', admin.organizationId)
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    await logAudit({
      organizationId: data.organization_id,
      eventId: data.event_id,
      actorRole: admin.role,
      action: nextStatus === 'revoked' ? 'certificate.revoked' : 'certificate.restored',
      detail: `${data.serial_number} -> ${nextStatus}${reason ? ` (${reason})` : ''}`,
      metadata: { serialNumber: data.serial_number, status: nextStatus, reason: reason || null },
    });

    await dispatchBranchWebhook(
      'certificate.revoked',
      { serialNumber: data.serial_number, status: nextStatus, reason: reason || null },
      data.organization_id
    );

    return NextResponse.json({ certificate: data });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Revoke error' },
      { status: 500 }
    );
  }
}
