import { NextRequest, NextResponse } from 'next/server';
import { ADMIN_COOKIE, GATE_COOKIE } from '@/lib/session';

export async function POST(req: NextRequest) {
  let scope = 'all';
  try {
    const body = await req.json();
    scope = String(body.scope || 'all');
  } catch {
    // Empty body clears all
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
