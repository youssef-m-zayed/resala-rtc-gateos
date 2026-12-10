import type { NextRequest } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { hashApiKey } from '@/lib/crypto';
import { getAdminSupabase } from '@/lib/supabase';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function resolveOrganizationBySlugOrDomain(
  sb: SupabaseClient,
  opts: { orgSlug?: string | null; host?: string | null }
) {
  const cleanSlug = opts.orgSlug?.trim().toLowerCase();
  if (cleanSlug) {
    const { data } = await sb
      .from('organizations')
      .select('id, slug, name, logo_url, accent_color, custom_domain, plan')
      .eq('slug', cleanSlug)
      .maybeSingle();
    if (data) return data;
  }

  const cleanHost = opts.host?.trim().toLowerCase().split(':')[0];
  if (
    cleanHost &&
    !cleanHost.includes('localhost') &&
    !cleanHost.startsWith('127.') &&
    !cleanHost.endsWith('.vercel.app')
  ) {
    const { data } = await sb
      .from('organizations')
      .select('id, slug, name, logo_url, accent_color, custom_domain, plan')
      .eq('custom_domain', cleanHost)
      .maybeSingle();
    if (data) return data;
  }

  return null;
}

export async function resolveOrgEvent(
  sb: SupabaseClient,
  organizationId: string,
  eventId?: string | null
) {
  let query = sb
    .from('events')
    .select('*')
    .eq('organization_id', organizationId)
    .order('created_at', { ascending: true })
    .limit(1);

  if (eventId && UUID_RE.test(eventId)) {
    query = sb
      .from('events')
      .select('*')
      .eq('organization_id', organizationId)
      .eq('id', eventId)
      .limit(1);
  }

  const { data, error } = await query;
  if (error || !data?.[0]) return null;
  return data[0];
}

export async function resolvePublicEvent(
  sb: SupabaseClient,
  eventRef?: string | null,
  orgSlug?: string | null
) {
  let scopedOrgId: string | null = null;
  if (orgSlug && orgSlug.trim()) {
    const { data: orgRow } = await sb
      .from('organizations')
      .select('id')
      .eq('slug', orgSlug.trim().toLowerCase())
      .maybeSingle();
    if (!orgRow) return null;
    scopedOrgId = orgRow.id;
  }

  if (eventRef && eventRef.trim()) {
    const clean = eventRef.trim();
    let q = UUID_RE.test(clean)
      ? sb.from('events').select('*').eq('id', clean)
      : sb.from('events').select('*').eq('slug', clean);
    if (scopedOrgId) q = q.eq('organization_id', scopedOrgId);
    const { data } = await q.limit(1);
    if (data?.[0]) return data[0];
  }

  let activeQ = sb.from('events').select('*').eq('status', 'active').order('created_at', { ascending: true }).limit(1);
  if (scopedOrgId) activeQ = activeQ.eq('organization_id', scopedOrgId);
  const { data } = await activeQ;
  if (data?.[0]) return data[0];

  let fbQ = sb.from('events').select('*').order('created_at', { ascending: true }).limit(1);
  if (scopedOrgId) fbQ = fbQ.eq('organization_id', scopedOrgId);
  const { data: fallback } = await fbQ;
  return fallback?.[0] || null;
}

export async function authenticateApiKeyFromRequest(
  req: NextRequest
): Promise<{ organizationId: string; keyId: string; scopes: string[] } | null> {
  const headerKey =
    req.headers.get('x-api-key') ||
    (req.headers.get('authorization')?.startsWith('Bearer rtc_live_')
      ? req.headers.get('authorization')!.slice(7)
      : '');
  if (!headerKey || !headerKey.trim()) return null;

  const hash = hashApiKey(headerKey);
  const sb = getAdminSupabase();
  const { data: keyRow } = await sb
    .from('api_keys')
    .select('id, organization_id, scopes, revoked_at')
    .eq('key_hash', hash)
    .is('revoked_at', null)
    .maybeSingle();

  if (!keyRow) return null;

  await sb
    .from('api_keys')
    .update({ last_used_at: new Date().toISOString() })
    .eq('id', keyRow.id);

  return {
    organizationId: keyRow.organization_id,
    keyId: keyRow.id,
    scopes: Array.isArray(keyRow.scopes) ? keyRow.scopes.map(String) : [],
  };
}
