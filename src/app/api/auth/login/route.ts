import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { getAdminSupabase } from '@/lib/supabase';
import { logAudit } from '@/lib/realtime';
import { hashApiKey } from '@/lib/crypto';
import {
  ADMIN_COOKIE,
  checkRateLimit,
  getClientIp,
  isFullAdminRole,
  signSessionToken,
  type OrgRole,
} from '@/lib/session';

function safeEquals(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return crypto.timingSafeEqual(ab, bb);
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`admin_login:${ip}`, 15, 60_000);
    if (!rl.ok) {
      return NextResponse.json(
        { error: 'TOO_MANY_ATTEMPTS', retryAfter: rl.retryAfterSec },
        { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
      );
    }

    const body = await req.json();
    const mode = String(body.mode || 'code');
    const orgSlug = body.orgSlug ? String(body.orgSlug).trim().toLowerCase() : '';
    const sb = getAdminSupabase();

    let organizationId = '';
    let role: OrgRole = 'super_admin';
    let email = 'admin@gateos.app';
    let name = 'Admin';
    let memberId: string | undefined;
    let sponsorId: string | undefined;
    const extraCookies: Array<{ name: string; value: string; options: Record<string, unknown> }> = [];

    if (mode === 'supabase' || mode === 'member') {
      const userEmail = String(body.email || '').trim().toLowerCase();
      const passwordOrPin = String(body.password || body.pin || '');
      if (!userEmail || !passwordOrPin) {
        return NextResponse.json({ error: 'EMAIL_AND_PASSWORD_REQUIRED' }, { status: 400 });
      }

      let memQuery = sb
        .from('organization_members')
        .select('id, organization_id, role, full_name, email, access_pin_hash, sponsor_id, organizations(id, slug, name)')
        .ilike('email', userEmail);

      if (orgSlug) {
        const { data: scopedOrg } = await sb
          .from('organizations')
          .select('id')
          .eq('slug', orgSlug)
          .maybeSingle();
        if (!scopedOrg) {
          return NextResponse.json({ error: 'ORGANIZATION_NOT_FOUND' }, { status: 404 });
        }
        memQuery = memQuery.eq('organization_id', scopedOrg.id);
      }

      const { data: candidates } = await memQuery.order('created_at', { ascending: false }).limit(5);
      const member = (candidates || []).find(
        (m) => Boolean(m.access_pin_hash) && safeEquals(hashApiKey(passwordOrPin), String(m.access_pin_hash))
      ) || candidates?.[0];

      if (!member) {
        return NextResponse.json({ error: 'INVALID_CREDENTIALS' }, { status: 401 });
      }

      const pinHashMatch =
        Boolean(member.access_pin_hash) &&
        safeEquals(hashApiKey(passwordOrPin), String(member.access_pin_hash));

      if (!pinHashMatch) {
        const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
        const supabaseKey =
          process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
          process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

        const authClient = createServerClient(supabaseUrl, supabaseKey, {
          cookies: {
            getAll: () => req.cookies.getAll(),
            setAll: (cookiesToSet) => {
              cookiesToSet.forEach((c) => extraCookies.push(c));
            },
          },
        });

        const { data: authData, error: authErr } = await authClient.auth.signInWithPassword({
          email: userEmail,
          password: passwordOrPin,
        });

        if (authErr || !authData.user) {
          return NextResponse.json({ error: 'INVALID_CREDENTIALS' }, { status: 401 });
        }
      }

      organizationId = member.organization_id;
      role = member.role as OrgRole;
      email = member.email;
      name = member.full_name || member.email;
      memberId = member.id;
      sponsorId = member.sponsor_id || undefined;
    } else {
      const accessCode = String(body.accessCode || '').trim();
      const expectedCode = process.env.ADMIN_ACCESS_CODE || 'RTC-ADMIN-2026';
      if (!accessCode || !safeEquals(accessCode, expectedCode)) {
        return NextResponse.json({ error: 'INVALID_ACCESS_CODE' }, { status: 401 });
      }

      let orgQuery = sb.from('organizations').select('id, name, slug').limit(1);
      if (orgSlug) {
        orgQuery = sb.from('organizations').select('id, name, slug').eq('slug', orgSlug).limit(1);
      } else {
        orgQuery = sb.from('organizations').select('id, name, slug').order('created_at', { ascending: true }).limit(1);
      }
      const { data: orgRows } = await orgQuery;
      const org = orgRows?.[0];
      if (!org) {
        return NextResponse.json({ error: 'ORGANIZATION_NOT_CONFIGURED' }, { status: 500 });
      }
      organizationId = org.id;
      role = 'super_admin';
      email = `superadmin@${org.slug || 'gateos'}.app`;
      name = 'Super Admin';
    }

    const token = await signSessionToken({
      type: 'admin',
      role,
      organizationId,
      memberId,
      sponsorId,
      email,
      name,
      exp: Date.now() + 1000 * 60 * 60 * 12,
    });

    await logAudit({
      organizationId,
      actorRole: role,
      action: 'staff.login',
      detail: `Session started (${mode}) for ${email} [${role}]`,
      metadata: { ip, email, role },
    });

    const redirectTo =
      role === 'exhibitor' ? '/exhibitor' : isFullAdminRole(role) ? '/admin' : '/staff';

    const res = NextResponse.json({
      ok: true,
      role,
      name,
      email,
      memberId,
      sponsorId,
      organizationId,
      redirectTo,
    });
    res.cookies.set(ADMIN_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 12,
    });
    for (const c of extraCookies) {
      res.cookies.set(c.name, c.value, c.options as Record<string, unknown>);
    }
    return res;
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'LOGIN_FAILED' },
      { status: 500 }
    );
  }
}
