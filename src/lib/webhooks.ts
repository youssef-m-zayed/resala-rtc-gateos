import crypto from 'crypto';
import { getAdminSupabase } from '@/lib/supabase';

export type WebhookEventType =
  | 'attendee.registered'
  | 'attendee.checked_in'
  | 'gate.checked_in'
  | 'ticket.dispatched'
  | 'certificate.issued'
  | 'certificate.revoked'
  | 'order.paid'
  | 'exhibitor.lead_captured'
  | 'session.checked_in'
  | 'volunteer.opted_in'
  | 'webhook.test';

export async function dispatchBranchWebhook(
  eventType: WebhookEventType,
  payload: Record<string, unknown>,
  organizationId?: string
): Promise<{ delivered: number; attempted: number }> {
  const timestamp = new Date().toISOString();
  const body = JSON.stringify({
    event: eventType,
    timestamp,
    source: 'gateos-saas',
    data: payload,
  });

  const targets: Array<{ url: string; secret: string }> = [];

  if (process.env.BRANCH_WEBHOOK_URL) {
    targets.push({
      url: process.env.BRANCH_WEBHOOK_URL,
      secret: process.env.BRANCH_WEBHOOK_SECRET || '',
    });
  }

  if (organizationId) {
    try {
      const sb = getAdminSupabase();
      const { data: endpoints } = await sb
        .from('webhook_endpoints')
        .select('url, secret, events, active')
        .eq('organization_id', organizationId)
        .eq('active', true);

      for (const ep of endpoints || []) {
        const subscribed: string[] = Array.isArray(ep.events) ? ep.events : [];
        const normalizedAlias =
          eventType === 'attendee.checked_in' ? 'gate.checked_in' : eventType;
        if (
          eventType === 'webhook.test' ||
          subscribed.length === 0 ||
          subscribed.includes(eventType) ||
          subscribed.includes(normalizedAlias)
        ) {
          targets.push({ url: ep.url, secret: ep.secret });
        }
      }
    } catch {
      // Ignore DB webhook lookup failures so primary operation never fails
    }
  }

  let delivered = 0;
  await Promise.all(
    targets.map(async (target) => {
      const signature = crypto.createHmac('sha256', target.secret).update(body).digest('hex');
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);
        const res = await fetch(target.url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-RTC-Event': eventType,
            'X-GateOS-Event': eventType,
            'X-RTC-Signature': `sha256=${signature}`,
            'X-GateOS-Signature': `sha256=${signature}`,
          },
          body,
          signal: controller.signal,
        });
        clearTimeout(timer);
        if (res.ok) delivered++;
      } catch {
        // Swallow network timeout on outbound webhooks
      }
    })
  );

  return { delivered, attempted: targets.length };
}
