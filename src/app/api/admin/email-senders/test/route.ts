import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { getAdminSessionFromRequest } from '@/lib/session';
import { sendEmailWithFallback } from '@/lib/email-router';
import { buildExecutiveEmailHtml } from '@/lib/email-templates';
import { resolveOrgEvent } from '@/lib/admin-helpers';

export async function POST(req: NextRequest) {
  try {
    const admin = await getAdminSessionFromRequest(req);
    if (!admin) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });

    const body = await req.json();
    const to = String(body.to || '').trim().toLowerCase();
    const senderId = body.senderId ? String(body.senderId).trim() : undefined;
    const eventId = body.eventId ? String(body.eventId).trim() : undefined;

    if (!to || !to.includes('@')) {
      return NextResponse.json({ error: 'VALID_RECIPIENT_EMAIL_REQUIRED' }, { status: 400 });
    }

    const sb = getAdminSupabase();
    const ev = await resolveOrgEvent(sb, admin.organizationId, eventId);
    const samplePayload = `RTC1|${ev?.id || 'test'}|RTC-TEST|DIAGNOSTIC`;

    const html = buildExecutiveEmailHtml({
      type: 'ticket',
      eventName: ev?.name || 'GateOS Enterprise Cloud — Email Diagnostics',
      eventDate: ev?.event_date || '2026-12-11',
      eventTime: ev?.event_time || '10:00 AM',
      venue: ev?.venue || 'Resala Mohandessin',
      accentColor: ev?.accent_color || '#BE123C',
      recipientName: 'مدير النظام (اختبار الإرسال)',
      category: 'Diagnostic Test',
      ticketCode: 'RTC-TEST',
      qrPayload: samplePayload,
      qrImgSrc: 'cid:gateos-qr-ticket',
      customBodyText:
        'هذه رسالة اختبار تشخيصية من محرك البريد متعدد الحسابات (GateOS Sender Pool) للتأكد من عمل الإرسال ومرفق الـ QR بنجاح.',
      claimUrl: `${req.nextUrl.origin}/claim`,
    });

    const fallbackHtml = buildExecutiveEmailHtml({
      type: 'ticket',
      eventName: ev?.name || 'GateOS Enterprise Cloud — Email Diagnostics',
      eventDate: ev?.event_date || '2026-12-11',
      eventTime: ev?.event_time || '10:00 AM',
      venue: ev?.venue || 'Resala Mohandessin',
      accentColor: ev?.accent_color || '#BE123C',
      recipientName: 'مدير النظام (اختبار الإرسال)',
      category: 'Diagnostic Test',
      ticketCode: 'RTC-TEST',
      qrPayload: samplePayload,
      qrImgSrc: `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(samplePayload)}`,
      customBodyText:
        'هذه رسالة اختبار تشخيصية من محرك البريد متعدد الحسابات (GateOS Sender Pool) للتأكد من عمل الإرسال ومرفق الـ QR بنجاح.',
      claimUrl: `${req.nextUrl.origin}/claim`,
    });

    const result = await sendEmailWithFallback({
      organizationId: admin.organizationId,
      to,
      subject: `[GateOS Test] التحقق من اتصال البريد — ${ev?.name || 'Resala RTC'}`,
      html,
      fallbackRemoteImgHtml: fallbackHtml,
      qrPayload: samplePayload,
      preferredSenderId: senderId,
      routingStrategy: ev?.email_routing_strategy || 'round_robin',
    });

    await sb.from('email_logs').insert({
      organization_id: admin.organizationId,
      event_id: ev?.id || null,
      sender_id: senderId && !senderId.startsWith('env:') ? senderId : result.senderId && !result.senderId.startsWith('env:') ? result.senderId : null,
      recipient_email: to,
      subject: `[GateOS Test] التحقق من اتصال البريد`,
      template_type: 'announcement',
      provider: result.provider,
      status: result.ok ? 'sent' : 'failed',
      provider_message_id: result.messageId || null,
      error_detail: result.ok ? null : result.error || 'Diagnostic failed',
      attempts: Math.max(1, result.attempts.length),
      sent_at: result.ok ? new Date().toISOString() : null,
    });

    return NextResponse.json(result, { status: result.ok ? 200 : 502 });
  } catch (err: unknown) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Test dispatch failed' },
      { status: 500 }
    );
  }
}
