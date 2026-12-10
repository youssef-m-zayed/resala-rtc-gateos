import { NextRequest, NextResponse } from 'next/server';
import {
  ADMIN_COOKIE,
  GATE_COOKIE,
  verifySessionToken,
  type AdminSessionPayload,
  type GateSessionPayload,
} from '@/lib/session';

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  const adminToken = req.cookies.get(ADMIN_COOKIE)?.value;
  const gateToken = req.cookies.get(GATE_COOKIE)?.value;

  const adminSession = await verifySessionToken<AdminSessionPayload>(adminToken, 'admin');
  const gateSession = await verifySessionToken<GateSessionPayload>(gateToken, 'gate');

  // 1. Protect Admin Console pages (/admin/*)
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    if (!adminSession) {
      const loginUrl = new URL('/login', req.url);
      loginUrl.searchParams.set('next', pathname);
      if (gateSession) loginUrl.searchParams.set('reason', 'admin_required');
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  // 2. Protect Admin REST APIs (/api/attendees/*, /api/certificates/*, /api/tickets/dispatch, /api/admin/*)
  const isAdminApi =
    pathname.startsWith('/api/attendees/') ||
    pathname.startsWith('/api/certificates/') ||
    pathname.startsWith('/api/admin/') ||
    pathname === '/api/tickets/dispatch' ||
    pathname === '/api/tickets/dispatch-bulk';

  if (isAdminApi) {
    if (!adminSession) {
      const status = gateSession ? 403 : 401;
      return NextResponse.json(
        { error: gateSession ? 'FORBIDDEN_GATE_SESSION' : 'UNAUTHORIZED' },
        { status }
      );
    }
    return NextResponse.next();
  }

  // 3. Protect Gate Check-in & Sync APIs (/api/checkin, /api/checkin/sync, /api/gate/*)
  const isGateApi =
    pathname === '/api/checkin' ||
    pathname.startsWith('/api/checkin/') ||
    pathname.startsWith('/api/gate/');

  if (isGateApi) {
    if (!adminSession && !gateSession) {
      return NextResponse.json({ error: 'GATE_AUTH_REQUIRED' }, { status: 401 });
    }
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/admin/:path*',
    '/api/admin/:path*',
    '/api/attendees/:path*',
    '/api/certificates/:path*',
    '/api/tickets/dispatch',
    '/api/tickets/dispatch-bulk',
    '/api/checkin/:path*',
    '/api/gate/:path*',
  ],
};
