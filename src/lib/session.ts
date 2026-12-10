import type { NextRequest } from 'next/server';

export const ADMIN_COOKIE = 'gateos_admin_session';
export const GATE_COOKIE = 'gateos_gate_session';
export const GATE_LOCKED_COOKIE = 'gateos_gate_locked';

export type OrgRole =
  | 'super_admin'
  | 'event_admin'
  | 'pr_coordinator'
  | 'logistics_lead'
  | 'gate_staff'
  | 'cert_officer'
  | 'media_team'
  | 'exhibitor';

export interface AdminSessionPayload {
  type: 'admin';
  role: OrgRole;
  organizationId: string;
  memberId?: string;
  sponsorId?: string;
  email: string;
  name: string;
  exp: number;
}

export interface GateSessionPayload {
  type: 'gate';
  role: 'gate_staff';
  eventId: string;
  organizationId: string;
  gateName: string;
  exp: number;
}

export type SessionPayload = AdminSessionPayload | GateSessionPayload;

export function isFullAdminRole(role: string): boolean {
  return role === 'super_admin' || role === 'event_admin';
}

export function canAccessScopedApi(role: OrgRole, pathname: string): boolean {
  if (isFullAdminRole(role)) return true;
  if (pathname.startsWith('/api/staff')) return true;
  if (pathname.startsWith('/api/exhibitor')) {
    return role === 'exhibitor' || role === 'logistics_lead' || role === 'pr_coordinator';
  }
  if (pathname.startsWith('/api/admin/pr')) {
    return role === 'pr_coordinator' || role === 'media_team';
  }
  if (pathname.startsWith('/api/admin/ops')) {
    return role === 'logistics_lead';
  }
  if (pathname.startsWith('/api/admin/commerce')) {
    return isFullAdminRole(role);
  }
  if (pathname.startsWith('/api/certificates/')) {
    return role === 'cert_officer';
  }
  if (pathname === '/api/checkin' || pathname.startsWith('/api/checkin/') || pathname.startsWith('/api/gate/')) {
    return role === 'gate_staff' || role === 'logistics_lead';
  }
  return false;
}

function getSessionSecret(): string {
  return (
    process.env.ADMIN_SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    'dev-only-insecure-session-fallback'
  );
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str: string): Uint8Array {
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function importHmacKey(): Promise<CryptoKey> {
  const enc = new TextEncoder().encode(getSessionSecret());
  return crypto.subtle.importKey('raw', enc, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  const body = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const key = await importHmacKey();
  const sigBuf = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body));
  const sig = toBase64Url(new Uint8Array(sigBuf));
  return `${body}.${sig}`;
}

export async function verifySessionToken<T extends SessionPayload>(
  token: string | undefined | null,
  expectedType?: T['type']
): Promise<T | null> {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  try {
    const key = await importHmacKey();
    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      fromBase64Url(sig).buffer as ArrayBuffer,
      new TextEncoder().encode(body)
    );
    if (!valid) return null;
    const parsed = JSON.parse(new TextDecoder().decode(fromBase64Url(body))) as T;
    if (!parsed || typeof parsed.exp !== 'number' || Date.now() > parsed.exp) return null;
    if (expectedType && parsed.type !== expectedType) return null;
    return parsed;
  } catch {
    return null;
  }
}

/** Returns any authenticated staff/admin member session */
export async function getStaffSessionFromRequest(req: NextRequest): Promise<AdminSessionPayload | null> {
  const token = req.cookies.get(ADMIN_COOKIE)?.value;
  return verifySessionToken<AdminSessionPayload>(token, 'admin');
}

/** Strict full-admin session check (super_admin | event_admin only) */
export async function getAdminSessionFromRequest(req: NextRequest): Promise<AdminSessionPayload | null> {
  const sess = await getStaffSessionFromRequest(req);
  if (!sess || !isFullAdminRole(sess.role)) return null;
  return sess;
}

export async function getGateOrAdminFromRequest(
  req: NextRequest
): Promise<AdminSessionPayload | GateSessionPayload | null> {
  const staff = await getStaffSessionFromRequest(req);
  if (staff && (isFullAdminRole(staff.role) || staff.role === 'gate_staff' || staff.role === 'logistics_lead')) {
    return staff;
  }
  const gateToken = req.cookies.get(GATE_COOKIE)?.value;
  return verifySessionToken<GateSessionPayload>(gateToken, 'gate');
}

const buckets = new Map<string, number[]>();

export function checkRateLimit(
  key: string,
  maxRequests = 15,
  windowMs = 60_000
): { ok: boolean; remaining: number; retryAfterSec: number } {
  const now = Date.now();
  const windowStart = now - windowMs;
  const timestamps = (buckets.get(key) || []).filter((t) => t > windowStart);

  if (timestamps.length >= maxRequests) {
    const oldest = timestamps[0] || now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    buckets.set(key, timestamps);
    return { ok: false, remaining: 0, retryAfterSec };
  }

  timestamps.push(now);
  buckets.set(key, timestamps);

  if (buckets.size > 5000) {
    for (const [k, list] of buckets.entries()) {
      if (!list.some((t) => t > windowStart)) buckets.delete(k);
    }
  }

  return { ok: true, remaining: Math.max(0, maxRequests - timestamps.length), retryAfterSec: 0 };
}

export function getClientIp(req: NextRequest): string {
  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return req.headers.get('x-real-ip') || 'unknown';
}
