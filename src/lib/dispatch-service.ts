import { getAdminSupabase } from '@/lib/supabase';
import { signTicket } from '@/lib/crypto';
import { sendEmailWithFallback, type RoutingStrategy } from '@/lib/email-router';
import {
  buildEventIcsContent,
  buildExecutiveEmailHtml,
  interpolateTemplate,
} from '@/lib/email-templates';

export type DispatchTemplateType = 'ticket' | 'certificate' | 'announcement';

export interface DispatchEventRow {
  id: string;
  organization_id: string;
  slug?: string;
  name: string;
  event_date: string;
  event_time?: string;
  venue: string;
  accent_color?: string;
  hmac_secret: string;
  email_routing_strategy?: RoutingStrategy;
  email_subject_template?: string | null;
  email_body_template?: string | null;
}

export interface DispatchAttendeeRow {
  id: string;
  ticket_code: string;
  full_name: string;
  category?: string;
  primary_email?: string | null;
  emails?: unknown;
}

export interface DispatchCertificateRow {
  serial_number: string;
  sha256_hash: string;
}

export async function dispatchEmailForTarget(params: {
  orgName?: string;
  event: DispatchEventRow;
  attendee: DispatchAttendeeRow;
  recipientEmail: string;
  type: DispatchTemplateType;
  subjectTemplate?: string;
  bodyTemplate?: string;
  certificate?: DispatchCertificateRow | null;
  origin: string;
  preferredSenderId?: string;
  existingLogId?: string;
  campaignId?: string;
  currentAttempts?: number;
}) {
  const { event, attendee, recipientEmail, type, certificate, origin } = params;
  const qrPayload = signTicket(event.hmac_secret, event.id, attendee.ticket_code);
  const claimUrl = `${origin}/claim${event.slug ? `?event=${encodeURIComponent(event.slug)}` : ''}`;
  const verifyUrl = certificate
    ? `${origin}/verify?code=${encodeURIComponent(certificate.serial_number)}`
    : '';

  const defaultSubject =
    type === 'certificate'
      ? 'شهادتك الرسمية الموثقة: {{event}} — {{serial}}'
      : type === 'announcement'
        ? 'تحديث هام بخصوص {{event}}'
        : event.email_subject_template || 'تذكرتك الرسمية: {{event}} — {{code}}';

  const defaultBody =
    type === 'certificate'
      ? 'يسعدنا تهنئتك بحضور {{event}}. تم إصدار وتوثيق شهادتك الرسمية برقم {{serial}} ويمكنك تحميلها وإضافتها إلى LinkedIn مباشرة من الرابط أدناه.'
      : type === 'announcement'
        ? 'أهلاً {{name}}، نود تذكيرك بموعد فعالية {{event}} يوم {{date}} في {{venue}}.'
        : event.email_body_template ||
          'أهلاً {{name}}، تم تأكيد تسجيلك بنجاح في {{event}} بتاريخ {{date}} في {{venue}}. اعرض كود الـ QR المرفق عند البوابة أو حمّل بطاقتك من {{claimUrl}}.';

  const vars = {
    name: attendee.full_name,
    code: attendee.ticket_code,
    event: event.name,
    date: event.event_date,
    time: event.event_time || '10:00 AM',
    venue: event.venue,
    category: attendee.category || 'مشارك',
    claimUrl,
    verifyUrl,
    serial: certificate?.serial_number || '',
  };

  const subject = interpolateTemplate(params.subjectTemplate || defaultSubject, vars);
  const customBodyText = interpolateTemplate(params.bodyTemplate || defaultBody, vars);

  const html = buildExecutiveEmailHtml({
    type,
    orgName: params.orgName,
    eventName: event.name,
    eventDate: event.event_date,
    eventTime: event.event_time,
    venue: event.venue,
    accentColor: event.accent_color,
    recipientName: attendee.full_name,
    category: attendee.category,
    ticketCode: attendee.ticket_code,
    qrPayload: type === 'ticket' ? qrPayload : undefined,
    qrImgSrc: type === 'ticket' ? 'cid:gateos-qr-ticket' : undefined,
    customBodyText,
    claimUrl: type !== 'certificate' ? claimUrl : undefined,
    verifyUrl: verifyUrl || undefined,
    serialNumber: certificate?.serial_number,
    sha256Hash: certificate?.sha256_hash,
  });

  const fallbackRemoteImgHtml = buildExecutiveEmailHtml({
    type,
    orgName: params.orgName,
    eventName: event.name,
    eventDate: event.event_date,
    eventTime: event.event_time,
    venue: event.venue,
    accentColor: event.accent_color,
    recipientName: attendee.full_name,
    category: attendee.category,
    ticketCode: attendee.ticket_code,
    qrPayload: type === 'ticket' ? qrPayload : undefined,
    qrImgSrc:
      type === 'ticket'
        ? `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(qrPayload)}`
        : undefined,
    customBodyText,
    claimUrl: type !== 'certificate' ? claimUrl : undefined,
    verifyUrl: verifyUrl || undefined,
    serialNumber: certificate?.serial_number,
    sha256Hash: certificate?.sha256_hash,
  });

  const icsContent =
    type === 'ticket'
      ? buildEventIcsContent({
          eventName: event.name,
          eventDate: event.event_date,
          venue: event.venue,
          ticketCode: attendee.ticket_code,
        })
      : undefined;

  const result = await sendEmailWithFallback({
    organizationId: event.organization_id,
    to: recipientEmail,
    subject,
    html,
    fallbackRemoteImgHtml,
    qrPayload: type === 'ticket' ? qrPayload : undefined,
    icsContent,
    icsFilename: `${attendee.ticket_code}.ics`,
    preferredSenderId: params.preferredSenderId,
    routingStrategy: event.email_routing_strategy || 'round_robin',
  });

  const sb = getAdminSupabase();
  const dbSenderId =
    result.senderId && !result.senderId.startsWith('env:') ? result.senderId : null;
  const nowIso = new Date().toISOString();

  if (params.existingLogId) {
    await sb
      .from('email_logs')
      .update({
        sender_id: dbSenderId,
        subject,
        provider: result.provider,
        status: result.ok ? 'sent' : 'failed',
        provider_message_id: result.messageId || null,
        error_detail: result.ok ? null : result.error || 'Dispatch failed',
        attempts: (params.currentAttempts || 0) + Math.max(1, result.attempts.length),
        sent_at: result.ok ? nowIso : null,
      })
      .eq('id', params.existingLogId);
  } else {
    await sb.from('email_logs').insert({
      organization_id: event.organization_id,
      event_id: event.id,
      campaign_id: params.campaignId || null,
      attendee_id: attendee.id,
      sender_id: dbSenderId,
      recipient_email: recipientEmail,
      subject,
      template_type: type,
      provider: result.provider,
      status: result.ok ? 'sent' : 'failed',
      provider_message_id: result.messageId || null,
      error_detail: result.ok ? null : result.error || 'Dispatch failed',
      attempts: Math.max(1, result.attempts.length),
      sent_at: result.ok ? nowIso : null,
    });
  }

  if (result.ok && type === 'ticket') {
    await sb
      .from('attendees')
      .update({ ticket_sent_at: nowIso })
      .eq('id', attendee.id);
  }

  return result;
}
