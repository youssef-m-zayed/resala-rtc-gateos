import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { getAdminSessionFromRequest } from '@/lib/session';
import { encryptSecret } from '@/lib/crypto';
import { loadOrganizationSenders, type SenderProvider } from '@/lib/email-router';
import { logAudit } from '@/lib/realtime';

const VALID_PROVIDERS: SenderProvider[] = [
  'smtp_gmail',
  'smtp_custom',
  'resend',
  'brevo',
  'apps_script',
];

function maskEmailUser(val?: string): string {
  if (!val) return '';
  const [name, dom] = val.split('@');
  if (!dom) return `${val.slice(0, 3)}***`;
  return `${name.slice(0, 2)}***@${dom}`;
}

function summarizeUrlHost(raw?: string): string {
  if (!raw) return '';
  try {
    const u = new URL(raw);
    return `${u.hostname}${u.pathname.slice(0, 18)}...`;
  } catch {
    return 'configured';
  }
}

export async function GET(req: NextRequest) {
  try {
    const admin = await getAdminSessionFromRequest(req);
    if (!admin) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });

    const senders = await loadOrganizationSenders(admin.organizationId);
    const sanitized = senders.map((s) => ({
      id: s.id,
      source: s.source,
      label: s.label,
      provider: s.provider,
      fromName: s.fromName,
      fromEmail: s.fromEmail,
      replyTo: s.replyTo || null,
      dailyLimit: s.dailyLimit,
      sentToday: s.sentToday,
      remainingToday: Math.max(0, s.dailyLimit - s.sentToday),
      priority: s.priority,
      active: s.active,
      consecutiveFailures: s.consecutiveFailures,
      cooldownUntil: s.cooldownUntil,
      lastError: s.lastError,
      lastSuccessAt: s.lastSuccessAt,
      credentialSummary:
        s.provider === 'smtp_gmail' || s.provider === 'smtp_custom'
          ? `${s.credentials.host || 'smtp.gmail.com'}:${s.credentials.port || 465} (${maskEmailUser(s.credentials.user || s.fromEmail)})`
          : s.provider === 'apps_script'
            ? summarizeUrlHost(s.credentials.webhookUrl)
            : s.credentials.apiKey
              ? `${s.credentials.apiKey.slice(0, 6)}••••`
              : 'configured',
    }));

    return NextResponse.json({ senders: sanitized });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load email senders' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await getAdminSessionFromRequest(req);
    if (!admin) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });

    const body = await req.json();
    const provider = String(body.provider || '') as SenderProvider;
    if (!VALID_PROVIDERS.includes(provider)) {
      return NextResponse.json({ error: 'INVALID_PROVIDER' }, { status: 400 });
    }

    const label = String(body.label || '').trim();
    const fromName = String(body.fromName || 'Resala RTC GateOS').trim();
    const fromEmail = String(body.fromEmail || body.smtpUser || '').trim().toLowerCase();
    const replyTo = body.replyTo ? String(body.replyTo).trim().toLowerCase() : null;
    const priority = Math.max(1, Math.min(100, Number(body.priority || 10)));
    const defaultLimit =
      provider === 'smtp_gmail'
        ? 450
        : provider === 'brevo'
          ? 300
          : provider === 'resend' || provider === 'apps_script'
            ? 100
            : 1000;
    const dailyLimit = Math.max(1, Number(body.dailyLimit || defaultLimit));

    if (!label) {
      return NextResponse.json({ error: 'LABEL_REQUIRED' }, { status: 400 });
    }
    if (!fromEmail || !fromEmail.includes('@')) {
      return NextResponse.json({ error: 'VALID_FROM_EMAIL_REQUIRED' }, { status: 400 });
    }

    let credentials: Record<string, unknown> = {};
    if (provider === 'smtp_gmail' || provider === 'smtp_custom') {
      const user = String(body.smtpUser || fromEmail).trim();
      const pass = String(body.smtpPass || '').trim();
      if (!user || !pass) {
        return NextResponse.json({ error: 'SMTP_USER_AND_APP_PASSWORD_REQUIRED' }, { status: 400 });
      }
      const port = Number(body.smtpPort || (provider === 'smtp_gmail' ? 465 : 587));
      credentials = {
        host: provider === 'smtp_gmail' ? 'smtp.gmail.com' : String(body.smtpHost || '').trim(),
        port,
        secure: body.smtpSecure !== undefined ? Boolean(body.smtpSecure) : port === 465,
        user,
        pass,
      };
      if (!credentials.host) {
        return NextResponse.json({ error: 'SMTP_HOST_REQUIRED' }, { status: 400 });
      }
    } else if (provider === 'resend' || provider === 'brevo') {
      const apiKey = String(body.apiKey || '').trim();
      if (!apiKey) {
        return NextResponse.json({ error: 'API_KEY_REQUIRED' }, { status: 400 });
      }
      credentials = { apiKey };
    } else if (provider === 'apps_script') {
      const webhookUrl = String(body.webhookUrl || '').trim();
      if (!/^https:\/\/script\.google\.com\//i.test(webhookUrl) && !/^https?:\/\//i.test(webhookUrl)) {
        return NextResponse.json({ error: 'VALID_APPS_SCRIPT_URL_REQUIRED' }, { status: 400 });
      }
      credentials = {
        webhookUrl,
        webhookSecret: String(body.webhookSecret || '').trim(),
      };
    }

    const sb = getAdminSupabase();
    const { data, error } = await sb
      .from('organization_email_senders')
      .insert({
        organization_id: admin.organizationId,
        label,
        provider,
        from_name: fromName,
        from_email: fromEmail,
        reply_to: replyTo,
        credentials_enc: encryptSecret(JSON.stringify(credentials)),
        daily_limit: dailyLimit,
        priority,
        active: true,
      })
      .select('id, label, provider, from_name, from_email, daily_limit, priority, active, created_at')
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    await logAudit({
      organizationId: admin.organizationId,
      actorRole: admin.role,
      action: 'email_sender.added',
      detail: `Added sender ${label} (${provider}, ${dailyLimit}/day)`,
    });

    return NextResponse.json({ sender: data }, { status: 201 });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create email sender' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await getAdminSessionFromRequest(req);
    if (!admin) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });

    const body = await req.json();
    const id = String(body.id || '').trim();
    if (!id) return NextResponse.json({ error: 'SENDER_ID_REQUIRED' }, { status: 400 });

    const updates: Record<string, unknown> = {};
    if (typeof body.active === 'boolean') updates.active = body.active;
    if (body.priority !== undefined) updates.priority = Math.max(1, Math.min(100, Number(body.priority) || 10));
    if (body.dailyLimit !== undefined) updates.daily_limit = Math.max(1, Number(body.dailyLimit) || 100);
    if (body.resetCooldown) {
      updates.cooldown_until = null;
      updates.consecutive_failures = 0;
      updates.last_error = null;
    }

    const sb = getAdminSupabase();
    const { data, error } = await sb
      .from('organization_email_senders')
      .update(updates)
      .eq('id', id)
      .eq('organization_id', admin.organizationId)
      .select('id, label, provider, active, priority, daily_limit, cooldown_until')
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    await logAudit({
      organizationId: admin.organizationId,
      actorRole: admin.role,
      action: 'email_sender.updated',
      detail: `Updated sender ${data.label} (${Object.keys(updates).join(', ')})`,
    });

    return NextResponse.json({ sender: data });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Update failed' },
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
      .from('organization_email_senders')
      .delete()
      .eq('id', id)
      .eq('organization_id', admin.organizationId);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    await logAudit({
      organizationId: admin.organizationId,
      actorRole: admin.role,
      action: 'email_sender.deleted',
      detail: `Deleted email sender ${id}`,
    });

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Delete failed' },
      { status: 500 }
    );
  }
}
