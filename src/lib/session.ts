import type { NextRequest } from 'next/server';

export const ADMIN_COOKIE = 'gateos_admin_session';
export const GATE_COOKIE = 'gateos_gate_session';

export interface AdminSessionPayload {
  type: 'admin';
  role: 'super_admin' | 'event_admin';
  organizationId: string;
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

export async function getAdminSessionFromRequest(req: NextRequest): Promise<AdminSessionPayload | null> {
  const token = req.cookies.get(ADMIN_COOKIE)?.value;
  return verifySessionToken<AdminSessionPayload>(token, 'admin');
}

export async function getGateOrAdminFromRequest(
  req: NextRequest
): Promise<AdminSessionPayload | GateSessionPayload | null> {
  const admin = await getAdminSessionFromRequest(req);
  if (admin) return admin;
  const gateToken = req.cookies.get(GATE_COOKIE)?.value;
  return verifySessionToken<GateSessionPayload>(gateToken, 'gate');
}

// Lightweight sliding-window rate limiter per IP/route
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

  // Prevent unbounded memory growth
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
