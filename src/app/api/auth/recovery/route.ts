import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { getAdminSupabase } from '@/lib/supabase';
import { hashApiKey } from '@/lib/crypto';
import { sendEmailWithFallback } from '@/lib/email-router';
import { logAudit } from '@/lib/realtime';
import {
  ADMIN_COOKIE,
  checkRateLimit,
  getClientIp,
  isFullAdminRole,
  signSessionToken,
  type OrgRole,
} from '@/lib/session';

const RECOVERY_COOKIE = 'gateos_pw_recovery';

function getRecoverySecret(): string {
  return (
    process.env.ADMIN_SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    'dev-only-recovery-secret'
  );
}

function signRecoveryPayload(payload: Record<string, unknown>): string {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', getRecoverySecret()).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyRecoveryPayload(token: string): Record<string, unknown> | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const expected = crypto.createHmac('sha256', getRecoverySecret()).update(parts[0]).digest('base64url');
  if (parts[1].length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(parts[1]), Buffer.from(expected))) return null;
  try {
    const parsed = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8')) as Record<string, unknown>;
    if (typeof parsed.exp !== 'number' || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`pw_recovery:${ip}`, 8, 60_000);
    if (!rl.ok) {
      return NextResponse.json(
        { error: 'تم إرسال طلبات كثيرة، حاول بعد دقيقة' },
        { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
      );
    }

    const body = await req.json();
    const action = String(body.action || 'request');
    const sb = getAdminSupabase();

    if (action === 'request') {
      const email = String(body.email || '').trim().toLowerCase();
      if (!email || !email.includes('@')) {
        return NextResponse.json({ error: 'يرجى إدخال بريد إلكتروني صحيح' }, { status: 400 });
      }

      const { data: members } = await sb
        .from('organization_members')
        .select('id, organization_id, user_id, email, full_name, role, organizations(name, slug)')
        .ilike('email', email)
        .order('created_at', { ascending: false })
        .limit(1);

      const member = members?.[0];
      if (!member) {
        return NextResponse.json(
          { error: 'هذا البريد غير مسجل في أي منظمة حتى الآن — يمكنك إنشاء منظمة جديدة من صفحة التسجيل.' },
          { status: 404 }
        );
      }

      const code = String(crypto.randomInt(100000, 999999));
      const codeHash = hashApiKey(`${email}:${code}`);
      const orgObj = Array.isArray(member.organizations) ? member.organizations[0] : member.organizations;
      const orgName = (orgObj as { name?: string } | null)?.name || 'GateOS';

      const mailRes = await sendEmailWithFallback({
        organizationId: member.organization_id,
        to: email,
        subject: `رمز استعادة كلمة المرور — ${orgName} (${code})`,
        html: `
          <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#ffffff;border:1px solid #e5e7eb;border-radius:14px">
            <h2 style="margin:0 0 8px;color:#111827">استعادة الدخول إلى ${orgName}</h2>
            <p style="color:#4b5563;font-size:14px">أهلاً ${member.full_name || email}، استخدم الرمز التالي لتعيين كلمة مرور جديدة والدخول إلى حسابك خلال 15 دقيقة:</p>
            <div style="margin:20px 0;padding:14px;text-align:center;font-size:28px;letter-spacing:6px;font-weight:700;background:#f3f4f6;border-radius:10px;color:#0071e3">${code}</div>
            <p style="color:#6b7280;font-size:12px">إذا لم تطلب هذا التغيير يمكنك تجاهل الرسالة بأمان.</p>
          </div>
        `,
        routingStrategy: 'priority_failover',
      });

      if (mailRes.ok) {
        const token = signRecoveryPayload({
          memberId: member.id,
          organizationId: member.organization_id,
          email,
          codeHash,
          exp: Date.now() + 15 * 60 * 1000,
        });

        await logAudit({
          organizationId: member.organization_id,
          actorRole: member.role,
          action: 'staff.recovery_sent',
          detail: `Sent 6-digit recovery code to ${email} via ${mailRes.provider}`,
        });

        const res = NextResponse.json({
          ok: true,
          sent: true,
          method: 'otp',
          provider: mailRes.provider,
          message: 'تم إرسال رمز التحقق (6 أرقام) إلى بريدك الإلكتروني بنجاح.',
        });
        res.cookies.set(RECOVERY_COOKIE, token, {
          httpOnly: true,
          sameSite: 'lax',
          secure: process.env.NODE_ENV === 'production',
          path: '/',
          maxAge: 15 * 60,
        });
        return res;
      }

      // Secondary fallback: try Supabase Auth built-in resetPasswordForEmail if Auth user exists
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const supabaseAnon =
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if (supabaseUrl && supabaseAnon) {
        const anonClient = createClient(supabaseUrl, supabaseAnon);
        const { error: resetErr } = await anonClient.auth.resetPasswordForEmail(email, {
          redirectTo: `${req.nextUrl.origin}/login?tab=supabase&email=${encodeURIComponent(email)}`,
        });
        if (!resetErr) {
          return NextResponse.json({
            ok: true,
            sent: true,
            method: 'supabase_link',
            provider: 'supabase_auth',
            message: 'تم إرسال رابط إعادة تعيين كلمة المرور عبر بريد المصادقة السحابي.',
          });
        }
      }

      return NextResponse.json({
        ok: true,
        sent: false,
        reason: 'NO_EMAIL_PROVIDER',
        message:
          'لم يتم تفعيل خادم بريد (Gmail App Password / Resend / Brevo) في إعدادات المنظمة أو السيرفر بعد. اطلب من مدير المنظمة تحديث كلمة مرورك من تبويب الفريق أو تفعيل مرسل البريد.',
      });
    }

    if (action === 'confirm') {
      const email = String(body.email || '').trim().toLowerCase();
      const code = String(body.code || '').trim();
      const newPassword = String(body.newPassword || '').trim();

      if (!email || code.length !== 6 || newPassword.length < 6) {
        return NextResponse.json(
          { error: 'أدخل البريد والرمز المكون من 6 أرقام وكلمة مرور جديدة (6 أحرف على الأقل).' },
          { status: 400 }
        );
      }

      const cookieVal = req.cookies.get(RECOVERY_COOKIE)?.value || '';
      const parsed = verifyRecoveryPayload(cookieVal);
      if (!parsed || parsed.email !== email || parsed.codeHash !== hashApiKey(`${email}:${code}`)) {
        return NextResponse.json(
          { error: 'رمز الاستعادة غير صحيح أو انتهت صلاحيته.' },
          { status: 401 }
        );
      }

      const memberId = String(parsed.memberId);
      const { data: member } = await sb
        .from('organization_members')
        .select('id, organization_id, user_id, email, full_name, role, sponsor_id')
        .eq('id', memberId)
        .single();

      if (!member) {
        return NextResponse.json({ error: 'MEMBER_NOT_FOUND' }, { status: 404 });
      }

      await sb
        .from('organization_members')
        .update({ access_pin_hash: hashApiKey(newPassword) })
        .eq('id', member.id);

      if (member.user_id) {
        await sb.auth.admin
          .updateUserById(member.user_id, { password: newPassword })
          .catch(() => {});
      }

      const role = member.role as OrgRole;
      const sessionToken = await signSessionToken({
        type: 'admin',
        role,
        organizationId: member.organization_id,
        memberId: member.id,
        sponsorId: member.sponsor_id || undefined,
        email: member.email,
        name: member.full_name || member.email,
        exp: Date.now() + 1000 * 60 * 60 * 12,
      });

      await logAudit({
        organizationId: member.organization_id,
        actorRole: role,
        action: 'staff.password_reset',
        detail: `Completed email OTP password reset for ${member.email}`,
      });

      const redirectTo =
        role === 'exhibitor' ? '/exhibitor' : isFullAdminRole(role) ? '/admin' : '/staff';
      const res = NextResponse.json({ ok: true, redirectTo });
      res.cookies.delete(RECOVERY_COOKIE);
      res.cookies.set(ADMIN_COOKIE, sessionToken, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 60 * 60 * 12,
      });
      return res;
    }

    return NextResponse.json({ error: 'UNKNOWN_ACTION' }, { status: 400 });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Recovery error' },
      { status: 500 }
    );
  }
}
