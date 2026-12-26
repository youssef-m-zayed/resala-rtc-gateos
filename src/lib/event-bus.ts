import crypto from 'crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { getAdminSupabase } from '@/lib/supabase';
import { decryptSecret, encryptSecret } from '@/lib/crypto';
import { sendEmailWithFallback } from '@/lib/email-router';
import { escapeHtml } from '@/lib/email-templates';

export type ConnectorProvider =
  | 'telegram'
  | 'notion'
  | 'google_sheets'
  | 'discord'
  | 'slack'
  | 'webhook'
  | 'email';

export type DomainEventType =
  | 'attendee.registered'
  | 'order.paid'
  | 'gate.checked_in'
  | 'certificate.issued'
  | 'incident.created'
  | 'lead.captured'
  | 'team.member_saved'
  | 'speaker.arrived'
  | 'speaker.updated'
  | 'staff.shift_checked_in'
  | 'task.updated'
  | 'automation.test';

export interface ConnectorConfig {
  botToken?: string;
  chatId?: string;
  apiKey?: string;
  databaseId?: string;
  titleProperty?: string;
  webhookUrl?: string;
  url?: string;
  secret?: string;
  recipientEmail?: string;
}

export interface ConnectorRow {
  id: string;
  organization_id: string;
  provider: ConnectorProvider;
  name: string;
  encrypted_config: string;
  config_preview: Record<string, unknown>;
  status: 'connected' | 'error' | 'untested';
  last_latency_ms: number | null;
  last_error: string | null;
  last_tested_at: string | null;
  active: boolean;
}

export interface AutomationRuleRow {
  id: string;
  organization_id: string;
  event_id: string | null;
  name: string;
  trigger_event: string;
  condition_json: Record<string, unknown> | null;
  connector_id: string | null;
  action_type: ConnectorProvider;
  action_config: Record<string, unknown> | null;
  active: boolean;
  run_count: number;
}

function maskTail(val: string | undefined, keep = 4): string {
  const s = (val || '').trim();
  if (!s) return '';
  if (s.length <= keep) return '*'.repeat(s.length);
  return `${'*'.repeat(Math.min(8, s.length - keep))}${s.slice(-keep)}`;
}

function maskUrl(raw: string | undefined): string {
  const s = (raw || '').trim();
  if (!s) return '';
  try {
    const u = new URL(s);
    const tail = u.pathname.length > 14 ? `...${u.pathname.slice(-10)}` : u.pathname;
    return `${u.origin}${tail}`;
  } catch {
    return maskTail(s, 8);
  }
}

export function encryptConnectorConfig(config: ConnectorConfig): string {
  return encryptSecret(JSON.stringify(config));
}

export function decryptConnectorConfig(encrypted: string): ConnectorConfig {
  if (!encrypted) return {};
  const plain = decryptSecret(encrypted);
  return JSON.parse(plain) as ConnectorConfig;
}

export function buildConfigPreview(
  provider: ConnectorProvider,
  config: ConnectorConfig
): Record<string, string> {
  if (provider === 'telegram') {
    return {
      chatId: (config.chatId || '').trim(),
      botTokenMasked: maskTail(config.botToken, 5),
    };
  }
  if (provider === 'notion') {
    return {
      databaseIdMasked: maskTail(config.databaseId, 6),
      apiKeyMasked: maskTail(config.apiKey, 4),
      titleProperty: (config.titleProperty || 'Name').trim(),
    };
  }
  if (provider === 'google_sheets' || provider === 'discord' || provider === 'slack') {
    return {
      endpointMasked: maskUrl(config.webhookUrl || config.url),
    };
  }
  if (provider === 'webhook') {
    return {
      endpointMasked: maskUrl(config.url || config.webhookUrl),
      hasSecret: config.secret ? 'signed' : 'none',
    };
  }
  return {
    recipientEmail: (config.recipientEmail || '').trim(),
  };
}

export function validateHttpUrl(raw: string | undefined): string {
  const clean = (raw || '').trim();
  const parsed = new URL(clean);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http:// and https:// URLs are supported');
  }
  return parsed.toString();
}

export function matchesRuleCondition(
  condition: Record<string, unknown> | null | undefined,
  payload: Record<string, unknown>
): boolean {
  if (!condition || typeof condition !== 'object') return true;
  const entries = Object.entries(condition).filter(
    ([, v]) => v !== undefined && v !== null && String(v).trim() !== ''
  );
  if (entries.length === 0) return true;

  // Support structured { field, op, value }
  if (typeof condition.field === 'string' && condition.field.trim()) {
    const field = condition.field.trim();
    const op = String(condition.op || 'eq');
    const targetVal = condition.value;
    const actualVal = payload[field];
    const actualStr = String(actualVal ?? '').trim().toLowerCase();
    const targetStr = String(targetVal ?? '').trim().toLowerCase();

    if (op === 'eq') return actualStr === targetStr;
    if (op === 'neq') return actualStr !== targetStr;
    if (op === 'contains') return actualStr.includes(targetStr);
    if (op === 'gte') return Number(actualVal ?? 0) >= Number(targetVal ?? 0);
    if (op === 'lte') return Number(actualVal ?? 0) <= Number(targetVal ?? 0);
    return true;
  }

  for (const [key, expected] of entries) {
    if (key === 'minRating') {
      if (Number(payload.rating ?? 0) < Number(expected)) return false;
      continue;
    }
    const actual = String(payload[key] ?? '').trim().toLowerCase();
    const exp = String(expected).trim().toLowerCase();
    if (!actual || (actual !== exp && !actual.includes(exp))) return false;
  }
  return true;
}

export function renderRuleMessage(
  template: string | undefined,
  eventType: string,
  payload: Record<string, unknown>
): string {
  const cleanTpl = (template || '').trim();
  const fullName = String(payload.fullName || payload.buyerName || payload.attendeeName || payload.reporterName || '');
  const category = String(payload.category || '');
  const severity = String(payload.severity || '');
  const zone = String(payload.zone || '');
  const description = String(payload.description || payload.notes || '');
  const ticketCode = String(payload.ticketCode || '');
  const gateName = String(payload.gateName || '');
  const serialNumber = String(payload.serialNumber || '');
  const rating = String(payload.rating ?? '');
  const amount =
    payload.totalCents !== undefined
      ? `${(Number(payload.totalCents || 0) / 100).toLocaleString()} ${String(payload.currency || 'EGP')}`
      : '';

  if (!cleanTpl) {
    const headline = `[GateOS • ${eventType}]`;
    const parts = [
      fullName ? `الاسم: ${fullName}` : '',
      category ? `الفئة: ${category}` : '',
      ticketCode ? `التذكرة: ${ticketCode}` : '',
      gateName ? `البوابة: ${gateName}` : '',
      severity ? `الدرجة: ${severity.toUpperCase()}` : '',
      zone ? `المنطقة: ${zone}` : '',
      amount ? `المبلغ: ${amount}` : '',
      rating ? `التقييم: ${rating}★` : '',
      serialNumber ? `الشهادة: ${serialNumber}` : '',
      description ? `التفاصيل: ${description}` : '',
    ].filter(Boolean);
    return `${headline}\n${parts.join(' • ') || JSON.stringify(payload)}`;
  }

  return cleanTpl
    .replace(/\{\{eventType\}\}/g, eventType)
    .replace(/\{\{fullName\}\}/g, fullName)
    .replace(/\{\{name\}\}/g, fullName)
    .replace(/\{\{category\}\}/g, category)
    .replace(/\{\{severity\}\}/g, severity)
    .replace(/\{\{zone\}\}/g, zone)
    .replace(/\{\{description\}\}/g, description)
    .replace(/\{\{ticketCode\}\}/g, ticketCode)
    .replace(/\{\{gateName\}\}/g, gateName)
    .replace(/\{\{serialNumber\}\}/g, serialNumber)
    .replace(/\{\{rating\}\}/g, rating)
    .replace(/\{\{amount\}\}/g, amount)
    .replace(/\{\{json\}\}/g, JSON.stringify(payload));
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = 6000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function executeConnectorAction(params: {
  organizationId: string;
  provider: ConnectorProvider;
  config: ConnectorConfig;
  eventType: string;
  payload: Record<string, unknown>;
  actionConfig?: Record<string, unknown> | null;
}): Promise<{ ok: boolean; statusCode?: number; latencyMs: number; error?: string }> {
  const started = Date.now();
  const { organizationId, provider, config, eventType, payload, actionConfig } = params;
  const msg = renderRuleMessage(
    actionConfig?.messageTemplate ? String(actionConfig.messageTemplate) : undefined,
    eventType,
    payload
  );

  try {
    if (provider === 'telegram') {
      const botToken = (config.botToken || '').trim();
      const chatId = (config.chatId || '').trim();
      if (!botToken || !chatId) {
        return { ok: false, latencyMs: Date.now() - started, error: 'Telegram botToken & chatId required' };
      }
      const res = await fetchWithTimeout(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: msg,
        }),
      });
      const text = await res.text();
      return {
        ok: res.ok,
        statusCode: res.status,
        latencyMs: Date.now() - started,
        error: res.ok ? undefined : `Telegram HTTP ${res.status}: ${text.slice(0, 160)}`,
      };
    }

    if (provider === 'notion') {
      const apiKey = (config.apiKey || '').trim();
      const databaseId = (config.databaseId || '').trim();
      const titleProp = String(actionConfig?.titleProperty || config.titleProperty || 'Name').trim();
      if (!apiKey || !databaseId) {
        return { ok: false, latencyMs: Date.now() - started, error: 'Notion apiKey & databaseId required' };
      }
      const titleText =
        String(payload.fullName || payload.buyerName || payload.description || eventType).slice(0, 100);
      const res = await fetchWithTimeout('https://api.notion.com/v1/pages', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Notion-Version': '2022-06-28',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          parent: { database_id: databaseId },
          properties: {
            [titleProp]: {
              title: [{ text: { content: `[${eventType}] ${titleText}` } }],
            },
          },
          children: [
            {
              object: 'block',
              type: 'paragraph',
              paragraph: {
                rich_text: [{ type: 'text', text: { content: msg.slice(0, 1900) } }],
              },
            },
          ],
        }),
      });
      const text = await res.text();
      return {
        ok: res.ok,
        statusCode: res.status,
        latencyMs: Date.now() - started,
        error: res.ok ? undefined : `Notion HTTP ${res.status}: ${text.slice(0, 160)}`,
      };
    }

    if (provider === 'google_sheets') {
      const targetUrl = validateHttpUrl(config.webhookUrl || config.url);
      const res = await fetchWithTimeout(targetUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'sync_event',
          secret: config.secret || '',
          eventType,
          timestamp: new Date().toISOString(),
          summary: msg,
          data: payload,
        }),
      });
      const text = await res.text();
      return {
        ok: res.ok,
        statusCode: res.status,
        latencyMs: Date.now() - started,
        error: res.ok ? undefined : `Sheets HTTP ${res.status}: ${text.slice(0, 140)}`,
      };
    }

    if (provider === 'discord') {
      const targetUrl = validateHttpUrl(config.webhookUrl || config.url);
      const res = await fetchWithTimeout(targetUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: msg.slice(0, 1950),
        }),
      });
      return {
        ok: res.ok,
        statusCode: res.status,
        latencyMs: Date.now() - started,
        error: res.ok ? undefined : `Discord HTTP ${res.status}`,
      };
    }

    if (provider === 'slack') {
      const targetUrl = validateHttpUrl(config.webhookUrl || config.url);
      const res = await fetchWithTimeout(targetUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: msg,
        }),
      });
      return {
        ok: res.ok,
        statusCode: res.status,
        latencyMs: Date.now() - started,
        error: res.ok ? undefined : `Slack HTTP ${res.status}`,
      };
    }

    if (provider === 'webhook') {
      const targetUrl = validateHttpUrl(config.url || config.webhookUrl);
      const bodyStr = JSON.stringify({
        event: eventType,
        timestamp: new Date().toISOString(),
        source: 'gateos-event-bus',
        message: msg,
        data: payload,
      });
      const sig = config.secret
        ? crypto.createHmac('sha256', config.secret).update(bodyStr).digest('hex')
        : '';
      const res = await fetchWithTimeout(targetUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-GateOS-Event': eventType,
          ...(sig ? { 'X-GateOS-Signature': `sha256=${sig}` } : {}),
        },
        body: bodyStr,
      });
      return {
        ok: res.ok,
        statusCode: res.status,
        latencyMs: Date.now() - started,
        error: res.ok ? undefined : `Webhook HTTP ${res.status}`,
      };
    }

    if (provider === 'email') {
      const to = String(actionConfig?.recipientEmail || config.recipientEmail || '').trim();
      if (!to || !to.includes('@')) {
        return { ok: false, latencyMs: Date.now() - started, error: 'Recipient email required' };
      }
      const subject = String(actionConfig?.subject || `GateOS Alert: ${eventType}`).trim();
      const html = `<div style="font-family:Cairo,Segoe UI,sans-serif;padding:16px;border:1px solid #e2e8f0;border-radius:12px;">
        <h3 style="margin:0 0 8px;">${escapeHtml(subject)}</h3>
        <pre style="white-space:pre-wrap;font-size:13px;line-height:1.6;">${escapeHtml(msg)}</pre>
      </div>`;
      const result = await sendEmailWithFallback({ organizationId, to, subject, html });
      return {
        ok: result.ok,
        latencyMs: Date.now() - started,
        error: result.error,
      };
    }

    return { ok: false, latencyMs: Date.now() - started, error: `Unsupported provider: ${provider}` };
  } catch (err: unknown) {
    return {
      ok: false,
      latencyMs: Date.now() - started,
      error: err instanceof Error ? err.message : 'Connector execution failed',
    };
  }
}

export async function testConnectorIntegration(
  sb: SupabaseClient,
  connector: ConnectorRow
): Promise<{ ok: boolean; latencyMs: number; statusCode?: number; error?: string }> {
  const started = Date.now();
  let result: { ok: boolean; statusCode?: number; latencyMs: number; error?: string };

  try {
    const config = decryptConnectorConfig(connector.encrypted_config);
    if (connector.provider === 'notion') {
      const apiKey = (config.apiKey || '').trim();
      const databaseId = (config.databaseId || '').trim();
      if (!apiKey || !databaseId) {
        result = { ok: false, latencyMs: 0, error: 'Missing Notion apiKey or databaseId' };
      } else {
        const res = await fetchWithTimeout(`https://api.notion.com/v1/databases/${databaseId}`, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Notion-Version': '2022-06-28',
          },
        });
        result = {
          ok: res.ok,
          statusCode: res.status,
          latencyMs: Date.now() - started,
          error: res.ok ? undefined : `Notion HTTP ${res.status}`,
        };
      }
    } else if (connector.provider === 'telegram' && (!config.chatId || !config.chatId.trim())) {
      const botToken = (config.botToken || '').trim();
      if (!botToken) {
        result = { ok: false, latencyMs: 0, error: 'Missing Telegram botToken' };
      } else {
        const res = await fetchWithTimeout(`https://api.telegram.org/bot${botToken}/getMe`, { method: 'GET' });
        result = {
          ok: res.ok,
          statusCode: res.status,
          latencyMs: Date.now() - started,
          error: res.ok ? undefined : `Telegram HTTP ${res.status}`,
        };
      }
    } else {
      result = await executeConnectorAction({
        organizationId: connector.organization_id,
        provider: connector.provider,
        config,
        eventType: 'automation.test',
        payload: {
          connectorName: connector.name,
          fullName: 'GateOS Diagnostics',
          description: 'Connector latency & health verification ping',
        },
        actionConfig: {
          messageTemplate: `✅ GateOS Connector Test (${connector.name}) OK`,
        },
      });
    }
  } catch (err: unknown) {
    result = {
      ok: false,
      latencyMs: Date.now() - started,
      error: err instanceof Error ? err.message : 'Test failed',
    };
  }

  await sb
    .from('connector_integrations')
    .update({
      status: result.ok ? 'connected' : 'error',
      last_latency_ms: result.latencyMs,
      last_error: result.error || null,
      last_tested_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', connector.id);

  return result;
}

export async function processSingleDomainEvent(
  sb: SupabaseClient,
  eventRow: {
    id: string;
    organization_id: string;
    event_id: string | null;
    event_type: string;
    payload: Record<string, unknown>;
    attempts: number;
    max_attempts: number;
  },
  cached?: {
    rules: AutomationRuleRow[];
    connectorsMap: Map<string, ConnectorRow>;
  }
): Promise<{
  status: 'processed' | 'failed' | 'dead_letter';
  matchedRules: number;
  failures: number;
}> {
  let rules: AutomationRuleRow[] = [];
  let connectorsMap = new Map<string, ConnectorRow>();

  if (cached) {
    rules = cached.rules;
    connectorsMap = cached.connectorsMap;
  } else {
    const [{ data: rRows }, { data: cRows }] = await Promise.all([
      sb
        .from('automation_rules')
        .select('*')
        .eq('organization_id', eventRow.organization_id)
        .eq('active', true),
      sb
        .from('connector_integrations')
        .select('*')
        .eq('organization_id', eventRow.organization_id)
        .eq('active', true),
    ]);
    rules = (rRows || []) as AutomationRuleRow[];
    for (const c of (cRows || []) as ConnectorRow[]) {
      connectorsMap.set(c.id, c);
    }
  }

  const applicableRules = rules.filter((r) => {
    if (r.event_id && eventRow.event_id && r.event_id !== eventRow.event_id) return false;
    if (r.trigger_event !== '*' && r.trigger_event !== eventRow.event_type) return false;
    return matchesRuleCondition(r.condition_json, eventRow.payload || {});
  });

  if (applicableRules.length === 0) {
    await sb
      .from('domain_events')
      .update({
        status: 'processed',
        processed_at: new Date().toISOString(),
        dispatch_results: [{ matchedRules: 0, note: 'Logged to immutable Event Bus' }],
      })
      .eq('id', eventRow.id);
    return { status: 'processed', matchedRules: 0, failures: 0 };
  }

  const results: Array<Record<string, unknown>> = [];
  let failures = 0;

  await Promise.all(
    applicableRules.map(async (rule) => {
      const connector = rule.connector_id ? connectorsMap.get(rule.connector_id) : undefined;
      if (!connector) {
        failures++;
        results.push({
          ruleId: rule.id,
          ruleName: rule.name,
          ok: false,
          error: 'No active connector linked to rule',
        });
        return;
      }

      const config = decryptConnectorConfig(connector.encrypted_config);
      const outcome = await executeConnectorAction({
        organizationId: eventRow.organization_id,
        provider: connector.provider,
        config,
        eventType: eventRow.event_type,
        payload: eventRow.payload || {},
        actionConfig: rule.action_config,
      });

      if (!outcome.ok) failures++;
      results.push({
        ruleId: rule.id,
        ruleName: rule.name,
        connectorId: connector.id,
        provider: connector.provider,
        ok: outcome.ok,
        statusCode: outcome.statusCode,
        latencyMs: outcome.latencyMs,
        error: outcome.error || null,
      });

      await Promise.all([
        sb
          .from('automation_rules')
          .update({
            last_triggered_at: new Date().toISOString(),
            run_count: (rule.run_count || 0) + 1,
          })
          .eq('id', rule.id),
        sb
          .from('connector_integrations')
          .update({
            status: outcome.ok ? 'connected' : 'error',
            last_latency_ms: outcome.latencyMs,
            last_error: outcome.error || null,
            last_tested_at: new Date().toISOString(),
          })
          .eq('id', connector.id),
      ]);
    })
  );

  const nextAttempts = (eventRow.attempts || 0) + 1;
  const maxAttempts = eventRow.max_attempts || 5;
  const allOk = failures === 0;
  const nextStatus: 'processed' | 'failed' | 'dead_letter' = allOk
    ? 'processed'
    : nextAttempts >= maxAttempts
      ? 'dead_letter'
      : 'failed';

  const backoffSec = Math.min(3600, Math.pow(2, nextAttempts) * 15);
  const firstError =
    results.find((r) => !r.ok && r.error)?.error || (allOk ? null : 'One or more connectors failed');

  await sb
    .from('domain_events')
    .update({
      status: nextStatus,
      attempts: nextAttempts,
      next_retry_at: allOk
        ? new Date().toISOString()
        : new Date(Date.now() + backoffSec * 1000).toISOString(),
      last_error: firstError ? String(firstError) : null,
      dispatch_results: results,
      processed_at: allOk ? new Date().toISOString() : null,
    })
    .eq('id', eventRow.id);

  return { status: nextStatus, matchedRules: applicableRules.length, failures };
}

export async function emitDomainEvent(params: {
  organizationId: string;
  eventId?: string | null;
  eventType: DomainEventType;
  payload: Record<string, unknown>;
  processNow?: boolean;
}) {
  try {
    const sb = getAdminSupabase();
    const { data: inserted, error } = await sb
      .from('domain_events')
      .insert({
        organization_id: params.organizationId,
        event_id: params.eventId || null,
        event_type: params.eventType,
        payload: params.payload,
        status: 'pending',
        attempts: 0,
      })
      .select()
      .single();

    if (error || !inserted) return null;

    if (params.processNow !== false) {
      await processSingleDomainEvent(sb, inserted);
    }

    return inserted.id as string;
  } catch {
    // Event bus is resilient: primary user request never crashes if outbox logging fails
    return null;
  }
}

export async function processOutboxBatch(opts: {
  organizationId?: string;
  domainEventId?: string;
  includeDeadLetter?: boolean;
  forceNow?: boolean;
  limit?: number;
}) {
  const sb = getAdminSupabase();
  let query = sb.from('domain_events').select('*').order('created_at', { ascending: true }).limit(opts.limit || 25);

  if (opts.organizationId) {
    query = query.eq('organization_id', opts.organizationId);
  }
  if (opts.domainEventId) {
    query = query.eq('id', opts.domainEventId);
  } else {
    const statuses = opts.includeDeadLetter ? ['pending', 'failed', 'dead_letter'] : ['pending', 'failed'];
    query = query.in('status', statuses);
    if (!opts.forceNow) {
      query = query.lte('next_retry_at', new Date().toISOString());
    }
  }

  const { data: queue } = await query;
  const rows = queue || [];

  let processed = 0;
  let failed = 0;
  let deadLettered = 0;

  for (const row of rows) {
    const res = await processSingleDomainEvent(sb, row);
    if (res.status === 'processed') processed++;
    else if (res.status === 'dead_letter') deadLettered++;
    else failed++;
  }

  return {
    scanned: rows.length,
    processed,
    failed,
    deadLettered,
  };
}
