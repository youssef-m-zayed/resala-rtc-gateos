import { NextRequest, NextResponse } from 'next/server';
import {
  ADMIN_COOKIE,
  GATE_COOKIE,
  GATE_LOCKED_COOKIE,
  getGateOrAdminFromRequest,
  getStaffSessionFromRequest,
} from '@/lib/session';

export async function GET(req: NextRequest) {
  const staff = await getStaffSessionFromRequest(req);
  const gateOrAdmin = await getGateOrAdminFromRequest(req);
  return NextResponse.json({
    admin: staff
      ? {
          role: staff.role,
          name: staff.name,
          email: staff.email,
          memberId: staff.memberId || null,
          organizationId: staff.organizationId,
        }
      : null,
    gate:
      gateOrAdmin && gateOrAdmin.type === 'gate'
        ? { role: gateOrAdmin.role, eventId: gateOrAdmin.eventId, gateName: gateOrAdmin.gateName }
        : null,
  });
}

export async function POST(req: NextRequest) {
  let scope = 'all';
  try {
    const body = await req.json();
    scope = String(body.scope || 'all');
  } catch {
    // Allow empty body
  }

  const res = NextResponse.json({ ok: true });
  if (scope === 'all' || scope === 'admin') {
    res.cookies.set(ADMIN_COOKIE, '', { path: '/', maxAge: 0 });
  }
  if (scope === 'all' || scope === 'gate') {
    res.cookies.set(GATE_COOKIE, '', { path: '/', maxAge: 0 });
  }
  if (scope === 'gate') {
    // Explicit lock persists across reloads even if an Admin session is active
    res.cookies.set(GATE_LOCKED_COOKIE, '1', {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 12,
    });
  } else if (scope === 'all') {
    res.cookies.set(GATE_LOCKED_COOKIE, '', { path: '/', maxAge: 0 });
  }
  return res;
}
