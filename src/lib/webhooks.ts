import crypto from 'crypto';

export type WebhookEventType =
  | 'attendee.registered'
  | 'attendee.checked_in'
  | 'ticket.dispatched'
  | 'volunteer.opted_in';

export async function dispatchBranchWebhook(
  eventType: WebhookEventType,
  payload: Record<string, unknown>
): Promise<{ delivered: boolean; status?: number }> {
  const url = process.env.BRANCH_WEBHOOK_URL;
  if (!url) return { delivered: false };

  const body = JSON.stringify({
    event: eventType,
    timestamp: new Date().toISOString(),
    source: 'resala-rtc-gateos',
    data: payload,
  });

  const secret = process.env.BRANCH_WEBHOOK_SECRET || '';
  const signature = crypto.createHmac('sha256', secret).update(body).digest('hex');

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-RTC-Event': eventType,
        'X-RTC-Signature': `sha256=${signature}`,
      },
      body,
    });
    return { delivered: res.ok, status: res.status };
  } catch {
    return { delivered: false };
  }
}
