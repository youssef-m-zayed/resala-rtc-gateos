import { NextRequest, NextResponse } from 'next/server';
import {
  ADMIN_COOKIE,
  GATE_COOKIE,
  canAccessScopedApi,
  isFullAdminRole,
  verifySessionToken,
  type AdminSessionPayload,
  type GateSessionPayload,
} from '@/lib/session';

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  const adminToken = req.cookies.get(ADMIN_COOKIE)?.value;
  const gateToken = req.cookies.get(GATE_COOKIE)?.value;

  const staffSession = await verifySessionToken<AdminSessionPayload>(adminToken, 'admin');
  const gateSession = await verifySessionToken<GateSessionPayload>(gateToken, 'gate');

  // 1. Protect /staff personal organizer portal
  if (pathname === '/staff' || pathname.startsWith('/staff/')) {
    if (!staffSession) {
      const loginUrl = new URL('/login', req.url);
      loginUrl.searchParams.set('next', pathname);
      loginUrl.searchParams.set('tab', 'staff');
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  // 2. Protect Admin Console pages (/admin/*)
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    if (!staffSession) {
      const loginUrl = new URL('/login', req.url);
      loginUrl.searchParams.set('next', pathname);
      if (gateSession) loginUrl.searchParams.set('reason', 'admin_required');
      return NextResponse.redirect(loginUrl);
    }
    if (!isFullAdminRole(staffSession.role)) {
      return NextResponse.redirect(new URL('/staff', req.url));
    }
    return NextResponse.next();
  }

  // 3. Protect Staff & Role-Scoped REST APIs
  if (pathname.startsWith('/api/staff/')) {
    if (!staffSession) {
      return NextResponse.json({ error: 'STAFF_AUTH_REQUIRED' }, { status: 401 });
    }
    return NextResponse.next();
  }

  const isAdminOrScopedApi =
    pathname.startsWith('/api/attendees/') ||
    pathname.startsWith('/api/certificates/') ||
    pathname.startsWith('/api/admin/') ||
    pathname === '/api/tickets/dispatch' ||
    pathname === '/api/tickets/dispatch-bulk';

  if (isAdminOrScopedApi) {
    if (!staffSession) {
      const status = gateSession ? 403 : 401;
      return NextResponse.json(
        { error: gateSession ? 'FORBIDDEN_GATE_SESSION' : 'UNAUTHORIZED' },
        { status }
      );
    }
    if (!canAccessScopedApi(staffSession.role, pathname)) {
      return NextResponse.json({ error: 'FORBIDDEN_ROLE' }, { status: 403 });
    }
    return NextResponse.next();
  }

  // 4. Protect Gate Check-in & Sync APIs
  const isGateApi =
    pathname === '/api/checkin' ||
    pathname.startsWith('/api/checkin/') ||
    pathname.startsWith('/api/gate/');

  if (isGateApi) {
    const allowedStaff =
      staffSession &&
      (isFullAdminRole(staffSession.role) ||
        staffSession.role === 'gate_staff' ||
        staffSession.role === 'logistics_lead');
    if (!allowedStaff && !gateSession) {
      return NextResponse.json({ error: 'GATE_AUTH_REQUIRED' }, { status: 401 });
    }
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/admin/:path*',
    '/staff/:path*',
    '/api/admin/:path*',
    '/api/staff/:path*',
    '/api/attendees/:path*',
    '/api/certificates/:path*',
    '/api/tickets/dispatch',
    '/api/tickets/dispatch-bulk',
    '/api/checkin/:path*',
    '/api/gate/:path*',
  ],
};
