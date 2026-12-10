import { getAdminSupabase } from '@/lib/supabase';

export interface LiveCheckinBroadcast {
  eventId: string;
  fullName: string;
  category: string;
  gateName: string;
  scannedAt: string;
}

export async function broadcastGateCheckin(payload: LiveCheckinBroadcast): Promise<void> {
  try {
    const sb = getAdminSupabase();
    const channel = sb.channel('gateos-live');
    await channel.httpSend('checkin', payload);
    await sb.removeChannel(channel);
  } catch {
    // Non-fatal: DB write already succeeded atomically
  }
}

export async function logAudit(params: {
  organizationId: string;
  eventId?: string | null;
  actorRole: string;
  action: string;
  detail: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    const sb = getAdminSupabase();
    await sb.from('audit_logs').insert({
      organization_id: params.organizationId,
      event_id: params.eventId || null,
      actor_role: params.actorRole,
      action: params.action,
      detail: params.detail,
      metadata: params.metadata || {},
    });
  } catch {
    // Non-fatal audit insert guard
  }
}
