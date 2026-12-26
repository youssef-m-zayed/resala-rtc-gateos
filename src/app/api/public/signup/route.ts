import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { hashApiKey } from '@/lib/crypto';
import { normalizeEmail } from '@/lib/phone';
import { ADMIN_COOKIE, checkRateLimit, getClientIp, signSessionToken } from '@/lib/session';
import { sendEmailWithFallback } from '@/lib/email-router';
import { logAudit } from '@/lib/realtime';

function toSlug(input: string, fallbackPrefix = 'org'): string {
  const ascii = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36);
  return ascii || `${fallbackPrefix}-${crypto.randomInt(1000, 9999)}`;
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`org_signup:${ip}`, 10, 60 * 60_000);
    if (!rl.ok) {
      return NextResponse.json(
        { error: 'تم تجاوز الحد المسموح لإنشاء المنظمات، يرجى المحاولة لاحقاً' },
        { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
      );
    }

    const body = await req.json();
    const orgName = String(body.orgName || '').trim();
    const requestedSlug = body.orgSlug ? String(body.orgSlug).trim() : '';
    const fullName = String(body.fullName || '').trim();
    const email = normalizeEmail(String(body.email || ''));
    const password = String(body.password || '').trim();
    const eventName = String(body.eventName || '').trim() || `${orgName} Annual Event`;
    const eventDate = String(body.eventDate || '').trim() || new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10);
    const venue = String(body.venue || '').trim() || 'Main Convention Center';
    const accentColor =
      typeof body.accentColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(body.accentColor)
        ? body.accentColor
        : '#0071E3';

    if (orgName.length < 2) {
      return NextResponse.json({ error: 'أدخل اسم المنظمة أو الشركة (حرفين على الأقل)' }, { status: 400 });
    }
    if (fullName.length < 2) {
      return NextResponse.json({ error: 'أدخل اسمك الكامل' }, { status: 400 });
    }
    if (!email.includes('@')) {
      return NextResponse.json({ error: 'أدخل بريداً إلكترونياً صالحاً' }, { status: 400 });
    }
    if (password.length < 6) {
      return NextResponse.json({ error: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل' }, { status: 400 });
    }

    const sb = getAdminSupabase();

    // Prevent duplicate member emails globally across org super_admins for clean login routing
    const { data: existingMember } = await sb
      .from('organization_members')
      .select('id')
      .ilike('email', email)
      .limit(1)
      .maybeSingle();

    if (existingMember) {
      return NextResponse.json(
        { error: 'هذا البريد الإلكتروني مسجل بالفعل في منظمة أخرى. يمكنك تسجيل الدخول مباشرة.' },
        { status: 409 }
      );
    }

    let orgSlug = requestedSlug ? toSlug(requestedSlug) : toSlug(orgName);
    const { data: existingSlug } = await sb
      .from('organizations')
      .select('id')
      .eq('slug', orgSlug)
      .maybeSingle();

    if (existingSlug) {
      if (requestedSlug) {
        return NextResponse.json({ error: 'الرابط المختصر للمنظمة مستخدم بالفعل، اختر رابطاً آخر' }, { status: 409 });
      }
      orgSlug = `${orgSlug}-${crypto.randomInt(100, 999)}`;
    }

    const { data: org, error: orgErr } = await sb
      .from('organizations')
      .insert({
        slug: orgSlug,
        name: orgName,
        accent_color: accentColor,
        plan: 'pro',
      })
      .select()
      .single();

    if (orgErr || !org) {
      return NextResponse.json({ error: orgErr?.message || 'SIGNUP_ORG_ERROR' }, { status: 500 });
    }

    let authUserId: string = crypto.randomUUID();
    const { data: createdAuth, error: authErr } = await sb.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName, org_name: org.name },
    });
    if (!authErr && createdAuth.user) {
      authUserId = createdAuth.user.id;
    }

    const { data: member, error: memErr } = await sb
      .from('organization_members')
      .insert({
        organization_id: org.id,
        user_id: authUserId,
        email,
        full_name: fullName,
        role: 'super_admin',
        committee: 'الإدارة العليا',
        assigned_zone: 'الكل',
        access_pin_hash: hashApiKey(password),
      })
      .select()
      .single();

    if (memErr || !member) {
      await sb.from('organizations').delete().eq('id', org.id);
      return NextResponse.json({ error: memErr?.message || 'SIGNUP_MEMBER_ERROR' }, { status: 500 });
    }

    const evSlug = `${toSlug(eventName, 'event')}-${new Date().getFullYear()}`;
    const { data: ev, error: evErr } = await sb
      .from('events')
      .insert({
        organization_id: org.id,
        slug: evSlug,
        name: eventName,
        event_date: eventDate,
        event_time: '10:00 AM',
        venue,
        capacity: 1000,
        accent_color: accentColor,
        categories: ['مشارك عام', 'طالب', 'شخصية عامة / VIP', 'شريك / عارض'],
        signatory_name: fullName,
        signatory_title: orgName,
        status: 'active',
        allow_public_registration: true,
      })
      .select()
      .single();

    if (evErr || !ev) {
      await sb.from('organizations').delete().eq('id', org.id);
      return NextResponse.json({ error: evErr?.message || 'SIGNUP_EVENT_ERROR' }, { status: 500 });
    }

    // Create default Free Tier cleanly so Checkout displays a ready option immediately
    await sb.from('ticket_tiers').insert({
      organization_id: org.id,
      event_id: ev.id,
      name: 'تذكرة حضور مجانية / Standard Pass',
      description: 'دخول شامل لقاعات الفعالية الرئيسية والشهادة الرقمية الموثقة',
      price_cents: 0,
      currency: 'EGP',
      quota: 500,
      active: true,
      sort_order: 0,
    });

    await logAudit({
      organizationId: org.id,
      eventId: ev.id,
      actorRole: 'super_admin',
      action: 'organization.onboarded',
      detail: `Created SaaS tenant ${org.name} (/${org.slug}/${ev.slug}) by ${email}`,
    });

    const token = await signSessionToken({
      type: 'admin',
      role: 'super_admin',
      organizationId: org.id,
      memberId: member.id,
      email,
      name: fullName,
      exp: Date.now() + 1000 * 60 * 60 * 12,
    });

    const loginUrl = `${req.nextUrl.origin}/login?tab=supabase&email=${encodeURIComponent(email)}`;
    const welcomeRes = await sendEmailWithFallback({
      organizationId: org.id,
      to: email,
      subject: `مرحباً بك في GateOS — تم إطلاق منظمة ${org.name}`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#ffffff;border:1px solid #e5e7eb;border-radius:14px">
          <h2 style="margin:0 0 8px;color:#111827">تم تجهيز مساحة عمل ${org.name}</h2>
          <p style="color:#4b5563;font-size:14px">أهلاً ${fullName}، تم إنشاء منظمتك وأول فعالية (${ev.name}) بنجاح.</p>
          <p style="margin:16px 0"><a href="${loginUrl}" style="display:inline-block;padding:10px 18px;background:#0071e3;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:bold">الدخول إلى لوحة الإدارة</a></p>
          <p style="color:#6b7280;font-size:12px">الرابط العام للفعالية: ${req.nextUrl.origin}/${org.slug}/${ev.slug}</p>
        </div>
      `,
      routingStrategy: 'priority_failover',
    }).catch(() => ({ ok: false, provider: 'none', error: 'Send skipped' }));

    const res = NextResponse.json(
      {
        ok: true,
        organization: org,
        event: { id: ev.id, slug: ev.slug, name: ev.name, event_date: ev.event_date, venue: ev.venue },
        publicUrl: `/${org.slug}/${ev.slug}`,
        redirectTo: '/admin',
        welcomeEmail: {
          sent: Boolean(welcomeRes?.ok),
          provider: welcomeRes?.provider || 'none',
        },
      },
      { status: 201 }
    );

    res.cookies.set(ADMIN_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 12,
    });

    return res;
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Signup failed' },
      { status: 500 }
    );
  }
}
