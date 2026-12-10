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

const RESERVED_PREFIXES = [
  '/admin',
  '/staff',
  '/exhibitor',
  '/login',
  '/signup',
  '/register',
  '/claim',
  '/verify',
  '/gate',
  '/projector',
  '/live',
  '/feedback',
  '/network',
  '/pass',
  '/speaker',
  '/api',
  '/_next',
  '/favicon.ico',
  '/manifest.json',
  '/sw.js',
  '/icon.svg',
];

async function resolveCustomDomainSlug(hostHeader: string | null): Promise<string | null> {
  if (!hostHeader) return null;
  const host = hostHeader.toLowerCase().split(':')[0];
  if (
    !host ||
    host === 'localhost' ||
    host.startsWith('127.') ||
    host.endsWith('.vercel.app')
  ) {
    return null;
  }
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) return null;

  try {
    const res = await fetch(
      `${supabaseUrl}/rest/v1/organizations?custom_domain=eq.${encodeURIComponent(host)}&select=slug&limit=1`,
      {
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
        },
        next: { revalidate: 60 },
      }
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{ slug?: string }>;
    return rows?.[0]?.slug || null;
  } catch {
    return null;
  }
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  const adminToken = req.cookies.get(ADMIN_COOKIE)?.value;
  const gateToken = req.cookies.get(GATE_COOKIE)?.value;

  const staffSession = await verifySessionToken<AdminSessionPayload>(adminToken, 'admin');
  const gateSession = await verifySessionToken<GateSessionPayload>(gateToken, 'gate');

  // 0. Custom domain white-label tenant rewrite (only on non-platform hosts and non-reserved routes)
  const isReserved = RESERVED_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  if (!isReserved) {
    const customSlug = await resolveCustomDomainSlug(req.headers.get('host'));
    if (customSlug) {
      const targetPath = pathname === '/' ? `/${customSlug}` : `/${customSlug}${pathname}`;
      const rewriteUrl = req.nextUrl.clone();
      rewriteUrl.pathname = targetPath;
      return NextResponse.rewrite(rewriteUrl);
    }
  }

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

  // 1b. Protect /exhibitor lead scanner portal
  if (pathname === '/exhibitor' || pathname.startsWith('/exhibitor/')) {
    if (!staffSession) {
      const loginUrl = new URL('/login', req.url);
      loginUrl.searchParams.set('next', pathname);
      loginUrl.searchParams.set('tab', 'staff');
      return NextResponse.redirect(loginUrl);
    }
    if (!canAccessScopedApi(staffSession.role, '/api/exhibitor')) {
      return NextResponse.redirect(new URL('/staff', req.url));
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
      return NextResponse.redirect(
        new URL(staffSession.role === 'exhibitor' ? '/exhibitor' : '/staff', req.url)
      );
    }
    return NextResponse.next();
  }

  // 3. Protect Staff, Exhibitor & Role-Scoped REST APIs
  if (pathname.startsWith('/api/staff/')) {
    if (!staffSession) {
      return NextResponse.json({ error: 'STAFF_AUTH_REQUIRED' }, { status: 401 });
    }
    return NextResponse.next();
  }

  if (pathname.startsWith('/api/exhibitor')) {
    if (!staffSession) {
      return NextResponse.json({ error: 'EXHIBITOR_AUTH_REQUIRED' }, { status: 401 });
    }
    if (!canAccessScopedApi(staffSession.role, pathname)) {
      return NextResponse.json({ error: 'FORBIDDEN_ROLE' }, { status: 403 });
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
    '/((?!_next/static|_next/image|favicon.ico|manifest.json|sw.js|icon.svg).*)',
  ],
};
