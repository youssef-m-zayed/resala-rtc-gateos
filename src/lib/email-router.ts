/**
 * Multi-Provider Smart Email Router (Zero-Cost 800+ Scale)
 * Automatically routes across Resend -> Brevo -> Google Apps Script Webhook
 * so high-volume event days never stall on a single 100/day free-tier cap.
 */
export interface EmailPayload {
  to: string;
  subject: string;
  html: string;
}

export interface EmailRouteResult {
  ok: boolean;
  provider: 'resend' | 'brevo' | 'apps_script' | 'none';
  error?: string;
}

export async function sendEmailWithFallback(payload: EmailPayload): Promise<EmailRouteResult> {
  // 1. Primary: Resend API
  if (process.env.RESEND_API_KEY) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: process.env.EMAIL_FROM || 'GateOS <tickets@resend.dev>',
          to: [payload.to],
          subject: payload.subject,
          html: payload.html,
        }),
      });
      if (res.ok) return { ok: true, provider: 'resend' };
    } catch {}
  }

  // 2. Secondary Failover: Brevo Free Tier (300 emails/day)
  if (process.env.BREVO_API_KEY) {
    try {
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': process.env.BREVO_API_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sender: { name: 'GateOS Tickets', email: process.env.EMAIL_FROM_ADDRESS || 'tickets@gateos.app' },
          to: [{ email: payload.to }],
          subject: payload.subject,
          htmlContent: payload.html,
        }),
      });
      if (res.ok) return { ok: true, provider: 'brevo' };
    } catch {}
  }

  // 3. Tertiary Failover: Google Apps Script Webhook (Gmail/Workspace)
  if (process.env.GOOGLE_APPS_SCRIPT_WEBHOOK) {
    try {
      const res = await fetch(process.env.GOOGLE_APPS_SCRIPT_WEBHOOK, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'send_email', ...payload }),
      });
      if (res.ok) return { ok: true, provider: 'apps_script' };
    } catch {}
  }

  return { ok: false, provider: 'none', error: 'No email provider succeeded or configured' };
}
