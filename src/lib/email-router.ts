import nodemailer from 'nodemailer';
import QRCode from 'qrcode';
import { getAdminSupabase } from '@/lib/supabase';
import { decryptSecret } from '@/lib/crypto';

export type SenderProvider = 'smtp_gmail' | 'smtp_custom' | 'resend' | 'brevo' | 'apps_script';
export type RoutingStrategy = 'round_robin' | 'least_used' | 'priority_failover';

export interface SenderCredentials {
  host?: string;
  port?: number;
  secure?: boolean;
  user?: string;
  pass?: string;
  apiKey?: string;
  webhookUrl?: string;
  webhookSecret?: string;
}

export interface EmailSenderAccount {
  id: string;
  source: 'db' | 'env';
  label: string;
  provider: SenderProvider;
  fromName: string;
  fromEmail: string;
  replyTo?: string | null;
  credentials: SenderCredentials;
  dailyLimit: number;
  sentToday: number;
  quotaResetDate: string;
  priority: number;
  active: boolean;
  consecutiveFailures: number;
  cooldownUntil: string | null;
  lastError: string | null;
  lastSuccessAt: string | null;
}

export interface EmailAttachmentInput {
  filename: string;
  content: Buffer | string;
  contentType?: string;
  cid?: string;
}

export interface EmailPayload {
  organizationId?: string;
  to: string;
  subject: string;
  html: string;
  /** HTML variant for providers (e.g. Brevo) that cannot use inline CID images directly */
  fallbackRemoteImgHtml?: string;
  qrPayload?: string;
  icsContent?: string;
  icsFilename?: string;
  preferredSenderId?: string;
  routingStrategy?: RoutingStrategy;
}

export interface DeliveryAttempt {
  senderId: string;
  label: string;
  provider: SenderProvider;
  ok: boolean;
  messageId?: string;
  error?: string;
  latencyMs: number;
}

export interface EmailRouteResult {
  ok: boolean;
  provider: SenderProvider | 'none';
  senderId?: string;
  senderLabel?: string;
  messageId?: string;
  error?: string;
  attempts: DeliveryAttempt[];
}

const COOLDOWN_RATE_LIMIT_MS = 15 * 60_000;
const COOLDOWN_FAILURE_MS = 2 * 60_000;
const COOLDOWN_TRIPPED_MS = 10 * 60_000;

function todayUtcDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function getEnvSenders(): EmailSenderAccount[] {
  const list: EmailSenderAccount[] = [];
  const today = todayUtcDate();
  const defaultName = process.env.EMAIL_FROM_NAME || 'GateOS Tickets';

  if (process.env.SMTP_USER && process.env.SMTP_PASS) {
    const host = process.env.SMTP_HOST || 'smtp.gmail.com';
    const isGmail = host.includes('gmail');
    list.push({
      id: 'env:smtp',
      source: 'env',
      label: isGmail ? 'ENV Gmail SMTP' : 'ENV Custom SMTP',
      provider: isGmail ? 'smtp_gmail' : 'smtp_custom',
      fromName: defaultName,
      fromEmail: process.env.EMAIL_FROM_ADDRESS || process.env.SMTP_USER,
      credentials: {
        host,
        port: Number(process.env.SMTP_PORT || 465),
        secure: process.env.SMTP_SECURE !== 'false',
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
      dailyLimit: isGmail ? 450 : 1000,
      sentToday: 0,
      quotaResetDate: today,
      priority: 1,
      active: true,
      consecutiveFailures: 0,
      cooldownUntil: null,
      lastError: null,
      lastSuccessAt: null,
    });
  }

  if (process.env.RESEND_API_KEY) {
    const rawFrom = process.env.EMAIL_FROM || 'GateOS <tickets@resend.dev>';
    const addrMatch = rawFrom.match(/<([^>]+)>/);
    list.push({
      id: 'env:resend',
      source: 'env',
      label: 'ENV Resend API',
      provider: 'resend',
      fromName: defaultName,
      fromEmail: addrMatch ? addrMatch[1] : rawFrom,
      credentials: { apiKey: process.env.RESEND_API_KEY },
      dailyLimit: 100,
      sentToday: 0,
      quotaResetDate: today,
      priority: 2,
      active: true,
      consecutiveFailures: 0,
      cooldownUntil: null,
      lastError: null,
      lastSuccessAt: null,
    });
  }

  if (process.env.BREVO_API_KEY) {
    list.push({
      id: 'env:brevo',
      source: 'env',
      label: 'ENV Brevo API',
      provider: 'brevo',
      fromName: defaultName,
      fromEmail: process.env.EMAIL_FROM_ADDRESS || 'tickets@gateos.app',
      credentials: { apiKey: process.env.BREVO_API_KEY },
      dailyLimit: 300,
      sentToday: 0,
      quotaResetDate: today,
      priority: 3,
      active: true,
      consecutiveFailures: 0,
      cooldownUntil: null,
      lastError: null,
      lastSuccessAt: null,
    });
  }

  if (process.env.GOOGLE_APPS_SCRIPT_WEBHOOK) {
    list.push({
      id: 'env:apps_script',
      source: 'env',
      label: 'ENV Google Apps Script',
      provider: 'apps_script',
      fromName: defaultName,
      fromEmail: 'apps-script-relay@gmail.com',
      credentials: {
        webhookUrl: process.env.GOOGLE_APPS_SCRIPT_WEBHOOK,
        webhookSecret: process.env.GOOGLE_APPS_SCRIPT_SECRET || '',
      },
      dailyLimit: 100,
      sentToday: 0,
      quotaResetDate: today,
      priority: 4,
      active: true,
      consecutiveFailures: 0,
      cooldownUntil: null,
      lastError: null,
      lastSuccessAt: null,
    });
  }

  return list;
}

export async function loadOrganizationSenders(organizationId?: string): Promise<EmailSenderAccount[]> {
  const today = todayUtcDate();
  const pool: EmailSenderAccount[] = [];

  if (organizationId) {
    try {
      const sb = getAdminSupabase();
      const { data: rows } = await sb
        .from('organization_email_senders')
        .select('*')
        .eq('organization_id', organizationId)
        .order('priority', { ascending: true })
        .order('created_at', { ascending: true });

      const staleIds: string[] = [];
      for (const r of rows || []) {
        const isStaleDay = r.quota_reset_date !== today;
        if (isStaleDay) staleIds.push(r.id);

        let creds: SenderCredentials = {};
        try {
          creds = JSON.parse(decryptSecret(r.credentials_enc)) as SenderCredentials;
        } catch {
          creds = {};
        }

        pool.push({
          id: r.id,
          source: 'db',
          label: r.label,
          provider: r.provider as SenderProvider,
          fromName: r.from_name || 'GateOS Tickets',
          fromEmail: r.from_email,
          replyTo: r.reply_to,
          credentials: creds,
          dailyLimit: Number(r.daily_limit) || 450,
          sentToday: isStaleDay ? 0 : Number(r.sent_today) || 0,
          quotaResetDate: today,
          priority: Number(r.priority) || 10,
          active: Boolean(r.active),
          consecutiveFailures: isStaleDay ? 0 : Number(r.consecutive_failures) || 0,
          cooldownUntil: r.cooldown_until,
          lastError: r.last_error,
          lastSuccessAt: r.last_success_at,
        });
      }

      if (staleIds.length > 0) {
        await sb
          .from('organization_email_senders')
          .update({ sent_today: 0, quota_reset_date: today, consecutive_failures: 0, cooldown_until: null })
          .in('id', staleIds);
      }
    } catch {
      // Fall back cleanly to env senders if DB query fails
    }
  }

  return [...pool, ...getEnvSenders()];
}

function sortSendersForStrategy(
  senders: EmailSenderAccount[],
  strategy: RoutingStrategy,
  preferredSenderId?: string
): EmailSenderAccount[] {
  const now = Date.now();
  const eligible = senders.filter((s) => {
    if (preferredSenderId && s.id === preferredSenderId) return true;
    if (!s.active) return false;
    if (s.sentToday >= s.dailyLimit) return false;
    if (s.cooldownUntil && new Date(s.cooldownUntil).getTime() > now) return false;
    return true;
  });

  if (preferredSenderId) {
    const exact = eligible.filter((s) => s.id === preferredSenderId);
    if (exact.length > 0) return exact;
  }

  return [...eligible].sort((a, b) => {
    if (strategy === 'least_used') {
      const ratioA = a.sentToday / Math.max(1, a.dailyLimit);
      const ratioB = b.sentToday / Math.max(1, b.dailyLimit);
      if (ratioA !== ratioB) return ratioA - ratioB;
      return a.priority - b.priority;
    }
    if (strategy === 'round_robin') {
      const tA = a.lastSuccessAt ? new Date(a.lastSuccessAt).getTime() : 0;
      const tB = b.lastSuccessAt ? new Date(b.lastSuccessAt).getTime() : 0;
      if (tA !== tB) return tA - tB;
      return a.priority - b.priority;
    }
    // priority_failover
    if (a.priority !== b.priority) return a.priority - b.priority;
    return a.sentToday - b.sentToday;
  });
}

async function recordSenderOutcome(sender: EmailSenderAccount, ok: boolean, errorText?: string): Promise<void> {
  if (sender.source !== 'db') return;
  try {
    const sb = getAdminSupabase();
    if (ok) {
      await sb
        .from('organization_email_senders')
        .update({
          sent_today: sender.sentToday + 1,
          quota_reset_date: todayUtcDate(),
          consecutive_failures: 0,
          cooldown_until: null,
          last_error: null,
          last_success_at: new Date().toISOString(),
        })
        .eq('id', sender.id);
    } else {
      const failures = sender.consecutiveFailures + 1;
      const lower = (errorText || '').toLowerCase();
      const isQuota =
        lower.includes('421') ||
        lower.includes('429') ||
        lower.includes('quota') ||
        lower.includes('limit') ||
        lower.includes('rate');
      const cooldownMs = isQuota
        ? COOLDOWN_RATE_LIMIT_MS
        : failures >= 3
          ? COOLDOWN_TRIPPED_MS
          : COOLDOWN_FAILURE_MS;
      await sb
        .from('organization_email_senders')
        .update({
          consecutive_failures: failures,
          cooldown_until: new Date(Date.now() + cooldownMs).toISOString(),
          last_error: (errorText || 'Unknown error').slice(0, 400),
        })
        .eq('id', sender.id);
    }
  } catch {
    // Non-fatal telemetry update
  }
}

async function sendViaAccount(
  sender: EmailSenderAccount,
  payload: EmailPayload,
  qrBuffer: Buffer | null
): Promise<{ ok: boolean; messageId?: string; error?: string }> {
  const fromFormatted = `"${sender.fromName.replace(/"/g, '')}" <${sender.fromEmail}>`;

  if (sender.provider === 'smtp_gmail' || sender.provider === 'smtp_custom') {
    const host =
      sender.provider === 'smtp_gmail'
        ? 'smtp.gmail.com'
        : sender.credentials.host || 'smtp.gmail.com';
    const port =
      sender.credentials.port || (sender.provider === 'smtp_gmail' ? 465 : 587);
    const secure =
      sender.credentials.secure !== undefined
        ? sender.credentials.secure
        : port === 465;
    const user = (sender.credentials.user || sender.fromEmail).trim();
    const pass = (sender.credentials.pass || '').replace(/\s+/g, '');

    if (!user || !pass) {
      return { ok: false, error: 'Missing SMTP username or App Password' };
    }

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });

    const attachments: NonNullable<Parameters<typeof transporter.sendMail>[0]['attachments']> = [];
    if (qrBuffer) {
      attachments.push({
        filename: 'ticket-qr.png',
        content: qrBuffer,
        cid: 'gateos-qr-ticket',
        contentType: 'image/png',
      });
    }
    if (payload.icsContent) {
      attachments.push({
        filename: payload.icsFilename || 'event-ticket.ics',
        content: payload.icsContent,
        contentType: 'text/calendar; charset=utf-8; method=REQUEST',
      });
    }

    const info = await transporter.sendMail({
      from: fromFormatted,
      replyTo: sender.replyTo || undefined,
      to: payload.to,
      subject: payload.subject,
      html: payload.html,
      attachments,
    });
    return { ok: true, messageId: info.messageId };
  }

  if (sender.provider === 'resend') {
    const apiKey = sender.credentials.apiKey;
    if (!apiKey) return { ok: false, error: 'Missing Resend API Key' };

    const attachments: Array<{ filename: string; content: string; content_id?: string }> = [];
    if (qrBuffer) {
      attachments.push({
        filename: 'ticket-qr.png',
        content: qrBuffer.toString('base64'),
        content_id: 'gateos-qr-ticket',
      });
    }
    if (payload.icsContent) {
      attachments.push({
        filename: payload.icsFilename || 'event-ticket.ics',
        content: Buffer.from(payload.icsContent, 'utf8').toString('base64'),
      });
    }

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromFormatted,
        reply_to: sender.replyTo || undefined,
        to: [payload.to],
        subject: payload.subject,
        html: payload.html,
        attachments: attachments.length ? attachments : undefined,
      }),
    });
    const text = await res.text();
    let parsed: { id?: string; message?: string; error?: { message?: string } } = {};
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = {};
    }
    if (!res.ok) {
      return {
        ok: false,
        error: `Resend ${res.status}: ${parsed.message || parsed.error?.message || text.slice(0, 180)}`,
      };
    }
    return { ok: true, messageId: parsed.id };
  }

  if (sender.provider === 'brevo') {
    const apiKey = sender.credentials.apiKey;
    if (!apiKey) return { ok: false, error: 'Missing Brevo API Key' };

    const attachment: Array<{ name: string; content: string }> = [];
    if (qrBuffer) {
      attachment.push({ name: 'ticket-qr.png', content: qrBuffer.toString('base64') });
    }
    if (payload.icsContent) {
      attachment.push({
        name: payload.icsFilename || 'event-ticket.ics',
        content: Buffer.from(payload.icsContent, 'utf8').toString('base64'),
      });
    }

    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        sender: { name: sender.fromName, email: sender.fromEmail },
        replyTo: sender.replyTo ? { email: sender.replyTo } : undefined,
        to: [{ email: payload.to }],
        subject: payload.subject,
        htmlContent: payload.fallbackRemoteImgHtml || payload.html,
        attachment: attachment.length ? attachment : undefined,
      }),
    });
    const text = await res.text();
    let parsed: { messageId?: string; message?: string; code?: string } = {};
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = {};
    }
    if (!res.ok) {
      return {
        ok: false,
        error: `Brevo ${res.status}: ${parsed.message || parsed.code || text.slice(0, 180)}`,
      };
    }
    return { ok: true, messageId: parsed.messageId };
  }

  if (sender.provider === 'apps_script') {
    const webhookUrl = sender.credentials.webhookUrl;
    if (!webhookUrl) return { ok: false, error: 'Missing Google Apps Script Web App URL' };

    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'send_email',
        secret: sender.credentials.webhookSecret || '',
        to: payload.to,
        subject: payload.subject,
        html: payload.html,
        fromName: sender.fromName,
        replyTo: sender.replyTo || undefined,
        qrPngBase64: qrBuffer ? qrBuffer.toString('base64') : undefined,
        icsContent: payload.icsContent || undefined,
        icsFilename: payload.icsFilename || undefined,
      }),
    });

    const contentType = res.headers.get('content-type') || '';
    const text = await res.text();
    if (!res.ok) {
      return { ok: false, error: `Apps Script HTTP ${res.status}: ${text.slice(0, 150)}` };
    }
    if (contentType.includes('text/html')) {
      return {
        ok: false,
        error: 'Apps Script returned HTML login page — ensure Web App access is set to Anyone',
      };
    }
    try {
      const json = JSON.parse(text) as { ok?: boolean; error?: string; messageId?: string };
      if (json.ok === false) {
        return { ok: false, error: `Apps Script: ${json.error || 'Relay rejected send_email'}` };
      }
      return { ok: true, messageId: json.messageId || 'apps_script_ok' };
    } catch {
      return { ok: true, messageId: 'apps_script_ok' };
    }
  }

  return { ok: false, error: `Unsupported provider: ${sender.provider}` };
}

export async function sendEmailWithFallback(payload: EmailPayload): Promise<EmailRouteResult> {
  const allSenders = await loadOrganizationSenders(payload.organizationId);
  const strategy: RoutingStrategy = payload.routingStrategy || 'round_robin';
  const ordered = sortSendersForStrategy(allSenders, strategy, payload.preferredSenderId);

  if (!ordered.length) {
    const why =
      allSenders.length === 0
        ? 'لا يوجد أي حساب إرسال مضبوط (أضف Gmail SMTP أو Apps Script أو Brevo/Resend من الإعدادات).'
        : 'جميع حسابات الإرسال وصلت للحد اليومي أو في فترة تبريد مؤقتة (Cooldown).';
    return { ok: false, provider: 'none', error: why, attempts: [] };
  }

  let qrBuffer: Buffer | null = null;
  if (payload.qrPayload) {
    try {
      qrBuffer = await QRCode.toBuffer(payload.qrPayload, {
        width: 280,
        margin: 2,
        color: { dark: '#0B1120', light: '#FFFFFF' },
      });
    } catch {
      qrBuffer = null;
    }
  }

  const attempts: DeliveryAttempt[] = [];

  for (const sender of ordered) {
    const started = Date.now();
    try {
      const res = await sendViaAccount(sender, payload, qrBuffer);
      const latencyMs = Date.now() - started;
      if (res.ok) {
        attempts.push({
          senderId: sender.id,
          label: sender.label,
          provider: sender.provider,
          ok: true,
          messageId: res.messageId,
          latencyMs,
        });
        await recordSenderOutcome(sender, true);
        return {
          ok: true,
          provider: sender.provider,
          senderId: sender.id,
          senderLabel: sender.label,
          messageId: res.messageId,
          attempts,
        };
      }
      const errMsg = res.error || 'Provider rejected message';
      attempts.push({
        senderId: sender.id,
        label: sender.label,
        provider: sender.provider,
        ok: false,
        error: errMsg,
        latencyMs,
      });
      await recordSenderOutcome(sender, false, errMsg);
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Unexpected transport exception';
      attempts.push({
        senderId: sender.id,
        label: sender.label,
        provider: sender.provider,
        ok: false,
        error: errMsg,
        latencyMs: Date.now() - started,
      });
      await recordSenderOutcome(sender, false, errMsg);
    }
  }

  const summaryError = attempts.map((a) => `${a.label}: ${a.error}`).join(' | ');
  return {
    ok: false,
    provider: attempts[attempts.length - 1]?.provider || 'none',
    error: summaryError || 'All configured senders failed',
    attempts,
  };
}
