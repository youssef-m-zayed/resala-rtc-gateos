import { NextRequest, NextResponse } from 'next/server';
import {
  ADMIN_COOKIE,
  GATE_COOKIE,
  getAdminSessionFromRequest,
  getGateOrAdminFromRequest,
} from '@/lib/session';

export async function GET(req: NextRequest) {
  const admin = await getAdminSessionFromRequest(req);
  const gateOrAdmin = await getGateOrAdminFromRequest(req);
  return NextResponse.json({
    admin: admin
      ? { role: admin.role, name: admin.name, email: admin.email, organizationId: admin.organizationId }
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
  return res;
}
