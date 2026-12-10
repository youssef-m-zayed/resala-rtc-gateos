import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { signTicket } from '@/lib/crypto';
import { sendEmailWithFallback } from '@/lib/email-router';
import { dispatchBranchWebhook } from '@/lib/webhooks';
import { getAdminSessionFromRequest } from '@/lib/session';
import { logAudit } from '@/lib/realtime';

export async function POST(req: NextRequest) {
  try {
    const admin = await getAdminSessionFromRequest(req);
    if (!admin) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    }

    const body = await req.json();
    const { eventId, eventName, eventDate, venue, ticketCode, fullName, email, category, track } = body;

    if (!email || !ticketCode) {
      return NextResponse.json({ error: 'MISSING_EMAIL_OR_TICKET' }, { status: 400 });
    }

    const sb = getAdminSupabase();
    let evQuery = sb.from('events').select('id, organization_id, name, event_date, venue, hmac_secret').limit(1);
    if (eventId) evQuery = evQuery.eq('id', String(eventId));
    const { data: events, error: evErr } = await evQuery;
    const ev = events?.[0];

    if (evErr || !ev) {
      return NextResponse.json({ error: 'EVENT_NOT_FOUND' }, { status: 404 });
    }

    const resolvedName = eventName || ev.name;
    const resolvedDate = eventDate || ev.event_date;
    const resolvedVenue = venue || ev.venue;
    const displayCategory = category || track || 'عام';

    const qrPayload = signTicket(ev.hmac_secret, ev.id, String(ticketCode));
    const qrImgUrl = `https://api.qrserver.com/v1/create-qr-code/?size=260x260&data=${encodeURIComponent(qrPayload)}`;

    const emailResult = await sendEmailWithFallback({
      to: String(email),
      subject: `تذكرتك الرسمية: ${resolvedName} — جمعية رسالة نشاط RTC فرع المهندسين`,
      html: `
        <div dir="rtl" style="font-family:Cairo,Arial,sans-serif;max-width:560px;margin:auto;border:1px solid #e4e4e7;border-radius:14px;overflow:hidden;">
          <div style="background:#0B1120;color:#fff;padding:24px;text-align:center;">
            <div style="color:#FBBF24;font-size:12px;font-weight:700;">جمعية رسالة للأعمال الخيرية — نشاط RTC فرع المهندسين</div>
            <h2 style="margin:8px 0 0;">${resolvedName}</h2>
          </div>
          <div style="padding:24px;text-align:center;color:#09090B;">
            <h3>أهلاً ${fullName || 'ضيفنا الكريم'}</h3>
            <p>تم تأكيد تسجيلك بنجاح في فئة <b>${displayCategory}</b>. اعرض هذا الكود المشفّر على بوابة الدخول:</p>
            <img src="${qrImgUrl}" alt="QR Ticket" style="border:6px solid #0B1120;border-radius:12px;margin:12px 0;" />
            <p style="font-family:monospace;font-weight:700;color:#059669;">${ticketCode} • ${qrPayload.split('|')[3]}</p>
            <p style="font-size:13px;color:#52525B;">${resolvedDate} — ${resolvedVenue}</p>
          </div>
        </div>
      `,
    });

    if (!emailResult.ok) {
      return NextResponse.json(
        { error: emailResult.error || 'DISPATCH_FAILED', provider: emailResult.provider },
        { status: 502 }
      );
    }

    await sb
      .from('attendees')
      .update({ ticket_sent_at: new Date().toISOString() })
      .eq('event_id', ev.id)
      .eq('ticket_code', String(ticketCode));

    await logAudit({
      organizationId: ev.organization_id,
      eventId: ev.id,
      actorRole: admin.role,
      action: 'ticket.dispatched',
      detail: `Ticket ${ticketCode} dispatched to ${email} via ${emailResult.provider}`,
    });

    await dispatchBranchWebhook(
      'ticket.dispatched',
      { eventId: ev.id, ticketCode, email, provider: emailResult.provider },
      ev.organization_id
    );

    return NextResponse.json({ ok: true, provider: emailResult.provider, ticketCode });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'DISPATCH_FAILED' },
      { status: 500 }
    );
  }
}
