import type { NextRequest } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { hashApiKey } from '@/lib/crypto';
import { getAdminSupabase } from '@/lib/supabase';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
  eventRef?: string | null
) {
  if (eventRef && eventRef.trim()) {
    const clean = eventRef.trim();
    const q = UUID_RE.test(clean)
      ? sb.from('events').select('*').eq('id', clean).limit(1)
      : sb.from('events').select('*').eq('slug', clean).limit(1);
    const { data } = await q;
    if (data?.[0]) return data[0];
  }

  const { data } = await sb
    .from('events')
    .select('*')
    .eq('status', 'active')
    .order('created_at', { ascending: true })
    .limit(1);
  if (data?.[0]) return data[0];

  const { data: fallback } = await sb
    .from('events')
    .select('*')
    .order('created_at', { ascending: true })
    .limit(1);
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
