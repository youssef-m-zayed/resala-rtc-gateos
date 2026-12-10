import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { getAdminSessionFromRequest } from '@/lib/session';
import { resolveOrgEvent } from '@/lib/admin-helpers';
import { logAudit } from '@/lib/realtime';
import {
  buildConfigPreview,
  emitDomainEvent,
  encryptConnectorConfig,
  testConnectorIntegration,
  validateHttpUrl,
  type ConnectorConfig,
  type ConnectorProvider,
  type ConnectorRow,
  type DomainEventType,
} from '@/lib/event-bus';

export const dynamic = 'force-dynamic';

const VALID_PROVIDERS: ConnectorProvider[] = [
  'telegram',
  'notion',
  'google_sheets',
  'discord',
  'slack',
  'webhook',
  'email',
];

const VALID_EVENTS: DomainEventType[] = [
  'attendee.registered',
  'order.paid',
  'gate.checked_in',
  'certificate.issued',
  'incident.created',
  'lead.captured',
  'automation.test',
];

export async function GET(req: NextRequest) {
  const admin = await getAdminSessionFromRequest(req);
  if (!admin) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });

  const sb = getAdminSupabase();
  const [{ data: connectors }, { data: rules }, { data: events }] = await Promise.all([
    sb
      .from('connector_integrations')
      .select(
        'id, organization_id, provider, name, config_preview, status, last_latency_ms, last_error, last_tested_at, active, created_at, updated_at'
      )
      .eq('organization_id', admin.organizationId)
      .order('created_at', { ascending: false }),
    sb
      .from('automation_rules')
      .select('*, connector_integrations(id, name, provider, status)')
      .eq('organization_id', admin.organizationId)
      .order('created_at', { ascending: false }),
    sb
      .from('domain_events')
      .select('*')
      .eq('organization_id', admin.organizationId)
      .order('created_at', { ascending: false })
      .limit(80),
  ]);

  const evList = events || [];
  const summary = {
    pending: evList.filter((e) => e.status === 'pending').length,
    processed: evList.filter((e) => e.status === 'processed').length,
    failed: evList.filter((e) => e.status === 'failed').length,
    deadLetter: evList.filter((e) => e.status === 'dead_letter').length,
  };

  return NextResponse.json({
    connectors: connectors || [],
    rules: rules || [],
    domainEvents: evList,
    summary,
  });
}

export async function POST(req: NextRequest) {
  const admin = await getAdminSessionFromRequest(req);
  if (!admin) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });

  try {
    const body = (await req.json()) as Record<string, unknown>;
    const kind = String(body.kind || '').trim();
    const sb = getAdminSupabase();

    if (kind === 'connector') {
      const provider = String(body.provider || '').trim() as ConnectorProvider;
      const name = String(body.name || '').trim();
      const rawCfg = (body.config || {}) as ConnectorConfig;

      if (!VALID_PROVIDERS.includes(provider)) {
        return NextResponse.json({ error: 'INVALID_CONNECTOR_PROVIDER' }, { status: 400 });
      }
      if (!name) {
        return NextResponse.json({ error: 'CONNECTOR_NAME_REQUIRED' }, { status: 400 });
      }

      if (provider === 'telegram' && (!rawCfg.botToken?.trim() || !rawCfg.chatId?.trim())) {
        return NextResponse.json({ error: 'Telegram botToken and chatId required' }, { status: 400 });
      }
      if (provider === 'notion' && (!rawCfg.apiKey?.trim() || !rawCfg.databaseId?.trim())) {
        return NextResponse.json({ error: 'Notion apiKey and databaseId required' }, { status: 400 });
      }
      if (provider === 'google_sheets' || provider === 'discord' || provider === 'slack') {
        validateHttpUrl(rawCfg.webhookUrl || rawCfg.url);
      }
      if (provider === 'webhook') {
        validateHttpUrl(rawCfg.url || rawCfg.webhookUrl);
      }
      if (provider === 'email' && (!rawCfg.recipientEmail || !rawCfg.recipientEmail.includes('@'))) {
        return NextResponse.json({ error: 'Valid recipientEmail required' }, { status: 400 });
      }

      const encrypted = encryptConnectorConfig(rawCfg);
      const preview = buildConfigPreview(provider, rawCfg);

      const { data: inserted, error } = await sb
        .from('connector_integrations')
        .insert({
          organization_id: admin.organizationId,
          provider,
          name,
          encrypted_config: encrypted,
          config_preview: preview,
          status: 'untested',
          active: body.active !== false,
        })
        .select('*')
        .single();

      if (error || !inserted) {
        return NextResponse.json({ error: error?.message || 'CONNECTOR_CREATE_FAILED' }, { status: 500 });
      }

      let testResult = null;
      if (body.testNow === true) {
        testResult = await testConnectorIntegration(sb, inserted as ConnectorRow);
      }

      const { data: refreshed } = await sb
        .from('connector_integrations')
        .select(
          'id, organization_id, provider, name, config_preview, status, last_latency_ms, last_error, last_tested_at, active, created_at, updated_at'
        )
        .eq('id', inserted.id)
        .single();

      await logAudit({
        organizationId: admin.organizationId,
        actorRole: admin.role,
        action: 'automation.connector_added',
        detail: `Added connector "${name}" (${provider})`,
      });

      return NextResponse.json({ connector: refreshed, testResult }, { status: 201 });
    }

    if (kind === 'test_connector') {
      const id = String(body.id || '').trim();
      if (!id) return NextResponse.json({ error: 'CONNECTOR_ID_REQUIRED' }, { status: 400 });

      const { data: connector } = await sb
        .from('connector_integrations')
        .select('*')
        .eq('id', id)
        .eq('organization_id', admin.organizationId)
        .maybeSingle();

      if (!connector) {
        return NextResponse.json({ error: 'CONNECTOR_NOT_FOUND' }, { status: 404 });
      }

      const result = await testConnectorIntegration(sb, connector as ConnectorRow);
      return NextResponse.json(result);
    }

    if (kind === 'rule') {
      const name = String(body.name || '').trim();
      const triggerEvent = String(body.triggerEvent || '').trim();
      const connectorId = body.connectorId ? String(body.connectorId).trim() : null;
      const eventId = body.eventId ? String(body.eventId).trim() : null;
      const conditionJson = (body.conditionJson || {}) as Record<string, unknown>;
      const actionConfig = (body.actionConfig || {}) as Record<string, unknown>;

      if (!name || !triggerEvent) {
        return NextResponse.json({ error: 'RULE_NAME_AND_TRIGGER_REQUIRED' }, { status: 400 });
      }
      if (triggerEvent !== '*' && !VALID_EVENTS.includes(triggerEvent as DomainEventType)) {
        return NextResponse.json({ error: 'INVALID_TRIGGER_EVENT' }, { status: 400 });
      }

      let actionType = String(body.actionType || '').trim() as ConnectorProvider;
      if (connectorId) {
        const { data: conn } = await sb
          .from('connector_integrations')
          .select('id, provider')
          .eq('id', connectorId)
          .eq('organization_id', admin.organizationId)
          .maybeSingle();
        if (!conn) {
          return NextResponse.json({ error: 'CONNECTOR_NOT_FOUND' }, { status: 404 });
        }
        actionType = conn.provider as ConnectorProvider;
      }

      if (!VALID_PROVIDERS.includes(actionType)) {
        return NextResponse.json({ error: 'INVALID_ACTION_TYPE' }, { status: 400 });
      }

      const ev = eventId ? await resolveOrgEvent(sb, admin.organizationId, eventId) : null;

      const { data: rule, error } = await sb
        .from('automation_rules')
        .insert({
          organization_id: admin.organizationId,
          event_id: ev?.id || null,
          name,
          trigger_event: triggerEvent,
          condition_json: conditionJson,
          connector_id: connectorId,
          action_type: actionType,
          action_config: actionConfig,
          active: body.active !== false,
        })
        .select('*, connector_integrations(id, name, provider, status)')
        .single();

      if (error || !rule) {
        return NextResponse.json({ error: error?.message || 'RULE_CREATE_FAILED' }, { status: 500 });
      }

      await logAudit({
        organizationId: admin.organizationId,
        eventId: ev?.id || null,
        actorRole: admin.role,
        action: 'automation.rule_created',
        detail: `Rule "${name}" on ${triggerEvent} -> ${actionType}`,
      });

      return NextResponse.json({ rule }, { status: 201 });
    }

    if (kind === 'simulate_event') {
      const eventType = String(body.eventType || 'incident.created').trim() as DomainEventType;
      if (!VALID_EVENTS.includes(eventType)) {
        return NextResponse.json({ error: 'INVALID_EVENT_TYPE' }, { status: 400 });
      }
      const ev = await resolveOrgEvent(sb, admin.organizationId, body.eventId ? String(body.eventId) : null);
      const payload = (body.payload || {
        severity: 'critical',
        zone: 'القاعة الرئيسية',
        fullName: admin.name || 'Operations Simulator',
        description: 'Automated workflow test trigger from Event Bus Studio',
      }) as Record<string, unknown>;

      const domainEventId = await emitDomainEvent({
        organizationId: admin.organizationId,
        eventId: ev?.id || null,
        eventType,
        payload,
        processNow: body.processNow !== false,
      });

      return NextResponse.json({ ok: Boolean(domainEventId), domainEventId }, { status: 201 });
    }

    return NextResponse.json({ error: 'UNSUPPORTED_KIND' }, { status: 400 });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Automations POST error' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const admin = await getAdminSessionFromRequest(req);
  if (!admin) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });

  try {
    const body = (await req.json()) as Record<string, unknown>;
    const kind = String(body.kind || '').trim();
    const id = String(body.id || '').trim();
    if (!id || !kind) return NextResponse.json({ error: 'kind and id required' }, { status: 400 });

    const sb = getAdminSupabase();

    if (kind === 'connector') {
      const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (typeof body.active === 'boolean') updates.active = body.active;
      if (body.name) updates.name = String(body.name).trim();

      const { data, error } = await sb
        .from('connector_integrations')
        .update(updates)
        .eq('id', id)
        .eq('organization_id', admin.organizationId)
        .select(
          'id, organization_id, provider, name, config_preview, status, last_latency_ms, last_error, last_tested_at, active, created_at, updated_at'
        )
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ connector: data });
    }

    if (kind === 'rule') {
      const updates: Record<string, unknown> = {};
      if (typeof body.active === 'boolean') updates.active = body.active;
      if (body.name) updates.name = String(body.name).trim();
      const { data, error } = await sb
        .from('automation_rules')
        .update(updates)
        .eq('id', id)
        .eq('organization_id', admin.organizationId)
        .select('*, connector_integrations(id, name, provider, status)')
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ rule: data });
    }

    return NextResponse.json({ error: 'UNSUPPORTED_KIND' }, { status: 400 });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Automations PATCH error' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const admin = await getAdminSessionFromRequest(req);
  if (!admin) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });

  const kind = req.nextUrl.searchParams.get('kind');
  const id = req.nextUrl.searchParams.get('id');
  if (!kind || !id) return NextResponse.json({ error: 'kind and id required' }, { status: 400 });

  const table =
    kind === 'connector'
      ? 'connector_integrations'
      : kind === 'rule'
        ? 'automation_rules'
        : kind === 'event'
          ? 'domain_events'
          : null;

  if (!table) return NextResponse.json({ error: 'Invalid kind' }, { status: 400 });

  const sb = getAdminSupabase();
  const { error } = await sb.from(table).delete().eq('id', id).eq('organization_id', admin.organizationId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
